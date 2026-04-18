import { describe, it, expect } from 'vitest';
import {
  normalizeCustomer,
  normalizeInvoice,
  buildQuickBooksRollups,
} from '../../../src/integrations/quickbooks';
import type { RawItem } from '../../../src/integrations/types';

describe('QuickBooks field mapping', () => {
  it('normalizes a customer', () => {
    const item: RawItem = {
      externalId: 'qb-401',
      documentType: 'quickbooks.customer',
      normalizedText: '',
      payload: {
        Id: 'qb-401',
        CompanyName: 'Acme Corp',
        Balance: 15250,
        BillAddr: { City: 'Atlanta', CountrySubDivisionCode: 'GA' },
      },
    };
    const text = normalizeCustomer(item);
    expect(text).toContain('Acme Corp');
    expect(text).toContain('15250');
    expect(text).toContain('Atlanta');
  });

  it('normalizes an invoice', () => {
    const item: RawItem = {
      externalId: 'qb-501',
      documentType: 'quickbooks.invoice',
      normalizedText: '',
      payload: {
        Id: 'qb-501',
        CustomerRef: { value: 'qb-401', name: 'Acme' },
        TotalAmt: 8500,
        DueDate: '2026-05-01',
        DocNumber: 'INV-042',
        Balance: 8500,
      },
    };
    const text = normalizeInvoice(item);
    expect(text).toContain('INV-042');
    expect(text).toContain('$8500');
  });

  it('builds rollups: customer gets invoice history + lifetime value', () => {
    const items: RawItem[] = [
      {
        externalId: 'qb-401',
        documentType: 'quickbooks.customer',
        normalizedText: '',
        payload: {
          Id: 'qb-401',
          CompanyName: 'Acme Corp',
          DisplayName: 'Acme Corp',
          Balance: 0,
          BillAddr: {},
        },
      },
      {
        externalId: 'qb-501',
        documentType: 'quickbooks.invoice',
        normalizedText: '',
        payload: {
          Id: 'qb-501',
          CustomerRef: { value: 'qb-401', name: 'Acme' },
          TotalAmt: 8500,
          TxnDate: '2026-04-01',
          DocNumber: 'INV-042',
        },
      },
      {
        externalId: 'qb-502',
        documentType: 'quickbooks.invoice',
        normalizedText: '',
        payload: {
          Id: 'qb-502',
          CustomerRef: { value: 'qb-401', name: 'Acme' },
          TotalAmt: 6750,
          TxnDate: '2026-02-15',
          DocNumber: 'INV-018',
        },
      },
    ];

    const rollups = buildQuickBooksRollups(items);
    expect(rollups).toHaveLength(1);
    expect(rollups[0].clientName).toBe('Acme Corp');
    expect(rollups[0].keyFacts.total_lifetime_value).toBe(15250);
    expect((rollups[0].keyFacts.invoice_history as unknown[]).length).toBe(2);
  });

  it('uses DisplayName when CompanyName is absent', () => {
    const items: RawItem[] = [
      {
        externalId: 'qb-403',
        documentType: 'quickbooks.customer',
        normalizedText: '',
        payload: { Id: 'qb-403', DisplayName: 'John Doe' },
      },
    ];
    const rollups = buildQuickBooksRollups(items);
    expect(rollups[0].clientName).toBe('John Doe');
  });
});
