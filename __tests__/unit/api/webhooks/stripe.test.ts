/**
 * Stripe Webhook Handler Tests
 *
 * Tests POST /api/webhooks/stripe with mocked Stripe constructEvent and Supabase admin.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Hoist mocks
const {
  mockConstructEvent,
  mockInsert,
  mockSelectSingle,
  tableOps,
} = vi.hoisted(() => {
  const mockConstructEvent = vi.fn();
  const mockInsert = vi.fn().mockResolvedValue({ error: null });
  const mockUpdate = vi.fn();
  const mockSelectSingle = vi.fn();

  // Track operations per table
  const tableOps: Record<
    string,
    { inserts: unknown[]; updates: unknown[]; upserts: { data: unknown; options: unknown }[] }
  > = {};

  return { mockConstructEvent, mockInsert, mockUpdate, mockSelectSingle, tableOps };
});

// Mock Stripe
vi.mock('@/lib/stripe', () => ({
  stripe: () => ({
    webhooks: { constructEvent: mockConstructEvent },
  }),
}));

// Mock Supabase admin with table tracking
vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (!tableOps[table]) tableOps[table] = { inserts: [], updates: [], upserts: [] };
      return {
        insert: vi.fn((data: unknown) => {
          tableOps[table].inserts.push(data);
          return mockInsert;
        }),
        upsert: vi.fn((data: unknown, options: unknown) => {
          tableOps[table].upserts.push({ data, options });
          return mockInsert;
        }),
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockImplementation(() => mockSelectSingle(table)),
          }),
        }),
        update: vi.fn((data: unknown) => {
          tableOps[table].updates.push(data);
          return {
            eq: vi.fn().mockResolvedValue({ error: null }),
          };
        }),
      };
    }),
  })),
}));

process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake';

import { POST } from '@/app/api/webhooks/stripe/route';

function makeRequest(body = 'raw-body', sig = 'valid-sig') {
  return new NextRequest('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    body,
    headers: {
      'Content-Type': 'application/json',
      'stripe-signature': sig,
    },
  });
}

function makeEvent(type: string, data: Record<string, unknown>, id = 'evt_test_123') {
  return { id, type, data: { object: data } };
}

describe('POST /api/webhooks/stripe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset table ops
    Object.keys(tableOps).forEach((k) => delete tableOps[k]);
    // By default: no duplicate event
    mockSelectSingle.mockImplementation((table: string) => {
      if (table === 'stripe_webhook_events') return { data: null, error: { code: 'PGRST116' } };
      if (table === 'organizations') return { data: { id: 'org-1' }, error: null };
      return { data: null, error: null };
    });
    mockInsert.mockResolvedValue({ error: null });
  });

  test('checkout.session.completed updates org.plan to correct tier', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('checkout.session.completed', {
        metadata: { org_id: 'org-1', plan: 'starter' },
        customer: 'cus_123',
        subscription: 'sub_456',
      }),
    );

    const res = await POST(makeRequest());
    expect(res.status).toBe(200);
    expect(tableOps.organizations?.updates).toContainEqual(
      expect.objectContaining({ plan: 'starter', stripe_subscription_id: 'sub_456' }),
    );
  });

  test('checkout.session.completed upserts subscription record on org_id', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('checkout.session.completed', {
        metadata: { org_id: 'org-1', plan: 'starter' },
        customer: 'cus_123',
        subscription: 'sub_456',
      }),
    );

    await POST(makeRequest());

    // Must use upsert (not insert) so resubscribe overwrites the cancelled row.
    expect(tableOps.subscriptions?.inserts ?? []).toHaveLength(0);
    expect(tableOps.subscriptions?.upserts).toContainEqual(
      expect.objectContaining({
        data: expect.objectContaining({
          org_id: 'org-1',
          stripe_subscription_id: 'sub_456',
          plan: 'starter',
          status: 'active',
        }),
        options: expect.objectContaining({ onConflict: 'org_id' }),
      }),
    );
  });

  test('resubscribe after cancellation upserts on org_id (no duplicate row)', async () => {
    // Simulates: org previously had sub_old which was cancelled; now they
    // resubscribe and Stripe sends a new checkout.session.completed with sub_new.
    // Pre-0A.3 fix this caused a duplicate subscriptions row per org.
    mockConstructEvent.mockReturnValue(
      makeEvent(
        'checkout.session.completed',
        {
          metadata: { org_id: 'org-1', plan: 'pro' },
          customer: 'cus_123',
          subscription: 'sub_new',
        },
        'evt_resubscribe_1',
      ),
    );

    await POST(makeRequest());

    // Exactly one upsert, zero plain inserts on subscriptions.
    expect(tableOps.subscriptions?.inserts ?? []).toHaveLength(0);
    expect(tableOps.subscriptions?.upserts ?? []).toHaveLength(1);
    expect(tableOps.subscriptions!.upserts[0]).toEqual({
      data: expect.objectContaining({
        org_id: 'org-1',
        stripe_subscription_id: 'sub_new',
        plan: 'pro',
        status: 'active',
      }),
      options: expect.objectContaining({ onConflict: 'org_id' }),
    });
  });

  test('invoice.paid creates invoice record with correct amount', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('invoice.paid', {
        id: 'inv_789',
        customer: 'cus_123',
        amount_paid: 2900,
        currency: 'usd',
        hosted_invoice_url: 'https://invoice.stripe.com/inv_789',
        period_start: 1704067200, // 2024-01-01
        period_end: 1706745600,   // 2024-02-01
        parent: { subscription_details: { subscription: 'sub_456' } },
      }),
    );

    await POST(makeRequest());
    expect(tableOps.invoices?.inserts).toContainEqual(
      expect.objectContaining({
        org_id: 'org-1',
        stripe_invoice_id: 'inv_789',
        amount_cents: 2900,
        currency: 'usd',
        status: 'paid',
      }),
    );
  });

  test('invoice.payment_failed marks subscription as past_due', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('invoice.payment_failed', {
        parent: { subscription_details: { subscription: 'sub_456' } },
      }),
    );

    await POST(makeRequest());
    expect(tableOps.subscriptions?.updates).toContainEqual(
      expect.objectContaining({ status: 'past_due' }),
    );
  });

  test('customer.subscription.deleted sets org.plan to free', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('customer.subscription.deleted', {
        id: 'sub_456',
        customer: 'cus_123',
      }),
    );

    await POST(makeRequest());
    expect(tableOps.organizations?.updates).toContainEqual(
      expect.objectContaining({ plan: 'free', stripe_subscription_id: null }),
    );
    expect(tableOps.subscriptions?.updates).toContainEqual(
      expect.objectContaining({ status: 'cancelled' }),
    );
  });

  test('invalid Stripe signature returns 400', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('Invalid signature');
    });

    const res = await POST(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe('Invalid signature');
  });

  test('duplicate event ID is skipped (idempotent)', async () => {
    // Event already exists in DB
    mockSelectSingle.mockImplementation((table: string) => {
      if (table === 'stripe_webhook_events') return { data: { id: 'existing-row' }, error: null };
      return { data: null, error: null };
    });
    mockConstructEvent.mockReturnValue(
      makeEvent('checkout.session.completed', {
        metadata: { org_id: 'org-1', plan: 'starter' },
        customer: 'cus_123',
        subscription: 'sub_456',
      }),
    );

    const res = await POST(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.skipped).toBe(true);
    // Should not have updated organizations or created subscription
    expect(tableOps.organizations?.updates ?? []).toHaveLength(0);
    expect(tableOps.subscriptions?.inserts ?? []).toHaveLength(0);
  });

  test('unknown event type returns 200 (acknowledge but ignore)', async () => {
    mockConstructEvent.mockReturnValue(
      makeEvent('some.unknown.event', { foo: 'bar' }, 'evt_unknown_1'),
    );

    const res = await POST(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
  });

  test('falls back to STRIPE_WEBHOOK_SECRET_TEST when live secret fails signature', async () => {
    process.env.STRIPE_WEBHOOK_SECRET_TEST = 'whsec_test_fallback';
    try {
      // First call (live secret) throws, second call (test secret) succeeds
      mockConstructEvent
        .mockImplementationOnce(() => {
          throw new Error('Invalid signature for live secret');
        })
        .mockReturnValueOnce(
          makeEvent('checkout.session.completed', {
            metadata: { org_id: 'org-1', plan: 'starter' },
            customer: 'cus_123',
            subscription: 'sub_456',
          }),
        );

      const res = await POST(makeRequest());
      expect(res.status).toBe(200);
      expect(mockConstructEvent).toHaveBeenCalledTimes(2);
      expect(tableOps.organizations?.updates).toContainEqual(
        expect.objectContaining({ plan: 'starter', stripe_subscription_id: 'sub_456' }),
      );
    } finally {
      delete process.env.STRIPE_WEBHOOK_SECRET_TEST;
    }
  });

  test('returns 500 when no webhook secrets are configured', async () => {
    const originalLive = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    try {
      const res = await POST(makeRequest());
      const json = await res.json();
      expect(res.status).toBe(500);
      expect(json.error).toBe('No webhook secret configured');
      expect(mockConstructEvent).not.toHaveBeenCalled();
    } finally {
      process.env.STRIPE_WEBHOOK_SECRET = originalLive;
    }
  });
});
