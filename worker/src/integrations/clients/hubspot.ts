import type { ConnectedSourceRow, McpClient, Provider, RawItem } from '../types';

const HUBSPOT_API_BASE = 'https://api.hubapi.com/crm/v3/objects';
const PAGE_LIMIT = 100;
const MAX_RETRIES = 3;

const PROPERTIES: Record<string, string[]> = {
  contacts: [
    'firstname',
    'lastname',
    'email',
    'company',
    'jobtitle',
    'lifecyclestage',
    'lastmodifieddate',
  ],
  companies: [
    'name',
    'domain',
    'industry',
    'numberofemployees',
    'annualrevenue',
    'description',
  ],
  deals: ['dealname', 'amount', 'dealstage', 'closedate', 'pipeline'],
};

const DOCUMENT_TYPE: Record<string, string> = {
  contacts: 'hubspot.contact',
  companies: 'hubspot.company',
  deals: 'hubspot.deal',
};

interface HubSpotApiObject {
  id: string;
  properties?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
  associations?: {
    companies?: { results?: Array<{ id: string }> };
  };
}

interface HubSpotApiPage {
  results: HubSpotApiObject[];
  paging?: { next?: { after?: string } };
}

export interface HubspotClientOptions {
  retryBaseDelayMs?: number;
  fetchImpl?: typeof fetch;
}

export class HubspotClient implements McpClient {
  readonly provider: Provider = 'hubspot';
  private readonly accessToken: string;
  private readonly retryBaseDelayMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(
    _source: ConnectedSourceRow,
    accessToken: string,
    options: HubspotClientOptions = {},
  ) {
    this.accessToken = accessToken;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 1000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async *list(method: string): AsyncGenerator<RawItem> {
    const objectType = method.split('.').pop() ?? method;
    const properties = PROPERTIES[objectType];
    const documentType = DOCUMENT_TYPE[objectType];
    if (!properties || !documentType) {
      throw new Error(`Unknown HubSpot method: ${method}`);
    }

    let after: string | undefined;
    do {
      const url = this.buildPageUrl(objectType, properties, after);
      const page = await this.fetchPage(url);
      for (const obj of page.results) {
        yield this.toRawItem(obj, documentType);
      }
      after = page.paging?.next?.after;
    } while (after);
  }

  private buildPageUrl(
    objectType: string,
    properties: string[],
    after: string | undefined,
  ): string {
    const params = new URLSearchParams({
      limit: String(PAGE_LIMIT),
      properties: properties.join(','),
      archived: 'false',
    });
    if (objectType === 'deals') params.append('associations', 'companies');
    if (after) params.append('after', after);
    return `${HUBSPOT_API_BASE}/${objectType}?${params.toString()}`;
  }

  private async fetchPage(url: string): Promise<HubSpotApiPage> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt <= MAX_RETRIES) {
      const res = await this.fetchImpl(url, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          Accept: 'application/json',
        },
      });

      if (res.ok) {
        return (await res.json()) as HubSpotApiPage;
      }

      const isRetryable = res.status === 429 || res.status >= 500;
      const body = await res.text().catch(() => '');

      if (!isRetryable || attempt === MAX_RETRIES) {
        throw new Error(
          `HubSpot API ${res.status} on ${shortPath(url)}: ${body.slice(0, 300)}`,
        );
      }

      lastError = new Error(`HubSpot ${res.status}: ${body.slice(0, 200)}`);
      const delay = this.retryBaseDelayMs * 2 ** attempt;
      await sleep(delay);
      attempt++;
    }

    throw lastError ?? new Error('HubSpot fetch exhausted retries');
  }

  private toRawItem(obj: HubSpotApiObject, documentType: string): RawItem {
    const associations =
      documentType === 'hubspot.deal'
        ? {
            companies: (obj.associations?.companies?.results ?? []).map((r) => r.id),
          }
        : undefined;

    const payload: Record<string, unknown> = {
      id: obj.id,
      properties: obj.properties ?? {},
    };
    if (associations) payload.associations = associations;

    return {
      externalId: obj.id,
      documentType,
      payload,
      normalizedText: '',
      sourceCreatedAt: obj.createdAt ? new Date(obj.createdAt) : undefined,
      sourceUpdatedAt: obj.updatedAt ? new Date(obj.updatedAt) : undefined,
    };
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
