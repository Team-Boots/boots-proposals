/**
 * Component Tests: AgentProgressDisplay
 *
 * Tests live agent progress display — status labels, step text,
 * human review warning banner.
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AgentProgressDisplay from '@/components/AgentProgressDisplay';

describe('AgentProgressDisplay', () => {
  test('shows current step text', () => {
    render(
      <AgentProgressDisplay
        agentRun={{
          status: 'strategizing',
          current_step: 'Strategy locked: lead with risk mitigation',
          needs_human_review: false,
        }}
      />
    );
    expect(screen.getByText(/risk mitigation/i)).toBeInTheDocument();
  });

  test('shows human review warning when flagged', () => {
    render(
      <AgentProgressDisplay
        agentRun={{
          status: 'done',
          current_step: 'Your proposal is ready.',
          needs_human_review: true,
        }}
      />
    );
    expect(screen.getByText(/review recommended/i)).toBeInTheDocument();
  });

  test('does NOT show human review warning when not flagged', () => {
    render(
      <AgentProgressDisplay
        agentRun={{
          status: 'done',
          current_step: 'Your proposal is ready.',
          needs_human_review: false,
        }}
      />
    );
    expect(screen.queryByText(/review recommended/i)).not.toBeInTheDocument();
  });

  test('shows done state when status is done', () => {
    render(
      <AgentProgressDisplay
        agentRun={{
          status: 'done',
          current_step: 'Your proposal is ready.',
          needs_human_review: false,
        }}
      />
    );
    expect(screen.getByText(/Your proposal is ready/i)).toBeInTheDocument();
  });

  test('shows status label for each status type', () => {
    const { rerender } = render(
      <AgentProgressDisplay
        agentRun={{ status: 'thinking', current_step: null, needs_human_review: false }}
      />
    );
    expect(screen.getByText(/researching/i)).toBeInTheDocument();

    rerender(
      <AgentProgressDisplay
        agentRun={{ status: 'writing', current_step: null, needs_human_review: false }}
      />
    );
    expect(screen.getByText(/drafting/i)).toBeInTheDocument();
  });
});
