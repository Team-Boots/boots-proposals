import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from '@/lib/sanitize';

describe('sanitizeHtml', () => {
  it('strips script tags', () => {
    expect(sanitizeHtml('<script>alert(1)</script>')).not.toContain('script');
  });
  it('strips onerror with single quotes', () => {
    expect(sanitizeHtml("<img onerror='alert(1)' src=x>")).not.toContain('onerror');
  });
  it('strips mixed case event handlers', () => {
    expect(sanitizeHtml('<img OnErRoR="alert(1)" src=x>')).not.toContain('OnErRoR');
  });
  it('strips javascript: in href with entity encoding', () => {
    expect(sanitizeHtml('<a href="&#106;avascript:alert(1)">click</a>')).not.toContain('javascript');
  });
  it('preserves safe HTML', () => {
    expect(sanitizeHtml('<strong>bold</strong>')).toContain('<strong>bold</strong>');
  });
  it('strips style attributes to prevent CSS injection', () => {
    expect(sanitizeHtml('<span style="background:url(evil)">text</span>')).not.toContain('style');
  });
});
