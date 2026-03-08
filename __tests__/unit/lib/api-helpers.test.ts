/**
 * BUG-2: parseJsonBody() — Safe JSON Parsing
 *
 * Verifies that parseJsonBody returns parsed body for valid JSON,
 * and returns a 400 Response for invalid/malformed JSON.
 */

import { describe, test, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api-helpers';

function makeRequest(body: string, contentType = 'application/json'): NextRequest {
  return new NextRequest('http://localhost:3000/api/test', {
    method: 'POST',
    body,
    headers: { 'Content-Type': contentType },
  });
}

describe('parseJsonBody()', () => {
  test('returns parsed body for valid JSON', async () => {
    const req = makeRequest(JSON.stringify({ name: 'test', count: 42 }));
    const result = await parseJsonBody(req);
    expect(result).not.toBeInstanceOf(Response);
    expect(result).toEqual({ name: 'test', count: 42 });
  });

  test('returns 400 Response for malformed JSON', async () => {
    const req = makeRequest('{ invalid json !!!');
    const result = await parseJsonBody(req);
    expect(result).toBeInstanceOf(Response);
    const res = result as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Invalid JSON');
  });

  test('returns 400 Response for empty body', async () => {
    const req = makeRequest('');
    const result = await parseJsonBody(req);
    expect(result).toBeInstanceOf(Response);
    const res = result as Response;
    expect(res.status).toBe(400);
  });

  test('returns parsed body for valid nested JSON', async () => {
    const payload = { outer: { inner: [1, 2, 3] }, flag: true };
    const req = makeRequest(JSON.stringify(payload));
    const result = await parseJsonBody<typeof payload>(req);
    expect(result).not.toBeInstanceOf(Response);
    expect((result as typeof payload).outer.inner).toEqual([1, 2, 3]);
  });

  test('returns parsed body for JSON array', async () => {
    const req = makeRequest(JSON.stringify([1, 2, 3]));
    const result = await parseJsonBody<number[]>(req);
    expect(result).not.toBeInstanceOf(Response);
    expect(result).toEqual([1, 2, 3]);
  });
});
