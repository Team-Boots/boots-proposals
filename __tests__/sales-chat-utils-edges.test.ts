/**
 * Additional edge case tests for components/landing/sales-chat-utils.ts
 *
 * Covers: partial JSON fields, whitespace in tags, multiple tags,
 * empty input, and extra fields in JSON.
 */
import { describe, it, expect } from 'vitest';
import { parseLeadCaptured, stripLeadCapturedTag } from '@/components/landing/sales-chat-utils';

describe('parseLeadCaptured — edge cases', () => {
  it('returns null when JSON has name but no email', () => {
    const result = parseLeadCaptured('<lead_captured>{"name":"Jake"}</lead_captured>');
    expect(result).toBeNull();
  });

  it('returns null when JSON has email but no name', () => {
    const result = parseLeadCaptured('<lead_captured>{"email":"jake@test.com"}</lead_captured>');
    expect(result).toBeNull();
  });

  it('returns null when name is empty string', () => {
    const result = parseLeadCaptured('<lead_captured>{"name":"","email":"a@b.com"}</lead_captured>');
    expect(result).toBeNull();
  });

  it('returns null when email is empty string', () => {
    const result = parseLeadCaptured('<lead_captured>{"name":"Jo","email":""}</lead_captured>');
    expect(result).toBeNull();
  });

  it('handles whitespace inside the tag', () => {
    const text = '<lead_captured>  {"name":"Jo","email":"jo@test.com"}  </lead_captured>';
    const result = parseLeadCaptured(text);
    expect(result).toEqual({ name: 'Jo', email: 'jo@test.com' });
  });

  it('handles newlines inside the tag', () => {
    const text = '<lead_captured>\n{"name":"Jo","email":"jo@test.com"}\n</lead_captured>';
    const result = parseLeadCaptured(text);
    expect(result).toEqual({ name: 'Jo', email: 'jo@test.com' });
  });

  it('only extracts name and email from JSON with extra fields', () => {
    const text = '<lead_captured>{"name":"Jo","email":"jo@test.com","phone":"555-1234"}</lead_captured>';
    const result = parseLeadCaptured(text);
    expect(result).toEqual({ name: 'Jo', email: 'jo@test.com' });
  });

  it('returns null for empty string input', () => {
    expect(parseLeadCaptured('')).toBeNull();
  });

  it('returns null for empty JSON object in tag', () => {
    expect(parseLeadCaptured('<lead_captured>{}</lead_captured>')).toBeNull();
  });
});

describe('stripLeadCapturedTag — edge cases', () => {
  it('strips multiple lead_captured tags', () => {
    const text = 'A <lead_captured>{"a":1}</lead_captured> B <lead_captured>{"b":2}</lead_captured> C';
    expect(stripLeadCapturedTag(text)).toBe('A  B  C');
  });

  it('strips tag with multiline content', () => {
    const text = 'Hello <lead_captured>\n{"name":"x","email":"y"}\n</lead_captured> world';
    expect(stripLeadCapturedTag(text)).toBe('Hello  world');
  });

  it('returns empty string when input is only a tag', () => {
    const text = '<lead_captured>{"name":"x","email":"y"}</lead_captured>';
    expect(stripLeadCapturedTag(text)).toBe('');
  });

  it('handles empty string input', () => {
    expect(stripLeadCapturedTag('')).toBe('');
  });
});
