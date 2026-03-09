import { describe, it, expect } from 'vitest';
import { parseLeadCaptured, stripLeadCapturedTag } from '@/components/landing/sales-chat-utils';

describe('parseLeadCaptured', () => {
  it('extracts name and email from lead_captured tag', () => {
    const text = 'Sent! Check your inbox. <lead_captured>{"name":"Jake","email":"jake@test.com"}</lead_captured>';
    const result = parseLeadCaptured(text);
    expect(result).toEqual({ name: 'Jake', email: 'jake@test.com' });
  });

  it('returns null when no tag present', () => {
    const result = parseLeadCaptured('Just a normal message');
    expect(result).toBeNull();
  });

  it('returns null on malformed JSON', () => {
    const result = parseLeadCaptured('<lead_captured>not json</lead_captured>');
    expect(result).toBeNull();
  });
});

describe('stripLeadCapturedTag', () => {
  it('removes lead_captured tag from text', () => {
    const text = 'Hello <lead_captured>{"name":"a","email":"b"}</lead_captured> world';
    expect(stripLeadCapturedTag(text)).toBe('Hello  world');
  });

  it('returns original text when no tag', () => {
    expect(stripLeadCapturedTag('no tags here')).toBe('no tags here');
  });
});
