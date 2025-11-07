const Lead = require('../models/Lead');
const Property = require('../models/Property');

class ContentGeneratorAgent {
  constructor() {
    this.templates = {
      initial_outreach: this.getInitialOutreachTemplates(),
      follow_up: this.getFollowUpTemplates(),
      property_showcase: this.getPropertyShowcaseTemplates(),
      meeting_request: this.getMeetingRequestTemplates(),
      value_proposition: this.getValuePropositionTemplates()
    };
  }

  async generatePersonalizedContent(leadId, contentType, options = {}) {
    const lead = Lead.findById(leadId);
    if (!lead) {
      throw new Error('Lead not found');
    }

    const generator = this.getGenerator(contentType);
    if (!generator) {
      throw new Error(`Unknown content type: ${contentType}`);
    }

    return generator.call(this, lead, options);
  }

  getGenerator(contentType) {
    const generators = {
      'initial_outreach': this.generateInitialOutreach,
      'follow_up': this.generateFollowUp,
      'property_showcase': this.generatePropertyShowcase,
      'meeting_request': this.generateMeetingRequest,
      'value_proposition': this.generateValueProposition,
      'whatsapp_intro': this.generateWhatsAppIntro,
      'email_subject': this.generateEmailSubject
    };

    return generators[contentType];
  }

  generateInitialOutreach(lead, options) {
    const templates = this.templates.initial_outreach;
    const template = templates[Math.floor(Math.random() * templates.length)];

    return this.personalize(template, lead, options);
  }

  generateFollowUp(lead, options) {
    const templates = this.templates.follow_up;
    const template = templates[Math.floor(Math.random() * templates.length)];

    return this.personalize(template, lead, options);
  }

  generatePropertyShowcase(lead, options) {
    const properties = options.properties || Property.findAll({ limit: 3 });
    
    let content = `Dear ${lead.name || 'Valued Investor'},\n\n`;
    content += `I wanted to share some exclusive off-plan opportunities in Dubai that match your investment criteria:\n\n`;

    properties.forEach((property, index) => {
      content += `${index + 1}. ${property.title}\n`;
      content += `   Developer: ${property.developer}\n`;
      content += `   Location: ${property.location}\n`;
      content += `   Price Range: AED ${this.formatPrice(property.price_min)} - ${this.formatPrice(property.price_max)}\n`;
      content += `   Completion: ${property.completion_date}\n`;
      content += `   Payment Plan: ${property.payment_plan}\n\n`;
    });

    content += `These properties offer excellent ROI potential and flexible payment plans.\n\n`;
    content += `Would you like to schedule a viewing or discuss these opportunities further?\n\n`;
    content += `Best regards,\n`;
    content += `${options.agentName || 'Your Real Estate Advisor'}`;

    return {
      subject: 'Exclusive Off-Plan Opportunities in Dubai',
      content,
      properties: properties.map(p => p.id)
    };
  }

  generateMeetingRequest(lead, options) {
    const templates = this.templates.meeting_request;
    const template = templates[Math.floor(Math.random() * templates.length)];

    return this.personalize(template, lead, options);
  }

  generateValueProposition(lead, options) {
    const templates = this.templates.value_proposition;
    const template = templates[Math.floor(Math.random() * templates.length)];

    return this.personalize(template, lead, options);
  }

  generateWhatsAppIntro(lead, options) {
    const messages = [
      `Hi ${lead.name || 'there'}! 👋 I'm ${options.agentName || 'your real estate advisor'} specializing in Dubai off-plan properties. I noticed your interest in ${lead.property_type || 'Dubai real estate'}. Would you like to explore some exclusive opportunities?`,
      
      `Hello ${lead.name || 'there'}! I have some exciting off-plan projects in Dubai that match your budget range. Can I share details with you?`,
      
      `Hi! 🏢 Exclusive off-plan opportunities in ${lead.city || 'Dubai'} available now. ${lead.budget_min ? `Starting from AED ${this.formatPrice(lead.budget_min)}` : 'Flexible payment plans'}. Interested?`
    ];

    return messages[Math.floor(Math.random() * messages.length)];
  }

  generateEmailSubject(lead, options) {
    const subjects = [
      `${lead.name}, Exclusive Off-Plan Opportunity in Dubai`,
      `Your Perfect Investment: ${lead.property_type || 'Property'} in Dubai`,
      `${lead.name}, Limited Time Offer - Dubai Off-Plan Properties`,
      `Investment Opportunity: High ROI Dubai Properties`,
      `${lead.name}, Your Dubai Real Estate Portfolio Awaits`,
      `Exclusive Access: Pre-Launch Dubai Properties`,
      `${lead.budget_min ? `Properties Under AED ${this.formatPrice(lead.budget_max || lead.budget_min)}` : 'Premium Dubai Properties'}`
    ];

    return subjects[Math.floor(Math.random() * subjects.length)];
  }

