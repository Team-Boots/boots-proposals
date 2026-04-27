import { describe, it, expect, vi } from 'vitest';
import { HubspotClient } from '../../../src/integrations/clients/hubspot';
import type { ConnectedSourceRow } from '../../../src/integrations/types';

function makeSource(): ConnectedSourceRow {
  return {
    id: 'src-1',
    org_id: 'org-1',
    provider: 'hubspot',
    display_name: 'HubSpot',
    mcp_server_url: null,
    access_token_vault_id: 'v-access',
    refresh_token_vault_id: 'v-refresh',
    token_expires_at: '2099-01-01T00:00:00Z',
    scopes: null,
    provider_metadata: {},
    status: 'active',
    status_message: null,
    last_synced_at: null,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  }) as Response;
}

function errorResponse(status: number, body = ''): Response {
  return new Response(body, { status }) as Response;
}

async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of gen) out.push(item);
  return out;
}

describe('HubspotClient', () => {
  it('paginates contacts using paging.next.after cursor', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          results: [{ id: '1', properties: { firstname: 'A' } }],
          paging: { next: { after: 'cursor-2' } },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          results: [{ id: '2', properties: { firstname: 'B' } }],
        }),
      );

    const client = new HubspotClient(makeSource(), 'token-abc', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('contacts'));

    expect(items).toHaveLength(2);
    expect(items[0].externalId).toBe('1');
    expect(items[0].documentType).toBe('hubspot.contact');
    expect(items[1].externalId).toBe('2');

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const firstUrl = fetchImpl.mock.calls[0][0] as string;
    const secondUrl = fetchImpl.mock.calls[1][0] as string;
    expect(firstUrl).toContain('/crm/v3/objects/contacts');
    expect(firstUrl).toContain('limit=100');
    expect(firstUrl).toContain('properties=firstname');
    expect(firstUrl).not.toContain('after=');
    expect(secondUrl).toContain('after=cursor-2');

    const headers = fetchImpl.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer token-abc');
  });

  it('flattens deal associations.companies into string[]', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        results: [
          {
            id: 'deal-1',
            properties: { dealname: 'Q4 Refresh' },
            associations: {
              companies: { results: [{ id: 'co-9' }, { id: 'co-10' }] },
            },
          },
        ],
      }),
    );

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('deals'));

    expect(items).toHaveLength(1);
    expect(items[0].documentType).toBe('hubspot.deal');
    const payload = items[0].payload as {
      associations?: { companies?: string[] };
    };
    expect(payload.associations?.companies).toEqual(['co-9', 'co-10']);

    const dealUrl = fetchImpl.mock.calls[0][0] as string;
    expect(dealUrl).toContain('associations=companies');
  });

  it('retries on 429 and recovers', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(429, 'rate limit'))
      .mockResolvedValueOnce(jsonResponse({ results: [{ id: '1' }] }));

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('companies'));

    expect(items).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('retries on 5xx and recovers', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(503, 'unavailable'))
      .mockResolvedValueOnce(jsonResponse({ results: [{ id: '1' }] }));

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('companies'));

    expect(items).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('throws after exhausting retries on persistent 5xx', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(503, 'down'));

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('companies'))).rejects.toThrow(/HubSpot API 503/);
    expect(fetchImpl).toHaveBeenCalledTimes(4); // initial + 3 retries
  });

  it('throws immediately on 401 (caller marks source as error)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(401, 'unauthorized'));

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('contacts'))).rejects.toThrow(/HubSpot API 401/);
    expect(fetchImpl).toHaveBeenCalledTimes(1); // no retries on 401
  });

  it('throws immediately on 403 (missing scopes)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(403, 'forbidden'));

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('companies'))).rejects.toThrow(/HubSpot API 403/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown method strings', async () => {
    const fetchImpl = vi.fn();
    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('tickets'))).rejects.toThrow(/Unknown HubSpot method/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('parses createdAt/updatedAt into Date objects', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        results: [
          {
            id: '1',
            properties: { name: 'Acme' },
            createdAt: '2026-01-15T10:00:00Z',
            updatedAt: '2026-04-01T12:30:00Z',
          },
        ],
      }),
    );

    const client = new HubspotClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('companies'));

    expect(items[0].sourceCreatedAt).toBeInstanceOf(Date);
    expect(items[0].sourceUpdatedAt).toBeInstanceOf(Date);
    expect(items[0].sourceCreatedAt?.toISOString()).toBe('2026-01-15T10:00:00.000Z');
  });
});
