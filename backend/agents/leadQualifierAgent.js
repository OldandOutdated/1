const Lead = require('../models/Lead');

class LeadQualifierAgent {
  constructor() {
    this.qualificationCriteria = {
      budget: { weight: 0.25 },
      contact: { weight: 0.20 },
      timeline: { weight: 0.15 },
      engagement: { weight: 0.20 },
      source: { weight: 0.10 },
      completeness: { weight: 0.10 }
    };
  }

  async qualifyLead(leadId) {
    const lead = Lead.findById(leadId);
    if (!lead) {
      throw new Error('Lead not found');
    }

    const score = this.calculateDetailedScore(lead);
    const category = this.categorize(score);
    const recommendations = this.generateRecommendations(lead, score);

    // Update lead with new score and category
    Lead.update(leadId, {
      score: score.total,
      status: category,
      metadata: {
        ...lead.metadata,
        qualification: {
          score: score,
          category,
          recommendations,
          qualified_at: new Date().toISOString()
        }
      }
    });

    return {
      leadId,
      score,
      category,
      recommendations
    };
  }

  calculateDetailedScore(lead) {
    const scores = {
      budget: this.scoreBudget(lead),
      contact: this.scoreContact(lead),
      timeline: this.scoreTimeline(lead),
      engagement: this.scoreEngagement(lead),
      source: this.scoreSource(lead),
      completeness: this.scoreCompleteness(lead)
    };

    // Calculate weighted total
    let total = 0;
    for (const [key, value] of Object.entries(scores)) {
      total += value * this.qualificationCriteria[key].weight;
    }

    return {
      ...scores,
      total: Math.round(total),
      breakdown: this.getScoreBreakdown(scores)
    };
  }

  scoreBudget(lead) {
    // Score based on budget clarity and range
    if (!lead.budget_min && !lead.budget_max) return 0;
    
    let score = 50; // Base score for having any budget

    // Higher score for specific budget range
    if (lead.budget_min && lead.budget_max) {
      score += 30;
      
      // Bonus for realistic budget (500k - 10M AED)
      if (lead.budget_min >= 500000 && lead.budget_max <= 10000000) {
        score += 20;
      }
    }

    return Math.min(score, 100);
  }

  scoreContact(lead) {
    let score = 0;

    // Email: 50 points
    if (lead.email) {
      score += 50;
      // Bonus for professional email domains
      if (this.isProfessionalEmail(lead.email)) {
        score += 10;
      }
    }

    // Phone: 40 points
    if (lead.phone) {
      score += 40;
      // Bonus for UAE numbers
      if (lead.phone.startsWith('+971')) {
        score += 10;
      }
    }

    return Math.min(score, 100);
  }

  scoreTimeline(lead) {
    if (!lead.investment_timeline) return 0;

    const timelineScores = {
      '0-3 months': 100,
      '3-6 months': 80,
      '6-12 months': 60,
      '1-2 years': 40,
      'Flexible': 30
    };

    return timelineScores[lead.investment_timeline] || 50;
  }

  scoreEngagement(lead) {
    const activities = Lead.getActivities(lead.id);
    let score = 0;

    // Base score for being in system
    score += 20;

    // Points for activities
    const activityPoints = {
      'email_opened': 10,
      'email_clicked': 15,
      'email_replied': 25,
      'whatsapp_replied': 25,
      'call_answered': 30,
      'meeting_scheduled': 40,
      'property_viewed': 35
    };

    activities.forEach(activity => {
      score += activityPoints[activity.activity_type] || 5;
    });

    // Bonus for recent engagement (last 7 days)
    if (lead.last_contacted_at) {
      const daysSinceContact = this.daysSince(lead.last_contacted_at);
      if (daysSinceContact <= 7) {
        score += 20;
      }
    }

    return Math.min(score, 100);
  }

  scoreSource(lead) {
    const sourceScores = {
      'referral': 100,
      'website': 80,
      'property_portal_bayut': 85,
      'property_portal_propertyfinder': 85,
      'property_portal_dubizzle': 80,
      'social_media_linkedin': 70,
      'social_media_instagram': 60,
      'social_media_facebook': 55,
      'event': 75,
      'manual': 50,
      'cold_outreach': 30
    };

    return sourceScores[lead.source] || 40;
  }

  scoreCompleteness(lead) {
    let score = 0;
    const fields = [
      'name', 'email', 'phone', 'city', 'budget_min', 
      'budget_max', 'property_type', 'investment_timeline'
    ];

    fields.forEach(field => {
      if (lead[field]) score += (100 / fields.length);
    });

    return Math.round(score);
  }

  categorize(score) {
    const total = score.total;

    if (total >= 80) return 'hot';
    if (total >= 60) return 'warm';
    if (total >= 40) return 'cold';
    return 'unqualified';
  }

  generateRecommendations(lead, score) {
    const recommendations = [];

    // Budget recommendations
    if (score.budget < 50) {
      recommendations.push({
        type: 'action',
        priority: 'high',
        message: 'Clarify budget range with lead',
        action: 'request_budget'
      });
    }

    // Contact recommendations
    if (score.contact < 70) {
      if (!lead.email) {
        recommendations.push({
          type: 'action',
          priority: 'high',
          message: 'Obtain email address',
          action: 'request_email'
        });
      }
      if (!lead.phone) {
        recommendations.push({
          type: 'action',
          priority: 'medium',
          message: 'Obtain phone number',
          action: 'request_phone'
        });
      }
    }

    // Timeline recommendations
    if (score.timeline < 60) {
      recommendations.push({
        type: 'action',
        priority: 'medium',
        message: 'Understand investment timeline',
        action: 'request_timeline'
      });
    }

    // Engagement recommendations
    if (score.engagement < 40) {
      recommendations.push({
        type: 'campaign',
        priority: 'high',
        message: 'Start engagement campaign',
        action: 'start_nurture_campaign'
      });
    } else if (score.engagement >= 70) {
      recommendations.push({
        type: 'action',
        priority: 'high',
        message: 'Schedule meeting or property viewing',
        action: 'schedule_meeting'
      });
    }

    // Overall score recommendations
    if (score.total >= 80) {
      recommendations.push({
        type: 'action',
        priority: 'urgent',
        message: 'High-value lead - immediate follow-up required',
        action: 'immediate_followup'
      });
    }

    return recommendations;
  }

  async qualifyAllLeads() {
    const leads = Lead.findAll();
    const results = [];

    for (const lead of leads) {
      try {
        const result = await this.qualifyLead(lead.id);
        results.push(result);
      } catch (error) {
        console.error(`Error qualifying lead ${lead.id}:`, error.message);
      }
    }

    return results;
  }

  isProfessionalEmail(email) {
    const freeEmailDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'];
    const domain = email.split('@')[1];
    return !freeEmailDomains.includes(domain);
  }

  daysSince(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  getScoreBreakdown(scores) {
    return Object.entries(scores).map(([key, value]) => ({
      category: key,
      score: value,
      weight: this.qualificationCriteria[key]?.weight || 0,
      weighted: Math.round(value * (this.qualificationCriteria[key]?.weight || 0))
    }));
  }
}

module.exports = new LeadQualifierAgent();
