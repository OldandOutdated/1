const cron = require('node-cron');
const Lead = require('../models/Lead');
const Campaign = require('../models/Campaign');
const communicator = require('./communicatorAgent');
const contentGenerator = require('./contentGeneratorAgent');
const leadQualifier = require('./leadQualifierAgent');
const webScraper = require('./webScraperAgent');
const socialMedia = require('./socialMediaAgent');

class AutomationEngine {
  constructor() {
    this.workflows = new Map();
    this.scheduledTasks = new Map();
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) {
      console.log('⚠️  Automation engine already running');
      return;
    }

    console.log('🤖 Starting automation engine...');
    this.isRunning = true;

    // Schedule daily web scraping (every day at 2 AM)
    this.scheduleTask('daily-scraping', '0 2 * * *', async () => {
      console.log('Running daily web scraping...');
      await webScraper.scrapeAll();
    });

    // Schedule social media monitoring (every 4 hours)
    this.scheduleTask('social-monitoring', '0 */4 * * *', async () => {
      console.log('Running social media monitoring...');
      await socialMedia.monitorAll();
    });

    // Schedule lead qualification (every 6 hours)
    this.scheduleTask('lead-qualification', '0 */6 * * *', async () => {
      console.log('Running lead qualification...');
      await leadQualifier.qualifyAllLeads();
    });

    // Schedule follow-up automation (every hour)
    this.scheduleTask('auto-followup', '0 * * * *', async () => {
      console.log('Running automated follow-ups...');
      await this.runFollowUpAutomation();
    });

    // Schedule campaign processing (every 30 minutes)
    this.scheduleTask('campaign-processing', '*/30 * * * *', async () => {
      console.log('Processing scheduled campaigns...');
      await this.processCampaigns();
    });

