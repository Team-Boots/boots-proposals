import type { RawItem, ClientIntelligenceRollup } from './types';

interface QBCustomer {
  Id: string;
  DisplayName?: string;
  CompanyName?: string;
  PrimaryEmailAddr?: { Address?: string };
  Balance?: number;
  BillAddr?: {
    Line1?: string;
    City?: string;
    CountrySubDivisionCode?: string;
    PostalCode?: string;
  };
}

interface QBInvoice {
  Id: string;
  CustomerRef?: { value?: string; name?: string };
  TotalAmt?: number;
  Balance?: number;
  DueDate?: string;
  TxnDate?: string;
  DocNumber?: string;
}

export function normalizeCustomer(item: RawItem): string {
  const p = item.payload as unknown as QBCustomer;
  const parts = [
    p.CompanyName ?? p.DisplayName,
    p.PrimaryEmailAddr?.Address,
    p.Balance != null ? `balance: $${p.Balance}` : null,
    p.BillAddr ? `${p.BillAddr.City}, ${p.BillAddr.CountrySubDivisionCode}` : null,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function normalizeInvoice(item: RawItem): string {
  const p = item.payload as unknown as QBInvoice;
  const parts = [
    p.DocNumber,
    p.CustomerRef?.name,
    p.TotalAmt != null ? `$${p.TotalAmt}` : null,
    p.DueDate ? `due: ${p.DueDate}` : null,
    p.Balance != null ? `outstanding: $${p.Balance}` : null,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function buildQuickBooksRollups(items: RawItem[]): ClientIntelligenceRollup[] {
  const rollups: ClientIntelligenceRollup[] = [];
  const invoicesByCustomer = new Map<string, QBInvoice[]>();

  for (const item of items) {
    if (item.documentType === 'quickbooks.customer') {
      const customer = item.payload as unknown as QBCustomer;
      rollups.push({
        externalId: item.externalId,
        clientName: customer.CompanyName ?? customer.DisplayName ?? '',
        keyFacts: {
          ar_balance: customer.Balance,
          billing_address: customer.BillAddr
            ? `${customer.BillAddr.Line1}, ${customer.BillAddr.City}, ${customer.BillAddr.CountrySubDivisionCode} ${customer.BillAddr.PostalCode}`
            : undefined,
        },
        normalizedText: normalizeCustomer(item),
      });
    }
  }

  for (const item of items) {
    if (item.documentType !== 'quickbooks.invoice') continue;
    const inv = item.payload as unknown as QBInvoice;
    const custId = inv.CustomerRef?.value;
    if (!custId) continue;
    const existing = invoicesByCustomer.get(custId) ?? [];
    existing.push(inv);
    invoicesByCustomer.set(custId, existing);
  }

  for (const [custId, invoices] of invoicesByCustomer) {
    const rollup = rollups.find((r) => r.externalId === custId);
    if (!rollup) continue;

    const sorted = invoices.sort(
      (a, b) => new Date(b.TxnDate ?? 0).getTime() - new Date(a.TxnDate ?? 0).getTime(),
    );
    rollup.keyFacts.invoice_history = sorted.slice(0, 5).map((inv) => ({
      doc_number: inv.DocNumber,
      amount: inv.TotalAmt,
      date: inv.TxnDate,
      balance: inv.Balance,
    }));
    rollup.keyFacts.total_lifetime_value = invoices.reduce(
      (sum, inv) => sum + (inv.TotalAmt ?? 0),
      0,
    );
  }

  return rollups;
}

export const QUICKBOOKS_METHODS = ['customers', 'invoices'] as const;
