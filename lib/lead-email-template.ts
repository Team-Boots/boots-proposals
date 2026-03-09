interface LeadEmailParams {
  name: string;
  companyName: string;
  industry?: string;
  services?: string[];
  insights?: string[];
  calendarLink: string;
  signupLink: string;
}

export function buildLeadFollowUpEmail(params: LeadEmailParams): {
  subject: string;
  html: string;
} {
  const { name, companyName, industry, services, insights, calendarLink, signupLink } = params;

  const subject = `Ideas for ${companyName}`;

  const industryLine = industry ? `You're in ${industry}` : '';
  const servicesLine = services?.length
    ? `${industryLine ? ' offering ' : 'Offering '}${services.slice(0, 3).join(', ')}`
    : '';
  const profileSummary = industryLine || servicesLine
    ? `<li>${industryLine}${servicesLine}</li>`
    : '';

  const insightLines = (insights || [])
    .map((i) => `<li>${i}</li>`)
    .join('\n');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px; color: #1a1a2e;">
  <div style="text-align: center; margin-bottom: 32px;">
    <div style="font-size: 24px; font-weight: 700; color: #1a1a2e;">Boots AI</div>
  </div>

  <p style="font-size: 16px; line-height: 1.6;">Hi ${name},</p>

  <p style="font-size: 16px; line-height: 1.6;">Thanks for chatting with Boots! Here's what I noticed about ${companyName}:</p>

  <ul style="font-size: 15px; line-height: 1.8; color: #333;">
    ${profileSummary}
    ${insightLines}
    <li>Businesses like yours close more deals with professional, branded proposals that clients can review on any device.</li>
  </ul>

  <p style="font-size: 16px; line-height: 1.6;">Ready to see how it works?</p>

  <div style="text-align: center; margin: 32px 0;">
    <a href="${calendarLink}" style="display: inline-block; padding: 14px 28px; background-color: #1a1a2e; color: #d4af37; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; margin-right: 12px;">Book a Free Consult</a>
    <a href="${signupLink}" style="display: inline-block; padding: 14px 28px; background-color: #d4af37; color: #1a1a2e; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px;">Start Free</a>
  </div>

  <p style="font-size: 14px; color: #888; margin-top: 40px;">— Boots</p>
</body>
</html>`;

  return { subject, html };
}
