import { NextRequest, NextResponse } from 'next/server';

/**
 * Safely parse JSON body from a request.
 * Returns the parsed body or a 400 Response if the JSON is malformed.
 */
export async function parseJsonBody<T = Record<string, unknown>>(
  request: NextRequest,
): Promise<T | Response> {
  try {
    return await request.json() as T;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
}
