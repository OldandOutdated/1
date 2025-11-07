const { db } = require('../database/schema');
const { v4: uuidv4 } = require('uuid');

class Lead {
  static create(data) {
    const id = data.id || `lead_${uuidv4()}`;
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO leads (
        id, source, status, score, name, email, phone, country, city,
        budget_min, budget_max, property_type, investment_timeline,
        notes, metadata, created_at, updated_at, assigned_to
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.source || 'manual',
      data.status || 'new',
      data.score || 0,
      data.name || null,
      data.email || null,
      data.phone || null,
      data.country || 'UAE',
      data.city || null,
      data.budget_min || null,
      data.budget_max || null,
      data.property_type || null,
      data.investment_timeline || null,
      data.notes || null,
      JSON.stringify(data.metadata || {}),
      now,
      now,
      data.assigned_to || null
    );

    // Log analytics event
    this.logEvent('lead_created', id, data);

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM leads WHERE id = ?');
    const lead = stmt.get(id);
    if (lead && lead.metadata) {
      lead.metadata = JSON.parse(lead.metadata);
    }
    return lead;
  }

  static findAll(filters = {}) {
    let query = 'SELECT * FROM leads WHERE 1=1';
    const params = [];

    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters.source) {
      query += ' AND source = ?';
      params.push(filters.source);
    }

    if (filters.minScore) {
      query += ' AND score >= ?';
      params.push(filters.minScore);
    }

    if (filters.search) {
      query += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY score DESC, created_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const stmt = db.prepare(query);
    const leads = stmt.all(...params);
    
    return leads.map(lead => {
      if (lead.metadata) {
        lead.metadata = JSON.parse(lead.metadata);
      }
      return lead;
    });
  }

  static update(id, data) {
    const updates = [];
    const params = [];

    const allowedFields = [
      'status', 'score', 'name', 'email', 'phone', 'country', 'city',
      'budget_min', 'budget_max', 'property_type', 'investment_timeline',
      'notes', 'assigned_to', 'last_contacted_at'
    ];

    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(data[field]);
      }
    });

    if (data.metadata) {
      updates.push('metadata = ?');
      params.push(JSON.stringify(data.metadata));
    }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());

    params.push(id);

    const stmt = db.prepare(`
      UPDATE leads SET ${updates.join(', ')} WHERE id = ?
    `);

    stmt.run(...params);

    // Log analytics event
    this.logEvent('lead_updated', id, data);

    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM leads WHERE id = ?');
    stmt.run(id);
    this.logEvent('lead_deleted', id, {});
  }

  static addActivity(leadId, activity) {
    const stmt = db.prepare(`
      INSERT INTO lead_activities (
        lead_id, activity_type, channel, subject, content, metadata
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      leadId,
      activity.type,
      activity.channel || null,
      activity.subject || null,
      activity.content || null,
      JSON.stringify(activity.metadata || {})
    );

    // Update last_contacted_at if it's an outreach activity
    if (['email_sent', 'whatsapp_sent', 'sms_sent', 'call_made'].includes(activity.type)) {
      this.update(leadId, { last_contacted_at: new Date().toISOString() });
    }

    this.logEvent('lead_activity', leadId, activity);
  }

  static getActivities(leadId, limit = 50) {
    const stmt = db.prepare(`
      SELECT * FROM lead_activities 
      WHERE lead_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `);

    const activities = stmt.all(leadId, limit);
    return activities.map(activity => {
      if (activity.metadata) {
        activity.metadata = JSON.parse(activity.metadata);
      }
      return activity;
    });
  }

  static calculateScore(lead) {
    let score = 0;

    // Email provided: +20
    if (lead.email) score += 20;

    // Phone provided: +15
    if (lead.phone) score += 15;

    // Budget specified: +25
    if (lead.budget_min || lead.budget_max) score += 25;

    // Property type specified: +10
    if (lead.property_type) score += 10;

    // Investment timeline: +15
    if (lead.investment_timeline) score += 15;

    // Source quality bonus
    const sourceScores = {
      'referral': 15,
      'website': 10,
      'social_media': 8,
      'property_portal': 12,
      'event': 10,
      'manual': 5
    };
    score += sourceScores[lead.source] || 0;

    return Math.min(score, 100);
  }

  static updateScore(leadId) {
    const lead = this.findById(leadId);
    if (!lead) return null;

    const score = this.calculateScore(lead);
    return this.update(leadId, { score });
  }

  static getStats() {
    const stats = {};

    // Total leads
    stats.total = db.prepare('SELECT COUNT(*) as count FROM leads').get().count;

    // By status
    const statusStats = db.prepare(`
      SELECT status, COUNT(*) as count 
      FROM leads 
      GROUP BY status
    `).all();
    stats.byStatus = statusStats.reduce((acc, row) => {
      acc[row.status] = row.count;
      return acc;
    }, {});

    // By source
    const sourceStats = db.prepare(`
      SELECT source, COUNT(*) as count 
      FROM leads 
      GROUP BY source
    `).all();
    stats.bySource = sourceStats.reduce((acc, row) => {
      acc[row.source] = row.count;
      return acc;
    }, {});

    // Average score
    stats.avgScore = db.prepare('SELECT AVG(score) as avg FROM leads').get().avg || 0;

    // High-value leads (score >= 70)
    stats.highValue = db.prepare('SELECT COUNT(*) as count FROM leads WHERE score >= 70').get().count;

    // Recent leads (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    stats.recentLeads = db.prepare(
      'SELECT COUNT(*) as count FROM leads WHERE created_at >= ?'
    ).get(sevenDaysAgo).count;

    return stats;
  }

  static logEvent(eventType, leadId, data) {
    const stmt = db.prepare(`
      INSERT INTO analytics_events (event_type, entity_type, entity_id, data)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(eventType, 'lead', leadId, JSON.stringify(data));
  }
}

module.exports = Lead;
