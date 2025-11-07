const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const Inbox = require('./inbox/storage');
const ws = require('./ws');
const communicator = require('./agents/communicatorAgent');
const automationEngine = require('./agents/automationEngine');
const webScraper = require('./agents/webScraperAgent');
const socialMedia = require('./agents/socialMediaAgent');
const leadQualifier = require('./agents/leadQualifierAgent');
const contentGenerator = require('./agents/contentGeneratorAgent');
const Lead = require('./models/Lead');
const Property = require('./models/Property');
const Campaign = require('./models/Campaign');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Initialize database
require('./database/schema');

// Basic health
app.get('/api/health', (req, res) => res.json({
  ok: true,
  time: new Date().toISOString(),
  automation: automationEngine.getStatus()
}));

// ============ LEAD ENDPOINTS ============

app.get('/api/leads', (req, res) => {
  try {
    const filters = {
      status: req.query.status,
      source: req.query.source,
      minScore: req.query.minScore ? parseInt(req.query.minScore) : undefined,
      search: req.query.search,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };
    const leads = Lead.findAll(filters);
    res.json(leads);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/leads/stats', (req, res) => {
  try {
    const stats = Lead.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/leads/:id', (req, res) => {
  try {
    const lead = Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/leads', (req, res) => {
  try {
    const lead = Lead.create(req.body);
    ws.broadcast('lead:created', lead);
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/leads/:id', (req, res) => {
  try {
    const lead = Lead.update(req.params.id, req.body);
    ws.broadcast('lead:updated', lead);
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/leads/:id', (req, res) => {
  try {
    Lead.delete(req.params.id);
    ws.broadcast('lead:deleted', { id: req.params.id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/leads/:id/activities', (req, res) => {
  try {
    const activities = Lead.getActivities(req.params.id);
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/leads/:id/activities', (req, res) => {
  try {
    Lead.addActivity(req.params.id, req.body);
    const activities = Lead.getActivities(req.params.id);
    ws.broadcast('lead:activity', { leadId: req.params.id, activity: req.body });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/leads/:id/qualify', async (req, res) => {
  try {
    const result = await leadQualifier.qualifyLead(req.params.id);
    ws.broadcast('lead:qualified', result);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ PROPERTY ENDPOINTS ============

app.get('/api/properties', (req, res) => {
  try {
    const filters = {
      developer: req.query.developer,
      location: req.query.location,
      property_type: req.query.property_type,
      price_min: req.query.price_min ? parseInt(req.query.price_min) : undefined,
      price_max: req.query.price_max ? parseInt(req.query.price_max) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };
    const properties = Property.findAll(filters);
    res.json(properties);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/properties/stats', (req, res) => {
  try {
    const stats = Property.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/properties/:id', (req, res) => {
  try {
    const property = Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }
    res.json(property);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/properties', (req, res) => {
  try {
    const property = Property.create(req.body);
    ws.broadcast('property:created', property);
    res.json(property);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ CAMPAIGN ENDPOINTS ============

app.get('/api/campaigns', (req, res) => {
  try {
    const filters = {
      status: req.query.status,
      channel: req.query.channel
    };
    const campaigns = Campaign.findAll(filters);
    res.json(campaigns);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/campaigns/:id', (req, res) => {
  try {
    const campaign = Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    res.json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/campaigns', (req, res) => {
  try {
    const campaign = Campaign.create(req.body);
    ws.broadcast('campaign:created', campaign);
    res.json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/campaigns/:id', (req, res) => {
  try {
    const campaign = Campaign.update(req.params.id, req.body);
    ws.broadcast('campaign:updated', campaign);
    res.json(campaign);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/campaigns/:id/metrics', (req, res) => {
  try {
    const metrics = Campaign.getMetrics(req.params.id);
    res.json(metrics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ INBOX ENDPOINTS ============

app.get('/api/inbox', (req, res) => {
  const msgs = Inbox.listMessages();
  res.json(msgs);
});

app.post('/api/inbox/send', async (req, res) => {
  try {
    const { channel, recipient, subject, content, metadata } = req.body;
    const msg = await communicator.send({ channel, recipient, subject, content, metadata });
    Inbox.storeMessage(msg);
    ws.broadcast('inbox:message', msg);
    res.json({ success: true, message: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============ AI AGENT ENDPOINTS ============

app.post('/api/agents/scrape', async (req, res) => {
  try {
    const results = await webScraper.scrapeAll();
    ws.broadcast('scraping:complete', results);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/agents/social-monitor', async (req, res) => {
  try {
    const results = await socialMedia.monitorAll();
    ws.broadcast('social:complete', results);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/agents/qualify-all', async (req, res) => {
  try {
    const results = await leadQualifier.qualifyAllLeads();
    ws.broadcast('qualification:complete', results);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/agents/generate-content', async (req, res) => {
  try {
    const { leadId, contentType, options } = req.body;
    const content = await contentGenerator.generatePersonalizedContent(leadId, contentType, options);
    res.json(content);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ AUTOMATION ENDPOINTS ============

app.get('/api/automation/status', (req, res) => {
  res.json(automationEngine.getStatus());
});

app.post('/api/automation/start', (req, res) => {
  try {
    automationEngine.start();
    res.json({ success: true, status: automationEngine.getStatus() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/automation/stop', (req, res) => {
  try {
    automationEngine.stop();
    res.json({ success: true, status: automationEngine.getStatus() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/automation/drip-campaign', async (req, res) => {
  try {
    const { name, leadIds, sequence } = req.body;
    const workflow = await automationEngine.createDripCampaign(name, leadIds, sequence);
    res.json(workflow);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============ WORKFLOW TRIGGER ============

app.post('/api/trigger/:workflow', async (req, res) => {
  const { workflow } = req.params;
  const payload = { workflow, triggeredAt: new Date().toISOString(), by: req.body.by || 'system' };
  
  // Execute workflow actions
  try {
    switch (workflow) {
      case 'scrape':
        await webScraper.scrapeAll();
        break;
      case 'social':
        await socialMedia.monitorAll();
        break;
      case 'qualify':
        await leadQualifier.qualifyAllLeads();
        break;
      default:
        break;
    }
  } catch (error) {
    console.error(`Workflow ${workflow} error:`, error.message);
  }
  
  ws.broadcast('workflow:trigger', payload);
  res.json({ success: true, payload });
});

const port = process.env.PORT || 4000;
const server = app.listen(port, () => {
  console.log('🚀 Backend listening on', port);
  console.log('📊 Database initialized');
  ws.start(server);
  
  // Start automation engine
  automationEngine.start();
  
  console.log('✅ Dubai Real Estate AI Platform Ready!');
});

module.exports = app;
