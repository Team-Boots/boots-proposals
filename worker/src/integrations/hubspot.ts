import type { RawItem, ClientIntelligenceRollup } from './types';

interface HubSpotContact {
  id: string;
  properties: {
    firstname?: string;
    lastname?: string;
    email?: string;
    company?: string;
    jobtitle?: string;
    lifecyclestage?: string;
    lastmodifieddate?: string;
  };
}

interface HubSpotCompany {
  id: string;
  properties: {
    name?: string;
    domain?: string;
    industry?: string;
    numberofemployees?: string;
    annualrevenue?: string;
    description?: string;
  };
}

interface HubSpotDeal {
  id: string;
  properties: {
    dealname?: string;
    amount?: string;
    dealstage?: string;
    closedate?: string;
    pipeline?: string;
  };
  associations?: {
    companies?: string[];
  };
}

export function normalizeContact(item: RawItem): string {
  const p =
    (item.payload as unknown as HubSpotContact).properties ??
    (item.payload as Record<string, unknown>);
  const parts = [
    p.firstname,
    p.lastname,
    p.email,
    p.company,
    p.jobtitle,
    p.lifecyclestage,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function normalizeCompany(item: RawItem): string {
  const p =
    (item.payload as unknown as HubSpotCompany).properties ??
    (item.payload as Record<string, unknown>);
  const parts = [
    p.name,
    p.domain,
    p.industry,
    p.description,
    p.numberofemployees ? `${p.numberofemployees} employees` : null,
    p.annualrevenue ? `$${p.annualrevenue} annual revenue` : null,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function normalizeDeal(item: RawItem): string {
  const p =
    (item.payload as unknown as HubSpotDeal).properties ??
    (item.payload as Record<string, unknown>);
  const parts = [
    p.dealname,
    p.dealstage,
    p.amount ? `$${p.amount}` : null,
    p.closedate ? `close: ${p.closedate}` : null,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function buildHubSpotRollups(items: RawItem[]): ClientIntelligenceRollup[] {
  const rollups: ClientIntelligenceRollup[] = [];
  const companyMap = new Map<string, HubSpotCompany>();

  for (const item of items) {
    if (item.documentType === 'hubspot.company') {
      companyMap.set(item.externalId, item.payload as unknown as HubSpotCompany);
    }
  }

  for (const item of items) {
    if (item.documentType !== 'hubspot.company') continue;
    const p = (item.payload as unknown as HubSpotCompany).properties;
    if (!p?.name) continue;

    rollups.push({
      externalId: item.externalId,
      clientName: p.name,
      industry: p.industry,
      summary: p.description,
      keyFacts: {
        employees: p.numberofemployees,
        revenue: p.annualrevenue,
        domain: p.domain,
      },
      normalizedText: normalizeCompany(item),
    });
  }

  for (const item of items) {
    if (item.documentType !== 'hubspot.contact') continue;
    const p = (item.payload as unknown as HubSpotContact).properties;
    if (!p?.company) continue;

    const existing = rollups.find((r) => r.clientName === p.company);
    if (existing) {
      existing.keyFacts.contact_role = p.jobtitle;
      existing.keyFacts.lifecycle = p.lifecyclestage;
    }
  }

  for (const item of items) {
    if (item.documentType !== 'hubspot.deal') continue;
    const deal = item.payload as unknown as HubSpotDeal;
    const companyIds = deal.associations?.companies ?? [];
    for (const companyId of companyIds) {
      const company = companyMap.get(companyId);
      if (!company?.properties?.name) continue;
      const existing = rollups.find((r) => r.clientName === company.properties.name);
      if (existing) {
        const openDeals = (existing.keyFacts.open_deals as unknown[]) ?? [];
        openDeals.push({
          deal_name: deal.properties?.dealname,
          deal_stage: deal.properties?.dealstage,
          deal_amount: deal.properties?.amount,
        });
        existing.keyFacts.open_deals = openDeals;
      }
    }
  }

  return rollups;
}

export const HUBSPOT_METHODS = ['contacts', 'companies', 'deals'] as const;
