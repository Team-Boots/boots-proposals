/**
 * Additional edge case tests for lib/lead-email-template.ts
 *
 * Covers: services cap at 3, industry-only/services-only rendering,
 * empty arrays, and XSS/HTML entity handling in user inputs.
 */
import { describe, it, expect } from 'vitest';
import { buildLeadFollowUpEmail } from '@/lib/lead-email-template';

const BASE_PARAMS = {
  calendarLink: 'https://calendar.app.google/test',
  signupLink: 'https://agentboots.ai/signup',
};

describe('buildLeadFollowUpEmail — edge cases', () => {
  it('caps services list at 3 items', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Tess',
      companyName: 'TestCo',
      services: ['lawn care', 'snow removal', 'landscaping', 'irrigation', 'hardscaping'],
    });

    expect(result.html).toContain('lawn care');
    expect(result.html).toContain('snow removal');
    expect(result.html).toContain('landscaping');
    expect(result.html).not.toContain('irrigation');
    expect(result.html).not.toContain('hardscaping');
  });

  it('renders industry line without services', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Dan',
      companyName: 'DanCo',
      industry: 'plumbing',
    });

    expect(result.html).toContain("You're in plumbing");
    // No services text
    expect(result.html).not.toContain('offering');
  });

  it('renders services line without industry', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Eve',
      companyName: 'EveCo',
      services: ['web design', 'SEO'],
    });

    // When no industry, services starts with "Offering" (capital O)
    expect(result.html).toContain('Offering web design, SEO');
    expect(result.html).not.toContain("You're in");
  });

  it('renders industry AND services together', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Fay',
      companyName: 'FayCo',
      industry: 'landscaping',
      services: ['mowing', 'edging'],
    });

    // When both present: "You're in landscaping offering mowing, edging"
    expect(result.html).toContain("You're in landscaping");
    expect(result.html).toContain('offering mowing, edging');
  });

  it('handles empty services array (no profile summary)', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Gus',
      companyName: 'GusCo',
      services: [],
    });

    // No industry, empty services => no profile summary <li>
    expect(result.html).not.toContain("You're in");
    expect(result.html).not.toContain('Offering');
    // But core content is still present
    expect(result.html).toContain('Gus');
    expect(result.html).toContain('GusCo');
  });

  it('renders each insight as a separate list item', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Hal',
      companyName: 'HalCo',
      insights: ['Weak mobile site', 'No reviews page', 'Missing CTAs'],
    });

    expect(result.html).toContain('<li>Weak mobile site</li>');
    expect(result.html).toContain('<li>No reviews page</li>');
    expect(result.html).toContain('<li>Missing CTAs</li>');
  });

  it('handles empty insights array', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Ivy',
      companyName: 'IvyCo',
      insights: [],
    });

    // Still produces valid HTML, no crash
    expect(result.html).toContain('Ivy');
    expect(result.html).toContain('IvyCo');
  });

  it('HTML-escapes user inputs to prevent injection', () => {
    // The template or environment escapes HTML entities in user-provided values.
    // This test documents and verifies that behavior.
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: '<script>alert(1)</script>',
      companyName: 'Evil&Co',
      insights: ['<img src=x onerror=alert(1)>'],
    });

    // Verify HTML entities are escaped
    expect(result.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(result.html).toContain('Evil&amp;Co');
    expect(result.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    // Raw dangerous tags should NOT appear
    expect(result.html).not.toContain('<script>alert(1)</script>');
  });

  it('includes both CTA buttons with correct links', () => {
    const result = buildLeadFollowUpEmail({
      ...BASE_PARAMS,
      name: 'Jo',
      companyName: 'JoCo',
    });

    expect(result.html).toContain('Book a Free Consult');
    expect(result.html).toContain('Start Free');
    expect(result.html).toContain(BASE_PARAMS.calendarLink);
    expect(result.html).toContain(BASE_PARAMS.signupLink);
  });
});
