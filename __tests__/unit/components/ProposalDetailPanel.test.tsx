/**
 * ProposalDetailPanel component tests.
 *
 * Mirrors ClientDetailPanel patterns — covers loading, fetch happy path,
 * partial failure (views 500) still renders the proposal info, status pill
 * label routing, and the brain outcome card showing only for brain proposals.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ProposalDetailPanel from '@/components/proposals/ProposalDetailPanel';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

interface ProposalFixture {
  id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  project_name: string;
  client_name: string;
  subtitle: string;
  date: string;
  updated_at: string;
  deal_outcome: 'won' | 'lost' | 'pending' | null;
  generated_by_brain: boolean | null;
}

const baseProposal: ProposalFixture = {
  id: 'p1',
  slug: 'acme-rfp',
  status: 'published',
  project_name: 'Acme Sales Engine',
  client_name: 'Acme Co',
  subtitle: 'Lead routing and follow-up automation',
  date: 'April 2026',
  updated_at: '2026-04-25T00:00:00Z',
  deal_outcome: null,
  generated_by_brain: false,
};

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = mockFetch as unknown as typeof fetch;
});

function setFetch(proposal: ProposalFixture, viewsTotal: number, viewsOk = true) {
  mockFetch.mockImplementation((url: string) => {
    if (url === `/api/proposals/${proposal.id}`) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(proposal) });
    }
    if (url.startsWith(`/api/views?type=proposal&id=${proposal.id}`)) {
      if (!viewsOk) return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            total: viewsTotal,
            unique_viewers: 1,
            last_viewed: viewsTotal > 0 ? '2026-04-26T12:00:00Z' : null,
          }),
      });
    }
    return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
  });
}

describe('ProposalDetailPanel', () => {
  test('renders proposal info, viewed metric, and Awaiting approval status pill', async () => {
    setFetch(baseProposal, 4);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Acme Sales Engine')).toBeInTheDocument();
    });
    expect(screen.getByText('Acme Co')).toBeInTheDocument();
    expect(screen.getByText('Lead routing and follow-up automation')).toBeInTheDocument();
    expect(screen.getByText(/Awaiting approval/)).toBeInTheDocument();
    expect(screen.getByText(/Viewed 4×/)).toBeInTheDocument();
  });

  test('Sent — awaiting view label when published with zero views', async () => {
    setFetch(baseProposal, 0);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Sent — awaiting view/)).toBeInTheDocument();
    });
  });

  test('partial fetch failure (views 500) still renders proposal info with banner', async () => {
    setFetch(baseProposal, 0, false);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Acme Sales Engine')).toBeInTheDocument();
    });
    expect(screen.getByText(/Could not load view stats/)).toBeInTheDocument();
  });

  test('outcome card hidden for non-brain proposals', async () => {
    setFetch({ ...baseProposal, generated_by_brain: false }, 1);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Acme Sales Engine')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Deal outcome/)).not.toBeInTheDocument();
  });

  test('outcome card renders for brain-generated proposals', async () => {
    setFetch({ ...baseProposal, generated_by_brain: true }, 1);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Deal outcome/)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /✓ Won/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /✗ Lost/ })).toBeInTheDocument();
  });

  test('won outcome on a draft renders Signed ✓ pill', async () => {
    setFetch({ ...baseProposal, status: 'draft', deal_outcome: 'won' }, 0);
    render(<ProposalDetailPanel proposalId="p1" onProposalChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Signed/)).toBeInTheDocument();
    });
  });
});
