/**
 * Stripe Helper Utilities Tests
 *
 * Tests getStripePriceId() and createOrGetStripeCustomer() with mocked Stripe SDK.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// Hoist mocks so vi.mock factory can reference them
const { mockCustomersCreate, mockUpdate, mockEq } = vi.hoisted(() => {
  const mockEq = vi.fn().mockResolvedValue({ error: null });
  return {
    mockCustomersCreate: vi.fn(),
    mockUpdate: vi.fn().mockReturnValue({ eq: mockEq }),
    mockEq,
  };
});

// Mock Stripe SDK
vi.mock('stripe', () => {
  const StripeMock = function () {
    return { customers: { create: mockCustomersCreate } };
  };
  return { default: StripeMock };
});

// Mock Supabase admin
vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => ({ update: mockUpdate })),
  })),
}));

// Set env vars before importing module
process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
process.env.STRIPE_STARTER_PRICE_ID = 'price_starter_123';
process.env.STRIPE_PRO_PRICE_ID = 'price_pro_456';

import { getStripePriceId, createOrGetStripeCustomer } from '@/lib/stripe';

describe('getStripePriceId', () => {
  test('returns correct price ID for starter plan', () => {
    expect(getStripePriceId('starter')).toBe('price_starter_123');
  });

  test('returns correct price ID for professional plan', () => {
    expect(getStripePriceId('professional')).toBe('price_pro_456');
  });

  test('throws error for free plan (no checkout for free)', () => {
    expect(() => getStripePriceId('free')).toThrow('No Stripe price for plan: free');
  });

  test('throws error for unknown plan name', () => {
    expect(() => getStripePriceId('garbage')).toThrow('No Stripe price for plan: garbage');
  });
});

describe('createOrGetStripeCustomer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockEq.mockResolvedValue({ error: null });
  });

  test('returns existing customer ID without calling Stripe', async () => {
    const org = { id: 'org-1', name: 'Test Org', stripe_customer_id: 'cus_existing_123' };

    const result = await createOrGetStripeCustomer(org);

    expect(result).toBe('cus_existing_123');
    expect(mockCustomersCreate).not.toHaveBeenCalled();
  });

  test('creates new Stripe customer when stripe_customer_id is null', async () => {
    const org = { id: 'org-2', name: 'New Org', stripe_customer_id: null };
    mockCustomersCreate.mockResolvedValue({ id: 'cus_new_789' });

    const result = await createOrGetStripeCustomer(org);

    expect(result).toBe('cus_new_789');
    expect(mockCustomersCreate).toHaveBeenCalledWith({
      name: 'New Org',
      metadata: { org_id: 'org-2' },
    });
  });
});
