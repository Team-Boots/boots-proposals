import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ProposalReadinessRail from '@/components/ProposalReadinessRail';
import type { BrainReadiness } from '@/lib/brain-readiness';

const fullReadiness: BrainReadiness = {
  pct: 100,
  breakdown: {
    service: true,
    pricing: true,
    voice: true,
    case_study: true,
    proposal_pattern: true,
    company_profile: true,
  },
};

const partialReadiness: BrainReadiness = {
  pct: 50,
  breakdown: {
    service: true,
    pricing: true,
    voice: true,
    case_study: false,
    proposal_pattern: false,
    company_profile: false,
  },
};

describe('<ProposalReadinessRail />', () => {
  afterEach(() => cleanup());

  test('renders 0% when readiness is null', () => {
    render(<ProposalReadinessRail readiness={null} recentProposals={[]} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  test('renders the readiness pct + bar width', () => {
    render(<ProposalReadinessRail readiness={partialReadiness} recentProposals={[]} />);
    expect(screen.getByText('50%')).toBeInTheDocument();
    const bar = screen.getByTestId('proposal-readiness-rail-bar') as HTMLDivElement;
    expect(bar.style.width).toBe('50%');
  });

  test('train link reads "Train brain" when not fully trained', () => {
    render(<ProposalReadinessRail readiness={partialReadiness} recentProposals={[]} />);
    expect(screen.getByTestId('proposal-readiness-rail-train-link')).toHaveTextContent(/train brain/i);
  });

  test('train link reads "Review brain" when fully trained', () => {
    render(<ProposalReadinessRail readiness={fullReadiness} recentProposals={[]} />);
    expect(screen.getByTestId('proposal-readiness-rail-train-link')).toHaveTextContent(/review brain/i);
  });

  test('renders empty-state copy when no recent proposals', () => {
    render(<ProposalReadinessRail readiness={partialReadiness} recentProposals={[]} />);
    expect(screen.getByText(/No proposals yet/i)).toBeInTheDocument();
  });

  test('renders one row per recent proposal with view counts', () => {
    render(
      <ProposalReadinessRail
        readiness={partialReadiness}
        recentProposals={[
          {
            id: 'p1',
            slug: 'acme',
            project_name: 'Acme Onboarding',
            client_name: 'Acme Inc',
            status: 'draft',
            updated_at: new Date().toISOString(),
            view_count: 7,
          },
          {
            id: 'p2',
            slug: null,
            project_name: 'Beta Pilot',
            client_name: 'Beta LLC',
            status: 'published',
            updated_at: new Date().toISOString(),
            view_count: 0,
          },
        ]}
      />,
    );
    expect(screen.getAllByTestId('proposal-readiness-rail-recent-item')).toHaveLength(2);
    expect(screen.getByText('Acme Onboarding')).toBeInTheDocument();
    expect(screen.getByText('Beta Pilot')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  test('proposal link uses public /p/[slug] when slug exists, else /proposals/[id]', () => {
    render(
      <ProposalReadinessRail
        readiness={partialReadiness}
        recentProposals={[
          {
            id: 'p1',
            slug: 'acme',
            project_name: 'Acme',
            client_name: 'Acme Inc',
            status: 'published',
            updated_at: null,
            view_count: 0,
          },
          {
            id: 'p2',
            slug: null,
            project_name: 'NoSlug',
            client_name: 'X',
            status: 'draft',
            updated_at: null,
            view_count: 0,
          },
        ]}
      />,
    );
    const links = screen.getAllByRole('link');
    const hrefs = links.map((l) => l.getAttribute('href'));
    expect(hrefs).toContain('/p/acme');
    expect(hrefs).toContain('/proposals/p2');
  });

  test('"View all proposals" link routes to /proposals', () => {
    render(<ProposalReadinessRail readiness={partialReadiness} recentProposals={[]} />);
    const link = screen.getByTestId('proposal-readiness-rail-all-link');
    expect(link).toHaveAttribute('href', '/proposals');
  });
});
