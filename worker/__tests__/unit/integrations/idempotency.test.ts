import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { buildHubSpotRollups } from '../../../src/integrations/hubspot';
import { buildQuickBooksRollups } from '../../../src/integrations/quickbooks';
import type { RawItem } from '../../../src/integrations/types';

describe('idempotency', () => {
  it('processing same HubSpot items twice produces identical rollups', () => {
    const items: RawItem[] = [
      {
        externalId: 'hs-company-201',
        documentType: 'hubspot.company',
        normalizedText: '',
        payload: {
          id: 'hs-company-201',
          properties: { name: 'Acme Corp', industry: 'Manufacturing' },
        },
      },
    ];

    const first = buildHubSpotRollups(items);
    const second = buildHubSpotRollups(items);

    expect(first).toEqual(second);
    expect(first).toHaveLength(1);
  });

  it('processing same QuickBooks items twice produces identical rollups', () => {
    const items: RawItem[] = [
      {
        externalId: 'qb-401',
        documentType: 'quickbooks.customer',
        normalizedText: '',
        payload: { Id: 'qb-401', CompanyName: 'Acme Corp', Balance: 0 },
      },
    ];

    const first = buildQuickBooksRollups(items);
    const second = buildQuickBooksRollups(items);

    expect(first).toEqual(second);
  });

  it('sha256 is deterministic for same text', () => {
    const text = 'Acme Corp | Manufacturing';
    const sha1 = createHash('sha256').update(text, 'utf-8').digest();
    const sha2 = createHash('sha256').update(text, 'utf-8').digest();
    expect(Buffer.compare(sha1, sha2)).toBe(0);
  });

  it('sha256 differs for different text', () => {
    const sha1 = createHash('sha256')
      .update('Acme Corp | v1', 'utf-8')
      .digest();
    const sha2 = createHash('sha256')
      .update('Acme Corp | v2', 'utf-8')
      .digest();
    expect(Buffer.compare(sha1, sha2)).not.toBe(0);
  });
});
