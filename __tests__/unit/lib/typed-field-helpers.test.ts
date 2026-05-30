import { describe, it, expect } from 'vitest';
import { parseIsoDate, parseCurrency } from '@/lib/typed-field-helpers';

describe('parseIsoDate', () => {
  it('returns ISO string for well-formed input', () => {
    expect(parseIsoDate('2026-04-30')).toBe('2026-04-30');
  });

  it('trims whitespace', () => {
    expect(parseIsoDate('  2026-04-30  ')).toBe('2026-04-30');
  });

  it('returns null for null/undefined/empty', () => {
    expect(parseIsoDate(null)).toBe(null);
    expect(parseIsoDate(undefined)).toBe(null);
    expect(parseIsoDate('')).toBe(null);
    expect(parseIsoDate('   ')).toBe(null);
  });

  it('returns null for non-ISO formats', () => {
    expect(parseIsoDate('April 2026')).toBe(null);
    expect(parseIsoDate('4/30/2026')).toBe(null);
    expect(parseIsoDate('2026-4-30')).toBe(null);
    expect(parseIsoDate('26-04-30')).toBe(null);
    expect(parseIsoDate('2026-04-30T00:00:00Z')).toBe(null);
  });
});

describe('parseCurrency', () => {
  it('parses plain numbers', () => {
    expect(parseCurrency('10500')).toBe(10500);
    expect(parseCurrency('0')).toBe(0);
  });

  it('parses dollar-formatted strings', () => {
    expect(parseCurrency('$10,500')).toBe(10500);
    expect(parseCurrency('$14,413,350')).toBe(14413350);
    expect(parseCurrency('$0')).toBe(0);
  });

  it('parses decimal values', () => {
    expect(parseCurrency('$1,234.56')).toBe(1234.56);
    expect(parseCurrency('999.99')).toBe(999.99);
  });

  it('handles negative values', () => {
    expect(parseCurrency('-500')).toBe(-500);
    expect(parseCurrency('-$1,000.50')).toBe(-1000.5);
  });

  it('returns null for null/undefined/empty', () => {
    expect(parseCurrency(null)).toBe(null);
    expect(parseCurrency(undefined)).toBe(null);
    expect(parseCurrency('')).toBe(null);
  });

  it('returns null for unparseable strings', () => {
    expect(parseCurrency('abc')).toBe(null);
    expect(parseCurrency('not a number')).toBe(null);
    expect(parseCurrency('$$$')).toBe(null);
    expect(parseCurrency('1.2.3')).toBe(null);
  });

  it('returns null for empty result after stripping', () => {
    expect(parseCurrency('$,.')).toBe(null);
  });
});