  personalize(template, lead, options) {
    let content = template.content;

    // Replace placeholders
    const replacements = {
      '{name}': lead.name || 'Valued Investor',
      '{firstName}': (lead.name || '').split(' ')[0] || 'there',
      '{propertyType}': lead.property_type || 'property',
      '{budget}': lead.budget_min ? `AED ${this.formatPrice(lead.budget_min)} - ${this.formatPrice(lead.budget_max || lead.budget_min)}` : 'your budget',
      '{location}': lead.city || 'Dubai',
      '{timeline}': lead.investment_timeline || 'your preferred timeline',
      '{agentName}': options.agentName || 'Your Real Estate Advisor',
      '{agentPhone}': options.agentPhone || '+971-XX-XXX-XXXX',
      '{agentEmail}': options.agentEmail || 'agent@example.com',
      '{company}': options.company || 'Espace Dubai'
    };

    for (const [placeholder, value] of Object.entries(replacements)) {
      content = content.replace(new RegExp(placeholder, 'g'), value);
    }

    return {
      subject: template.subject ? this.personalize({ content: template.subject }, lead, options).content : this.generateEmailSubject(lead, options),
      content
    };
  }

  formatPrice(price) {
    if (!price) return 'N/A';
    return new Intl.NumberFormat('en-AE', {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(price);
  }

  getInitialOutreachTemplates() {
    return [
      {
        subject: 'Exclusive Dubai Off-Plan Investment Opportunity',
        content: `Dear {name},

I hope this message finds you well.

I'm reaching out because I specialize in off-plan properties in Dubai, and I believe I have some exceptional investment opportunities that align with your interests.

Dubai's real estate market continues to show strong growth, with off-plan properties offering:
• Flexible payment plans (as low as 10% down payment)
• High ROI potential (8-12% annual returns)
• Capital appreciation during construction
• Tax-free investment environment

I'd love to share some exclusive pre-launch projects that match your criteria for {propertyType} in {location}.

Would you be available for a brief call this week to discuss these opportunities?

Best regards,
{agentName}
{company}
{agentPhone} | {agentEmail}`
      },
      {
        subject: 'Your Dubai Real Estate Investment Starts Here',
        content: `Hi {firstName},

Are you looking to invest in Dubai's booming real estate market?

I'm {agentName} from {company}, and I specialize in helping investors like you find the perfect off-plan properties in Dubai.

Why off-plan?
✓ Lower entry prices
✓ Flexible payment plans
✓ High appreciation potential
✓ Modern amenities and designs

I have access to exclusive pre-launch projects from top developers like Emaar, Damac, and Nakheel.

Based on your interest in {propertyType} properties, I'd love to show you some options within {budget}.

Can we schedule a quick 15-minute call?

Looking forward to hearing from you!

{agentName}
{agentPhone}`
      }
    ];
  }

  getFollowUpTemplates() {
    return [
      {
        subject: 'Following Up: Dubai Investment Opportunities',
        content: `Hi {firstName},

I wanted to follow up on my previous message about off-plan investment opportunities in Dubai.

I understand you're busy, but I didn't want you to miss out on some time-sensitive opportunities that match your criteria.

Quick question: Are you still interested in exploring {propertyType} investments in {location}?

If yes, I can send you a curated list of properties within {budget} with the best payment plans and ROI potential.

Just reply with "YES" and I'll send the details right away.

Best,
{agentName}`
      },
      {
        subject: 'New Listings Alert',
        content: `Dear {name},

Great news! We just received new off-plan listings that match your investment profile.

These properties won't last long, and I wanted to give you first access before they go public.

Highlights:
• Prime locations in Dubai
• Flexible payment plans
• Expected completion: 2025-2027
• ROI: 8-12% annually

Would you like me to send you the details?

Regards,
{agentName}
{company}`
      }
    ];
  }

  getMeetingRequestTemplates() {
    return [
      {
        subject: 'Let\'s Discuss Your Dubai Investment',
        content: `Hi {firstName},

I'd love to schedule a brief meeting to discuss your real estate investment goals in Dubai.

During our call, we can:
• Review your investment criteria
• Explore suitable off-plan projects
• Discuss payment plans and ROI
• Answer any questions you have

I have availability this week:
• Tuesday, 2:00 PM - 4:00 PM
• Wednesday, 10:00 AM - 12:00 PM
• Thursday, 3:00 PM - 5:00 PM

Which time works best for you?

Looking forward to connecting!

{agentName}
{agentPhone}`
      }
    ];
  }

  getValuePropositionTemplates() {
    return [
      {
        subject: 'Why Invest in Dubai Off-Plan Properties?',
        content: `Dear {name},

Dubai's off-plan market offers unique advantages for investors:

💰 FINANCIAL BENEFITS
• 10-20% lower prices than ready properties
• Flexible payment plans (pay during construction)
• No property tax or capital gains tax
• High rental yields (6-9% annually)

📈 MARKET ADVANTAGES
• Strong economic growth
• World-class infrastructure
• Expo 2020 legacy projects
• Growing population and tourism

🏗️ DEVELOPER GUARANTEES
• Escrow account protection
• RERA regulations
• Established developers with proven track records

As your real estate advisor, I can help you:
✓ Find the best investment opportunities
✓ Negotiate favorable terms
✓ Navigate the buying process
✓ Maximize your ROI

Ready to start your Dubai investment journey?

{agentName}
{company}
{agentPhone} | {agentEmail}`
      }
    ];
  }
}

module.exports = new ContentGeneratorAgent();
