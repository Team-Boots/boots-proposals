import type { ConnectedSourceRow, McpClient, Provider, RawItem } from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const PAGE_SIZE = 100;
const MAX_RETRIES = 3;

const FIELDS = 'nextPageToken,files(id,name,mimeType,createdTime,modifiedTime)';

// Drive's `q` syntax uses single-quoted string literals.
const QUERY =
  "trashed=false and (mimeType='application/vnd.google-apps.document' or mimeType='application/vnd.google-apps.spreadsheet')";

const EXPORT_SPEC: Record<string, { exportType: string; documentType: string }> = {
  'application/vnd.google-apps.document': {
    exportType: 'text/plain',
    documentType: 'google_drive.doc',
  },
  'application/vnd.google-apps.spreadsheet': {
    exportType: 'text/csv',
    documentType: 'google_drive.sheet',
  },
};

interface DriveFileMeta {
  id?: string;
  name?: string;
  mimeType?: string;
  createdTime?: string;
  modifiedTime?: string;
}

interface DriveListPage {
  files?: DriveFileMeta[];
  nextPageToken?: string;
}

export interface GoogleDriveClientOptions {
  retryBaseDelayMs?: number;
  fetchImpl?: typeof fetch;
}

export class GoogleDriveClient implements McpClient {
  readonly provider: Provider = 'google_drive';
  private readonly accessToken: string;
  private readonly retryBaseDelayMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(
    _source: ConnectedSourceRow,
    accessToken: string,
    options: GoogleDriveClientOptions = {},
  ) {
    this.accessToken = accessToken;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 1000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async *list(method: string): AsyncGenerator<RawItem> {
    if (method !== 'files') {
      throw new Error(`Unknown Google Drive method: ${method}`);
    }

    let pageToken: string | undefined;
    do {
      const url = this.buildListUrl(pageToken);
      const page = await this.fetchJson<DriveListPage>(url);
      for (const file of page.files ?? []) {
        const item = await this.toRawItem(file);
        if (item) yield item;
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
  }

  private buildListUrl(pageToken: string | undefined): string {
    const params = new URLSearchParams({
      pageSize: String(PAGE_SIZE),
      fields: FIELDS,
      q: QUERY,
    });
    if (pageToken) params.set('pageToken', pageToken);
    return `${DRIVE_API_BASE}/files?${params.toString()}`;
  }

  private async toRawItem(file: DriveFileMeta): Promise<RawItem | null> {
    if (!file.id || !file.mimeType) return null;
    const spec = EXPORT_SPEC[file.mimeType];
    if (!spec) return null;

    const exportedText = await this.exportFile(file.id, spec.exportType);

    return {
      externalId: file.id,
      documentType: spec.documentType,
      payload: {
        id: file.id,
        name: file.name ?? '',
        mimeType: file.mimeType,
        exported_text: exportedText,
      },
      normalizedText: '',
      sourceCreatedAt: file.createdTime ? new Date(file.createdTime) : undefined,
      sourceUpdatedAt: file.modifiedTime ? new Date(file.modifiedTime) : undefined,
    };
  }

  private async exportFile(fileId: string, exportMime: string): Promise<string> {
    const params = new URLSearchParams({ mimeType: exportMime });
    const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?${params.toString()}`;
    return await this.fetchText(url);
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const res = await this.fetchWithRetry(url);
    return (await res.json()) as T;
  }

  private async fetchText(url: string): Promise<string> {
    const res = await this.fetchWithRetry(url);
    return await res.text();
  }

  private async fetchWithRetry(url: string): Promise<Response> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt <= MAX_RETRIES) {
      const res = await this.fetchImpl(url, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          Accept: 'application/json',
        },
      });

      if (res.ok) return res;

      const isRetryable = res.status === 429 || res.status >= 500;
      const body = await res.text().catch(() => '');

      if (!isRetryable || attempt === MAX_RETRIES) {
        throw new Error(
          `Google Drive API ${res.status} on ${shortPath(url)}: ${body.slice(0, 300)}`,
        );
      }

      lastError = new Error(`Google Drive ${res.status}: ${body.slice(0, 200)}`);
      const delay = this.retryBaseDelayMs * 2 ** attempt;
      await sleep(delay);
      attempt++;
    }

    throw lastError ?? new Error('Google Drive fetch exhausted retries');
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shortPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}
