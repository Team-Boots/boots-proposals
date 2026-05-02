import { describe, test, expect } from 'vitest';
import { extractJson } from '../../src/utils/extract-json';

describe('extractJson', () => {
  test('parses bare JSON object', () => {
    const result = extractJson('{"name":"test","value":42}');
    expect(result).toEqual({ name: 'test', value: 42 });
  });

  test('parses JSON wrapped in ```json fences', () => {
    const input = '```json\n{"project_name":"AI Bot"}\n```';
    const result = extractJson(input);
    expect(result).toEqual({ project_name: 'AI Bot' });
  });

  test('parses JSON wrapped in ``` fences (no language tag)', () => {
    const input = '```\n{"key":"value"}\n```';
    const result = extractJson(input);
    expect(result).toEqual({ key: 'value' });
  });

  test('parses JSON with surrounding prose', () => {
    const input = 'Here is the proposal:\n\n{"project_name":"Test"}\n\nLet me know if you need changes.';
    const result = extractJson(input);
    expect(result).toEqual({ project_name: 'Test' });
  });

  test('parses nested JSON objects', () => {
    const input = '{"outer":{"inner":"value"},"list":[1,2,3]}';
    const result = extractJson(input);
    expect(result).toEqual({ outer: { inner: 'value' }, list: [1, 2, 3] });
  });

  test('handles whitespace and newlines in JSON', () => {
    const input = `{
  "project_name": "Test",
  "features": {
    "items": []
  }
}`;
    const result = extractJson(input);
    expect(result).toEqual({ project_name: 'Test', features: { items: [] } });
  });

  test('throws on empty string', () => {
    expect(() => extractJson('')).toThrow('Failed to extract valid JSON from AI response');
  });

  test('throws on string with no JSON', () => {
    expect(() => extractJson('This is just plain text with no JSON at all.')).toThrow(
      'Failed to extract valid JSON from AI response'
    );
  });

  test('throws on bare array (not an object)', () => {
    expect(() => extractJson('[1, 2, 3]')).toThrow('Failed to extract valid JSON from AI response');
  });

  test('repairs unquoted property names', () => {
    const result = extractJson('{name: "missing quotes"}');
    expect(result).toEqual({ name: 'missing quotes' });
  });

  test('repairs trailing comma before }', () => {
    const result = extractJson('{"name":"test",}');
    expect(result).toEqual({ name: 'test' });
  });

  test('repairs trailing comma before ]', () => {
    const result = extractJson('{"items":["a","b",]}');
    expect(result).toEqual({ items: ['a', 'b'] });
  });

  test('repairs nested trailing commas', () => {
    const result = extractJson('{"a":{"b":"c",},"d":[1,2,],}');
    expect(result).toEqual({ a: { b: 'c' }, d: [1, 2] });
  });

  test('repairs truncated JSON (missing closing braces)', () => {
    const result = extractJson('{"project":"Test","features":{"items":["one","two"]');
    expect(result).toEqual({ project: 'Test', features: { items: ['one', 'two'] } });
  });

  test('repairs truncated JSON mid-array', () => {
    const result = extractJson('{"list":[1,2,3');
    expect(result).toEqual({ list: [1, 2, 3] });
  });

  test('uses greedy regex — picks outermost braces with multiple objects', () => {
    // The greedy regex \{[\s\S]*\} matches from first { to last }
    // so {"a":1} {"b":2} becomes {"a":1} {"b":2} which is invalid JSON
    // This documents current behavior — it will throw on truly separate objects
    const input = 'first: {"a":1} second: {"b":2}';
    // The greedy match captures {"a":1} second: {"b":2} which is invalid
    expect(() => extractJson(input)).toThrow();
  });

  test('handles JSON in fences with extra whitespace', () => {
    const input = '```json\n\n  {"key":"value"}  \n\n```';
    const result = extractJson(input);
    expect(result).toEqual({ key: 'value' });
  });

  test('repairs single-quoted property names', () => {
    const result = extractJson("{'findings': []}");
    expect(result).toEqual({ findings: [] });
  });

  test('repairs single-quoted string values', () => {
    const result = extractJson("{'name': 'Acme Co'}");
    expect(result).toEqual({ name: 'Acme Co' });
  });

  test('repairs unquoted property names with nested object', () => {
    const result = extractJson('{findings: [{label: "x", score: 0.5}]}');
    expect(result).toEqual({ findings: [{ label: 'x', score: 0.5 }] });
  });

  test('repairs smart double quotes', () => {
    const result = extractJson('{“name”: “Acme”}');
    expect(result).toEqual({ name: 'Acme' });
  });

  test('repairs smart single quotes around keys and values', () => {
    const result = extractJson('{‘name’: ‘Acme’}');
    expect(result).toEqual({ name: 'Acme' });
  });

  test('preserves apostrophes inside double-quoted strings', () => {
    const result = extractJson('{"finding": "It\'s great"}');
    expect(result).toEqual({ finding: "It's great" });
  });

  test('escapes embedded double quotes when converting single-quoted strings', () => {
    const result = extractJson(`{'quote': 'He said "hi"'}`);
    expect(result).toEqual({ quote: 'He said "hi"' });
  });

  test('preserves colons inside single-quoted URL values', () => {
    const result = extractJson(`{'url': 'https://example.com:8080/x'}`);
    expect(result).toEqual({ url: 'https://example.com:8080/x' });
  });

  test('does not mangle true/false/null values', () => {
    const result = extractJson('{flag: true, off: false, n: null}');
    expect(result).toEqual({ flag: true, off: false, n: null });
  });

  test('repairs mix of fence + smart quotes + trailing comma', () => {
    const input = '```json\n{“findings”: [{“label”: “x”,}]}\n```';
    const result = extractJson(input);
    expect(result).toEqual({ findings: [{ label: 'x' }] });
  });

  test('repairs trailing comma combined with single-quoted keys', () => {
    const result = extractJson("{'findings': [{'finding': 'a',}]}");
    expect(result).toEqual({ findings: [{ finding: 'a' }] });
  });
});
