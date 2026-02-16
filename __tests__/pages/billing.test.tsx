/**
 * Billing Page Tests
 *
 * Tests the billing page renders plan, invoices, and portal button correctly.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

// Mock next/navigation
const mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: vi.fn() })),
  usePathname: vi.fn(() => '/settings/billing'),
  useSearchParams: vi.fn(() => mockSearchParams),
}));

// Mock PortalHeader to avoid auth dependencies
vi.mock('@/components/PortalHeader', () => ({
  default: () => <div data-testid="portal-header">Header</div>,
}));

import BillingPage from '@/app/settings/billing/page';

function mockFetchResponse(data: Record<string, unknown>) {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: async () => data,
  });
}

describe('Billing Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders current plan name and status', async () => {
    global.fetch = mockFetchResponse({
      org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
      subscription: { status: 'active', current_period_end: '2026-03-01' },
      invoices: [],
      usage: {
        ai_proposals_this_month: 5, total_proposals: 20, total_contracts: 10,
        total_reports: 5, total_clients: 8, total_members: 2, total_templates: 5,
      },
      limits: {
        ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
        max_reports: 50, max_clients: 25, max_members: 3, max_templates: Infinity,
      },
    });

    render(<BillingPage />);

    await waitFor(() => {
      expect(screen.getByTestId('plan-name')).toHaveTextContent('Starter');
    });
    expect(screen.getByTestId('plan-status')).toHaveTextContent('active');
  });

  test('shows invoice history when invoices exist', async () => {
    global.fetch = mockFetchResponse({
      org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
      subscription: { status: 'active', current_period_end: null },
      invoices: [
        { id: 'inv-1', amount_cents: 2900, currency: 'usd', status: 'paid', invoice_url: 'https://stripe.com/inv-1', created_at: '2026-01-15T00:00:00Z' },
        { id: 'inv-2', amount_cents: 2900, currency: 'usd', status: 'paid', invoice_url: null, created_at: '2026-02-15T00:00:00Z' },
      ],
      usage: {
        ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
        total_reports: 0, total_clients: 0, total_members: 1, total_templates: 0,
      },
      limits: {
        ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
        max_reports: 50, max_clients: 25, max_members: 3, max_templates: Infinity,
      },
    });

    render(<BillingPage />);

    await waitFor(() => {
      const rows = screen.getAllByTestId('invoice-row');
      expect(rows).toHaveLength(2);
    });
    expect(screen.getAllByText('$29.00 USD')).toHaveLength(2);
  });

  test('shows "No invoices yet" when none exist', async () => {
    global.fetch = mockFetchResponse({
      org: { plan: 'free', stripe_subscription_id: null },
      subscription: null,
      invoices: [],
      usage: {
        ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
        total_reports: 0, total_clients: 0, total_members: 1, total_templates: 0,
      },
      limits: {
        ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5,
        max_reports: 5, max_clients: 5, max_members: 1, max_templates: 2,
      },
    });

    render(<BillingPage />);

    await waitFor(() => {
      expect(screen.getByTestId('no-invoices')).toHaveTextContent('No invoices yet');
    });
  });

  test('"Change Plan" button calls customer portal API', async () => {
    const portalFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
          subscription: { status: 'active', current_period_end: null },
          invoices: [],
          usage: {
            ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
            total_reports: 0, total_clients: 0, total_members: 1, total_templates: 0,
          },
          limits: {
            ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
            max_reports: 50, max_clients: 25, max_members: 3, max_templates: Infinity,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: 'https://billing.stripe.com/portal_session' }),
      });

    global.fetch = portalFetch;

    // Mock window.location.href assignment
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, href: '' },
      writable: true,
    });

    render(<BillingPage />);

    await waitFor(() => {
      expect(screen.getByTestId('change-plan-btn')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('change-plan-btn'));

    await waitFor(() => {
      expect(portalFetch).toHaveBeenCalledWith('/api/billing/portal', { method: 'POST' });
    });

    // Restore
    Object.defineProperty(window, 'location', { value: originalLocation, writable: true });
  });

  test('shows success banner when ?success=true is in URL', async () => {
    // Set the mock search params to include success=true
    mockSearchParams.set('success', 'true');

    global.fetch = mockFetchResponse({
      org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
      subscription: { status: 'active', current_period_end: null },
      invoices: [],
      usage: {
        ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
        total_reports: 0, total_clients: 0, total_members: 1, total_templates: 0,
      },
      limits: {
        ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
        max_reports: 50, max_clients: 25, max_members: 3, max_templates: Infinity,
      },
    });

    render(<BillingPage />);

    await waitFor(() => {
      expect(screen.getByTestId('success-banner')).toHaveTextContent(/plan upgraded/i);
    });

    // Clean up
    mockSearchParams.delete('success');
  });
});
