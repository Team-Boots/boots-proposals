import { describe, it, expect } from 'vitest';
import {
  normalizeContact,
  normalizeCompany,
  normalizeDeal,
  buildHubSpotRollups,
} from '../../../src/integrations/hubspot';
import type { RawItem } from '../../../src/integrations/types';

describe('HubSpot field mapping', () => {
  it('normalizes a contact', () => {
    const item: RawItem = {
      externalId: 'hs-101',
      documentType: 'hubspot.contact',
      normalizedText: '',
      payload: {
        id: 'hs-101',
        properties: {
          firstname: 'Jane',
          lastname: 'Martinez',
          email: 'jane@acme.com',
          company: 'Acme Corp',
          jobtitle: 'VP of Operations',
          lifecyclestage: 'customer',
        },
      },
    };
    const text = normalizeContact(item);
    expect(text).toContain('Jane');
    expect(text).toContain('Acme Corp');
    expect(text).toContain('VP of Operations');
  });

  it('normalizes a company', () => {
    const item: RawItem = {
      externalId: 'hs-201',
      documentType: 'hubspot.company',
      normalizedText: '',
      payload: {
        id: 'hs-201',
        properties: {
          name: 'Acme Corp',
          domain: 'acmecorp.com',
          industry: 'Manufacturing',
          numberofemployees: '250',
          annualrevenue: '45000000',
          description: 'Industrial automation company.',
        },
      },
    };
    const text = normalizeCompany(item);
    expect(text).toContain('Acme Corp');
    expect(text).toContain('Manufacturing');
    expect(text).toContain('250 employees');
  });

  it('normalizes a deal', () => {
    const item: RawItem = {
      externalId: 'hs-301',
      documentType: 'hubspot.deal',
      normalizedText: '',
      payload: {
        id: 'hs-301',
        properties: {
          dealname: 'Automation Platform',
          amount: '125000',
          dealstage: 'contractsent',
        },
      },
    };
    const text = normalizeDeal(item);
    expect(text).toContain('Automation Platform');
    expect(text).toContain('$125000');
  });

  it('builds rollups: company gets deal + contact facts', () => {
    const items: RawItem[] = [
      {
        externalId: 'hs-company-201',
        documentType: 'hubspot.company',
        normalizedText: '',
        payload: {
          id: 'hs-company-201',
          properties: {
            name: 'Acme Corp',
            domain: 'acmecorp.com',
            industry: 'Manufacturing',
          },
        },
      },
      {
        externalId: 'hs-contact-101',
        documentType: 'hubspot.contact',
        normalizedText: '',
        payload: {
          id: 'hs-contact-101',
          properties: {
            company: 'Acme Corp',
            jobtitle: 'VP of Ops',
            lifecyclestage: 'customer',
          },
        },
      },
      {
        externalId: 'hs-deal-301',
        documentType: 'hubspot.deal',
        normalizedText: '',
        payload: {
          id: 'hs-deal-301',
          properties: {
            dealname: 'Automation Platform',
            amount: '125000',
            dealstage: 'contractsent',
          },
          associations: { companies: ['hs-company-201'] },
        },
      },
    ];

    const rollups = buildHubSpotRollups(items);
    expect(rollups).toHaveLength(1);
    expect(rollups[0].clientName).toBe('Acme Corp');
    expect(rollups[0].keyFacts.contact_role).toBe('VP of Ops');
    expect((rollups[0].keyFacts.open_deals as unknown[]).length).toBe(1);
  });

  it('returns empty rollups when no companies', () => {
    const items: RawItem[] = [
      {
        externalId: 'hs-contact-101',
        documentType: 'hubspot.contact',
        normalizedText: '',
        payload: { id: 'hs-101', properties: { company: 'Unknown' } },
      },
    ];
    const rollups = buildHubSpotRollups(items);
    expect(rollups).toHaveLength(0);
  });
});
