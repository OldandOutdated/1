const { db } = require('../database/schema');
const { v4: uuidv4 } = require('uuid');

class Property {
  static create(data) {
    const id = data.id || `prop_${uuidv4()}`;
    
    const stmt = db.prepare(`
      INSERT INTO properties (
        id, title, developer, location, area, price_min, price_max,
        bedrooms, property_type, completion_date, payment_plan,
        amenities, description, images, source_url, scraped_at, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.title,
      data.developer || null,
      data.location || null,
      data.area || null,
      data.price_min || null,
      data.price_max || null,
      data.bedrooms || null,
      data.property_type || null,
      data.completion_date || null,
      data.payment_plan || null,
      JSON.stringify(data.amenities || []),
      data.description || null,
      JSON.stringify(data.images || []),
      data.source_url || null,
      new Date().toISOString(),
      data.is_active !== undefined ? data.is_active : 1
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM properties WHERE id = ?');
    const property = stmt.get(id);
    if (property) {
      property.amenities = JSON.parse(property.amenities || '[]');
      property.images = JSON.parse(property.images || '[]');
    }
    return property;
  }

  static findAll(filters = {}) {
    let query = 'SELECT * FROM properties WHERE is_active = 1';
    const params = [];

    if (filters.developer) {
      query += ' AND developer LIKE ?';
      params.push(`%${filters.developer}%`);
    }

    if (filters.location) {
      query += ' AND location LIKE ?';
      params.push(`%${filters.location}%`);
    }

    if (filters.property_type) {
      query += ' AND property_type = ?';
      params.push(filters.property_type);
    }

    if (filters.price_min) {
      query += ' AND price_max >= ?';
      params.push(filters.price_min);
    }

    if (filters.price_max) {
      query += ' AND price_min <= ?';
      params.push(filters.price_max);
    }

    query += ' ORDER BY scraped_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const stmt = db.prepare(query);
    const properties = stmt.all(...params);
    
    return properties.map(property => {
      property.amenities = JSON.parse(property.amenities || '[]');
      property.images = JSON.parse(property.images || '[]');
      return property;
    });
  }

  static update(id, data) {
    const updates = [];
    const params = [];

    const allowedFields = [
      'title', 'developer', 'location', 'area', 'price_min', 'price_max',
      'bedrooms', 'property_type', 'completion_date', 'payment_plan',
      'description', 'source_url', 'is_active'
    ];

    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(data[field]);
      }
    });

    if (data.amenities) {
      updates.push('amenities = ?');
      params.push(JSON.stringify(data.amenities));
    }

    if (data.images) {
      updates.push('images = ?');
      params.push(JSON.stringify(data.images));
    }

    params.push(id);

    const stmt = db.prepare(`
      UPDATE properties SET ${updates.join(', ')} WHERE id = ?
    `);

    stmt.run(...params);
    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM properties WHERE id = ?');
    stmt.run(id);
  }

  static addLeadInterest(leadId, propertyId, interestLevel = 'medium', notes = null) {
    const stmt = db.prepare(`
      INSERT INTO lead_property_interests (lead_id, property_id, interest_level, notes)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(leadId, propertyId, interestLevel, notes);
  }

  static getLeadInterests(leadId) {
    const stmt = db.prepare(`
      SELECT p.*, lpi.interest_level, lpi.notes, lpi.created_at as interest_created_at
      FROM properties p
      JOIN lead_property_interests lpi ON p.id = lpi.property_id
      WHERE lpi.lead_id = ?
      ORDER BY lpi.created_at DESC
    `);
    
    const properties = stmt.all(leadId);
    return properties.map(property => {
      property.amenities = JSON.parse(property.amenities || '[]');
      property.images = JSON.parse(property.images || '[]');
      return property;
    });
  }

  static getStats() {
    const stats = {};

    stats.total = db.prepare('SELECT COUNT(*) as count FROM properties WHERE is_active = 1').get().count;

    const byDeveloper = db.prepare(`
      SELECT developer, COUNT(*) as count 
      FROM properties 
      WHERE is_active = 1 AND developer IS NOT NULL
      GROUP BY developer
      ORDER BY count DESC
      LIMIT 10
    `).all();
    stats.topDevelopers = byDeveloper;

    const byLocation = db.prepare(`
      SELECT location, COUNT(*) as count 
      FROM properties 
      WHERE is_active = 1 AND location IS NOT NULL
      GROUP BY location
      ORDER BY count DESC
      LIMIT 10
    `).all();
    stats.topLocations = byLocation;

    return stats;
  }
}

module.exports = Property;
