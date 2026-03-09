import { describe, it, expect } from 'vitest';
import { buildLeadFollowUpEmail } from '@/lib/lead-email-template';

describe('buildLeadFollowUpEmail', () => {
  it('returns subject and html with personalized content', () => {
    const result = buildLeadFollowUpEmail({
      name: 'Jake',
      companyName: 'LandscapingPros',
      industry: 'landscaping',
      services: ['residential mowing', 'commercial maintenance'],
      insights: ['Strong service pages but no case studies', 'No pricing visibility'],
      calendarLink: 'https://calendar.app.google/test',
      signupLink: 'https://agentboots.ai/signup',
    });

    expect(result.subject).toBe('Ideas for LandscapingPros');
    expect(result.html).toContain('Jake');
    expect(result.html).toContain('LandscapingPros');
    expect(result.html).toContain('residential mowing');
    expect(result.html).toContain('Strong service pages but no case studies');
    expect(result.html).toContain('https://calendar.app.google/test');
    expect(result.html).toContain('https://agentboots.ai/signup');
  });

  it('handles missing optional fields gracefully', () => {
    const result = buildLeadFollowUpEmail({
      name: 'Sam',
      companyName: 'SamCo',
      calendarLink: 'https://calendar.app.google/test',
      signupLink: 'https://agentboots.ai/signup',
    });

    expect(result.subject).toBe('Ideas for SamCo');
    expect(result.html).toContain('Sam');
    expect(result.html).not.toContain('undefined');
    expect(result.html).not.toContain('null');
  });
});
