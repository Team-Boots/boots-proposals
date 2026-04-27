import { describe, it, expect, vi } from 'vitest';
import { GoogleDriveClient } from '../../../src/integrations/clients/google-drive';
import type { ConnectedSourceRow } from '../../../src/integrations/types';

function makeSource(): ConnectedSourceRow {
  return {
    id: 'src-1',
    org_id: 'org-1',
    provider: 'google_drive',
    display_name: 'Google Drive',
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

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/plain' },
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

const DOC_MIME = 'application/vnd.google-apps.document';
const SHEET_MIME = 'application/vnd.google-apps.spreadsheet';

describe('GoogleDriveClient', () => {
  it('paginates files using nextPageToken cursor', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          files: [
            { id: 'f1', name: 'Doc 1', mimeType: DOC_MIME },
            { id: 'f2', name: 'Sheet 1', mimeType: SHEET_MIME },
          ],
          nextPageToken: 'token-2',
        }),
      )
      .mockResolvedValueOnce(textResponse('Doc body 1'))
      .mockResolvedValueOnce(textResponse('a,b\n1,2'))
      .mockResolvedValueOnce(
        jsonResponse({
          files: [{ id: 'f3', name: 'Doc 2', mimeType: DOC_MIME }],
        }),
      )
      .mockResolvedValueOnce(textResponse('Doc body 2'));

    const client = new GoogleDriveClient(makeSource(), 'token-abc', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('files'));

    expect(items).toHaveLength(3);
    expect(items[0].externalId).toBe('f1');
    expect(items[0].documentType).toBe('google_drive.doc');
    expect((items[0].payload as { exported_text: string }).exported_text).toBe('Doc body 1');
    expect(items[1].documentType).toBe('google_drive.sheet');
    expect((items[1].payload as { exported_text: string }).exported_text).toBe('a,b\n1,2');
    expect(items[2].externalId).toBe('f3');

    expect(fetchImpl).toHaveBeenCalledTimes(5);
    const list1 = fetchImpl.mock.calls[0][0] as string;
    const list2 = fetchImpl.mock.calls[3][0] as string;
    expect(list1).toContain('/drive/v3/files?');
    expect(list1).not.toContain('pageToken=');
    expect(list2).toContain('pageToken=token-2');

    const headers = fetchImpl.mock.calls[0][1].headers;
    expect(headers.Authorization).toBe('Bearer token-abc');
  });

  it('exports Docs as text/plain and Sheets as text/csv', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          files: [
            { id: 'd1', mimeType: DOC_MIME },
            { id: 's1', mimeType: SHEET_MIME },
          ],
        }),
      )
      .mockResolvedValueOnce(textResponse('doc text'))
      .mockResolvedValueOnce(textResponse('csv text'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    await collect(client.list('files'));

    const docExportUrl = fetchImpl.mock.calls[1][0] as string;
    const sheetExportUrl = fetchImpl.mock.calls[2][0] as string;
    expect(docExportUrl).toContain('/drive/v3/files/d1/export?');
    expect(docExportUrl).toContain('mimeType=text%2Fplain');
    expect(sheetExportUrl).toContain('/drive/v3/files/s1/export?');
    expect(sheetExportUrl).toContain('mimeType=text%2Fcsv');
  });

  it('list query restricts to Docs and Sheets and excludes trashed', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse({ files: [] }));
    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    await collect(client.list('files'));

    const url = new URL(fetchImpl.mock.calls[0][0] as string);
    expect(url.searchParams.get('pageSize')).toBe('100');
    const q = url.searchParams.get('q') ?? '';
    expect(q).toContain('trashed=false');
    expect(q).toContain("mimeType='application/vnd.google-apps.document'");
    expect(q).toContain("mimeType='application/vnd.google-apps.spreadsheet'");
  });

  it('skips files with unsupported mime types and does not export them', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          files: [
            { id: 'doc1', mimeType: DOC_MIME },
            { id: 'pdf1', mimeType: 'application/pdf' },
          ],
        }),
      )
      .mockResolvedValueOnce(textResponse('doc text'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('files'));

    expect(items).toHaveLength(1);
    expect(items[0].externalId).toBe('doc1');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('retries on 429 and recovers', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(429, 'rate limit'))
      .mockResolvedValueOnce(jsonResponse({ files: [{ id: 'd1', mimeType: DOC_MIME }] }))
      .mockResolvedValueOnce(textResponse('body'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('files'));

    expect(items).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('retries on 5xx and recovers', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(503, 'unavailable'))
      .mockResolvedValueOnce(jsonResponse({ files: [{ id: 'd1', mimeType: DOC_MIME }] }))
      .mockResolvedValueOnce(textResponse('body'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('files'));

    expect(items).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('throws after exhausting retries on persistent 5xx', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(503, 'down'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('files'))).rejects.toThrow(/Google Drive API 503/);
    expect(fetchImpl).toHaveBeenCalledTimes(4); // initial + 3 retries
  });

  it('throws immediately on 401 (caller marks source as error)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(401, 'unauthorized'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('files'))).rejects.toThrow(/Google Drive API 401/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('throws immediately on 403 (missing scopes)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(errorResponse(403, 'forbidden'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('files'))).rejects.toThrow(/Google Drive API 403/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown method strings', async () => {
    const fetchImpl = vi.fn();
    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });

    await expect(collect(client.list('docs'))).rejects.toThrow(/Unknown Google Drive method/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('parses createdTime/modifiedTime into Date objects', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          files: [
            {
              id: 'd1',
              name: 'Plan',
              mimeType: DOC_MIME,
              createdTime: '2026-01-15T10:00:00Z',
              modifiedTime: '2026-04-01T12:30:00Z',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(textResponse('body'));

    const client = new GoogleDriveClient(makeSource(), 'tok', {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryBaseDelayMs: 0,
    });
    const items = await collect(client.list('files'));

    expect(items[0].sourceCreatedAt).toBeInstanceOf(Date);
    expect(items[0].sourceUpdatedAt).toBeInstanceOf(Date);
    expect(items[0].sourceCreatedAt?.toISOString()).toBe('2026-01-15T10:00:00.000Z');
  });
});