    console.log('✅ Automation engine started');
  }

  stop() {
    console.log('🛑 Stopping automation engine...');
    
    for (const [name, task] of this.scheduledTasks) {
      task.stop();
      console.log(`Stopped task: ${name}`);
    }

    this.scheduledTasks.clear();
    this.isRunning = false;
    console.log('✅ Automation engine stopped');
  }

  scheduleTask(name, cronExpression, callback) {
    if (this.scheduledTasks.has(name)) {
      console.log(`Task ${name} already scheduled`);
      return;
    }

    const task = cron.schedule(cronExpression, callback, {
      scheduled: true,
      timezone: 'Asia/Dubai'
    });

    this.scheduledTasks.set(name, task);
    console.log(`✓ Scheduled task: ${name} (${cronExpression})`);
  }

  async runFollowUpAutomation() {
    // Find leads that need follow-up
    const leads = Lead.findAll();
    const now = new Date();

    for (const lead of leads) {
      try {
        // Skip if contacted recently (within 24 hours)
        if (lead.last_contacted_at) {
          const lastContact = new Date(lead.last_contacted_at);
          const hoursSinceContact = (now - lastContact) / (1000 * 60 * 60);
          
          if (hoursSinceContact < 24) continue;
        }

        // Follow up based on lead status
        if (lead.status === 'new' && !lead.last_contacted_at) {
          // New lead - send initial outreach
          await this.sendInitialOutreach(lead);
        } else if (lead.status === 'warm' || lead.status === 'hot') {
          // Warm/hot leads - send follow-up
          const daysSinceContact = lead.last_contacted_at 
            ? (now - new Date(lead.last_contacted_at)) / (1000 * 60 * 60 * 24)
            : 999;

          if (daysSinceContact >= 3) {
            await this.sendFollowUp(lead);
          }
        }
      } catch (error) {
        console.error(`Error in follow-up automation for lead ${lead.id}:`, error.message);
      }
    }
  }

  async sendInitialOutreach(lead) {
    if (!lead.email) return;

    const content = await contentGenerator.generatePersonalizedContent(
      lead.id,
      'initial_outreach',
      {
        agentName: 'Wesam Saleh',
        company: 'Espace Dubai',
        agentPhone: '+971-50-789-1234',
        agentEmail: 'wesam@espacedubai.com'
      }
    );

    await communicator.send({
      channel: 'Email',
      recipient: {
        name: lead.name,
        email: lead.email,
        phone: lead.phone
      },
      subject: content.subject,
      content: content.content,
      metadata: {
        leadId: lead.id,
        automationType: 'initial_outreach'
      }
    });

    Lead.addActivity(lead.id, {
      type: 'email_sent',
      channel: 'Email',
      subject: content.subject,
      content: content.content,
      metadata: { automated: true }
    });

    console.log(`✓ Sent initial outreach to ${lead.name || lead.email}`);
  }

  async sendFollowUp(lead) {
    if (!lead.email) return;

    const content = await contentGenerator.generatePersonalizedContent(
      lead.id,
      'follow_up',
      {
        agentName: 'Wesam Saleh',
        company: 'Espace Dubai',
        agentPhone: '+971-50-789-1234',
        agentEmail: 'wesam@espacedubai.com'
      }
    );

    await communicator.send({
      channel: 'Email',
      recipient: {
        name: lead.name,
        email: lead.email,
        phone: lead.phone
      },
      subject: content.subject,
      content: content.content,
      metadata: {
        leadId: lead.id,
        automationType: 'follow_up'
      }
    });

    Lead.addActivity(lead.id, {
      type: 'email_sent',
      channel: 'Email',
      subject: content.subject,
      content: content.content,
      metadata: { automated: true, followUp: true }
    });

    console.log(`✓ Sent follow-up to ${lead.name || lead.email}`);
  }

  async processCampaigns() {
    const campaigns = Campaign.findAll({ status: 'active' });

    for (const campaign of campaigns) {
      try {
        await this.processCampaign(campaign);
      } catch (error) {
        console.error(`Error processing campaign ${campaign.id}:`, error.message);
      }
    }
  }

  async processCampaign(campaign) {
    // Get target leads based on campaign criteria
    const leads = this.getTargetLeads(campaign.target_criteria);

    for (const lead of leads) {
      // Check if already sent to this lead
      const sends = Campaign.getSends(campaign.id);
      const alreadySent = sends.some(s => s.lead_id === lead.id);
      
      if (alreadySent) continue;

      // Add to campaign sends
      Campaign.addSend(campaign.id, lead.id, 'pending');

      // Generate and send content
      try {
        const content = await contentGenerator.generatePersonalizedContent(
          lead.id,
          campaign.type,
          {
            agentName: 'Wesam Saleh',
            company: 'Espace Dubai',
            agentPhone: '+971-50-789-1234',
            agentEmail: 'wesam@espacedubai.com'
          }
        );

        await communicator.send({
          channel: campaign.channel,
          recipient: {
            name: lead.name,
            email: lead.email,
            phone: lead.phone
          },
          subject: content.subject,
          content: content.content,
          metadata: {
            leadId: lead.id,
            campaignId: campaign.id
          }
        });

        Campaign.updateSend(campaign.id, lead.id, {
          status: 'sent',
          sent_at: new Date().toISOString()
        });

        Lead.addActivity(lead.id, {
          type: 'campaign_sent',
          channel: campaign.channel,
          subject: content.subject,
          content: content.content,
          metadata: { campaignId: campaign.id }
        });

        console.log(`✓ Sent campaign ${campaign.name} to ${lead.name || lead.email}`);
      } catch (error) {
        Campaign.updateSend(campaign.id, lead.id, {
          status: 'failed',
          error: error.message
        });
        console.error(`Failed to send campaign to ${lead.email}:`, error.message);
      }
    }
  }

  getTargetLeads(criteria) {
    const filters = {};

    if (criteria.status) filters.status = criteria.status;
    if (criteria.minScore) filters.minScore = criteria.minScore;
    if (criteria.source) filters.source = criteria.source;

    return Lead.findAll(filters);
  }

  // Drip campaign workflow
  async createDripCampaign(name, leadIds, sequence) {
    const workflowId = `drip_${Date.now()}`;
    
    const workflow = {
      id: workflowId,
      name,
      type: 'drip',
      leadIds,
      sequence, // Array of { delay: days, contentType: 'follow_up', channel: 'Email' }
      currentStep: 0,
      startedAt: new Date().toISOString()
    };

    this.workflows.set(workflowId, workflow);

    // Schedule first step
    this.scheduleDripStep(workflow, 0);

    return workflow;
  }

  scheduleDripStep(workflow, stepIndex) {
    if (stepIndex >= workflow.sequence.length) {
      console.log(`Drip campaign ${workflow.name} completed`);
      return;
    }

    const step = workflow.sequence[stepIndex];
    const delayMs = step.delay * 24 * 60 * 60 * 1000; // Convert days to milliseconds

    setTimeout(async () => {
      console.log(`Executing drip step ${stepIndex + 1} for ${workflow.name}`);

      for (const leadId of workflow.leadIds) {
        try {
          const lead = Lead.findById(leadId);
          if (!lead) continue;

          const content = await contentGenerator.generatePersonalizedContent(
            leadId,
            step.contentType,
            {
              agentName: 'Wesam Saleh',
              company: 'Espace Dubai',
              agentPhone: '+971-50-789-1234',
              agentEmail: 'wesam@espacedubai.com'
            }
          );

          await communicator.send({
            channel: step.channel,
            recipient: {
              name: lead.name,
              email: lead.email,
              phone: lead.phone
            },
            subject: content.subject,
            content: content.content,
            metadata: {
              leadId,
              workflowId: workflow.id,
              step: stepIndex
            }
          });

          Lead.addActivity(leadId, {
            type: 'drip_campaign_sent',
            channel: step.channel,
            subject: content.subject,
            content: content.content,
            metadata: { workflowId: workflow.id, step: stepIndex }
          });
        } catch (error) {
          console.error(`Error in drip step for lead ${leadId}:`, error.message);
        }
      }

      // Schedule next step
      this.scheduleDripStep(workflow, stepIndex + 1);
    }, delayMs);
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      scheduledTasks: Array.from(this.scheduledTasks.keys()),
      activeWorkflows: this.workflows.size
    };
  }
}

module.exports = new AutomationEngine();
