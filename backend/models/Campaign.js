const { db } = require('../database/schema');
const { v4: uuidv4 } = require('uuid');

class Campaign {
  static create(data) {
    const id = data.id || `camp_${uuidv4()}`;
    
    const stmt = db.prepare(`
      INSERT INTO campaigns (
        id, name, type, status, channel, template_id, target_criteria, schedule, metrics
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      data.type || 'one-time',
      data.status || 'draft',
      data.channel,
      data.template_id || null,
      JSON.stringify(data.target_criteria || {}),
      JSON.stringify(data.schedule || {}),
      JSON.stringify(data.metrics || {})
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM campaigns WHERE id = ?');
    const campaign = stmt.get(id);
    if (campaign) {
      campaign.target_criteria = JSON.parse(campaign.target_criteria || '{}');
      campaign.schedule = JSON.parse(campaign.schedule || '{}');
      campaign.metrics = JSON.parse(campaign.metrics || '{}');
    }
    return campaign;
  }

  static findAll(filters = {}) {
    let query = 'SELECT * FROM campaigns WHERE 1=1';
    const params = [];

    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters.channel) {
      query += ' AND channel = ?';
      params.push(filters.channel);
    }

    query += ' ORDER BY created_at DESC';

    const stmt = db.prepare(query);
    const campaigns = stmt.all(...params);
    
    return campaigns.map(campaign => {
      campaign.target_criteria = JSON.parse(campaign.target_criteria || '{}');
      campaign.schedule = JSON.parse(campaign.schedule || '{}');
      campaign.metrics = JSON.parse(campaign.metrics || '{}');
      return campaign;
    });
  }

  static update(id, data) {
    const updates = [];
    const params = [];

    const allowedFields = ['name', 'type', 'status', 'channel', 'template_id', 'started_at', 'completed_at'];

    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(data[field]);
      }
    });

    if (data.target_criteria) {
      updates.push('target_criteria = ?');
      params.push(JSON.stringify(data.target_criteria));
    }

    if (data.schedule) {
      updates.push('schedule = ?');
      params.push(JSON.stringify(data.schedule));
    }

    if (data.metrics) {
      updates.push('metrics = ?');
      params.push(JSON.stringify(data.metrics));
    }

    params.push(id);

    const stmt = db.prepare(`
      UPDATE campaigns SET ${updates.join(', ')} WHERE id = ?
    `);

    stmt.run(...params);
    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM campaigns WHERE id = ?');
    stmt.run(id);
  }

  static addSend(campaignId, leadId, status = 'pending') {
    const stmt = db.prepare(`
      INSERT INTO campaign_sends (campaign_id, lead_id, status)
      VALUES (?, ?, ?)
    `);
    stmt.run(campaignId, leadId, status);
  }

  static updateSend(campaignId, leadId, data) {
    const updates = [];
    const params = [];

    const allowedFields = ['status', 'sent_at', 'opened_at', 'clicked_at', 'replied_at', 'error'];

    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(data[field]);
      }
    });

    params.push(campaignId, leadId);

    const stmt = db.prepare(`
      UPDATE campaign_sends 
      SET ${updates.join(', ')} 
      WHERE campaign_id = ? AND lead_id = ?
    `);

    stmt.run(...params);
  }

  static getSends(campaignId) {
    const stmt = db.prepare(`
      SELECT cs.*, l.name, l.email, l.phone
      FROM campaign_sends cs
      JOIN leads l ON cs.lead_id = l.id
      WHERE cs.campaign_id = ?
      ORDER BY cs.sent_at DESC
    `);
    return stmt.all(campaignId);
  }

  static getMetrics(campaignId) {
    const sends = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'sent' OR status = 'delivered' THEN 1 ELSE 0 END) as sent,
        SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) as opened,
        SUM(CASE WHEN clicked_at IS NOT NULL THEN 1 ELSE 0 END) as clicked,
        SUM(CASE WHEN replied_at IS NOT NULL THEN 1 ELSE 0 END) as replied,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
      FROM campaign_sends
      WHERE campaign_id = ?
    `).get(campaignId);

    return {
      total: sends.total || 0,
      sent: sends.sent || 0,
      opened: sends.opened || 0,
      clicked: sends.clicked || 0,
      replied: sends.replied || 0,
      failed: sends.failed || 0,
      openRate: sends.sent > 0 ? ((sends.opened / sends.sent) * 100).toFixed(2) : 0,
      clickRate: sends.sent > 0 ? ((sends.clicked / sends.sent) * 100).toFixed(2) : 0,
      replyRate: sends.sent > 0 ? ((sends.replied / sends.sent) * 100).toFixed(2) : 0
    };
  }
}

module.exports = Campaign;
