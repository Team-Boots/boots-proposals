import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { McpClient, Provider, RawItem } from './types';

const FIXTURES_DIR = join(__dirname, '..', '..', '__fixtures__');

export class FixtureClient implements McpClient {
  readonly provider: Provider;

  constructor(provider: Provider) {
    this.provider = provider;
  }

  async *list(method: string): AsyncGenerator<RawItem> {
    const filename = method.split('.').pop() ?? method;
    const filepath = join(FIXTURES_DIR, this.provider, `${filename}.json`);
    const raw: unknown[] = JSON.parse(readFileSync(filepath, 'utf-8'));

    for (const item of raw) {
      const record = item as Record<string, unknown>;
      yield this.toRawItem(record, method);
    }
  }

  private toRawItem(record: Record<string, unknown>, method: string): RawItem {
    const id = String(record.id ?? record.Id ?? record.threadId ?? '');
    const documentType = this.inferDocumentType(method);
    return {
      externalId: id,
      documentType,
      payload: record,
      normalizedText: JSON.stringify(record),
      sourceCreatedAt: record.createdAt ? new Date(record.createdAt as string) : undefined,
      sourceUpdatedAt: record.updatedAt
        ? new Date(record.updatedAt as string)
        : record.lastModifiedDate
          ? new Date(record.lastModifiedDate as string)
          : undefined,
    };
  }

  private inferDocumentType(method: string): string {
    const map: Record<string, string> = {
      contacts: 'hubspot.contact',
      companies: 'hubspot.company',
      deals: 'hubspot.deal',
      customers: 'quickbooks.customer',
      invoices: 'quickbooks.invoice',
      files: 'google_drive.doc',
      threads: 'gmail.thread',
    };
    const key = method.split('.').pop() ?? '';
    return map[key] ?? `${this.provider}.unknown`;
  }
}
