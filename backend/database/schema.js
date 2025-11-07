const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'leads.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

function initializeDatabase() {
  // Leads table - core lead information
  db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      status TEXT DEFAULT 'new',
      score INTEGER DEFAULT 0,
      name TEXT,
      email TEXT,
      phone TEXT,
      country TEXT DEFAULT 'UAE',
      city TEXT,
      budget_min INTEGER,
      budget_max INTEGER,
      property_type TEXT,
      investment_timeline TEXT,
      notes TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_contacted_at TEXT,
      assigned_to TEXT
    )
  `);

  // Lead activities - track all interactions
  db.exec(`
    CREATE TABLE IF NOT EXISTS lead_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      channel TEXT,
      subject TEXT,
      content TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
    )
  `);

  // Campaigns - marketing campaigns
  db.exec(`
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT DEFAULT 'draft',
      channel TEXT NOT NULL,
      template_id TEXT,
      target_criteria TEXT,
      schedule TEXT,
      metrics TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      started_at TEXT,
      completed_at TEXT
    )
  `);

  // Campaign sends - track individual campaign messages
  db.exec(`
    CREATE TABLE IF NOT EXISTS campaign_sends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      sent_at TEXT,
      opened_at TEXT,
      clicked_at TEXT,
      replied_at TEXT,
      error TEXT,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
    )
  `);

  // Properties - off-plan properties database
  db.exec(`
    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      developer TEXT,
      location TEXT,
      area TEXT,
      price_min INTEGER,
      price_max INTEGER,
      bedrooms TEXT,
      property_type TEXT,
      completion_date TEXT,
      payment_plan TEXT,
      amenities TEXT,
      description TEXT,
      images TEXT,
      source_url TEXT,
      scraped_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER DEFAULT 1
    )
  `);

  // Lead property interests - track which properties leads are interested in
  db.exec(`
    CREATE TABLE IF NOT EXISTS lead_property_interests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      interest_level TEXT DEFAULT 'medium',
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    )
  `);

  // Analytics events - track all system events for analytics
  db.exec(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      data TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Automation workflows
  db.exec(`
    CREATE TABLE IF NOT EXISTS workflows (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      trigger_config TEXT,
      actions TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create indexes for performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
    CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(score DESC);
    CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
    CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
    CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON lead_activities(lead_id);
    CREATE INDEX IF NOT EXISTS idx_campaign_sends_campaign_id ON campaign_sends(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_campaign_sends_lead_id ON campaign_sends(lead_id);
    CREATE INDEX IF NOT EXISTS idx_properties_developer ON properties(developer);
    CREATE INDEX IF NOT EXISTS idx_properties_location ON properties(location);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type);
  `);

  console.log('✅ Database schema initialized');
}

// Initialize on module load
initializeDatabase();

module.exports = { db, initializeDatabase };
