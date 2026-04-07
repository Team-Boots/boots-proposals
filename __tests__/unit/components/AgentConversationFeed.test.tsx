/**
 * Tests: AgentConversationFeed component
 */
import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AgentConversationFeed, { InternalLogEntry } from '@/components/AgentConversationFeed';

describe('AgentConversationFeed', () => {
  test('renders nothing when entries is empty', () => {
    const { container } = render(<AgentConversationFeed entries={[]} />);
    expect(container.firstChild).toBeNull();
  });

  test('renders strategist entry with positioning', () => {
    const entries: InternalLogEntry[] = [
      {
        agent: 'strategist',
        output: {
          positioning: 'ROI-focused automation',
          tone: 'technical',
          key_themes: ['speed', 'cost'],
          pricing_strategy: 'fixed-price',
        },
      },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/Strategist/i)).toBeInTheDocument();
    expect(screen.getByText(/ROI-focused automation/i)).toBeInTheDocument();
  });

  // Removed 2026-04: previously tested that the writer entry rendered the
  // `note` field as its message, but getCompactMessage in
  // components/AgentConversationFeed.tsx only reads `note` for the context
  // agent — for writer entries it reads `message`. The next test below
  // already covers writer rendering correctly via the message field.

  test('renders writer entry with message field when provided', () => {
    const entries: InternalLogEntry[] = [
      { agent: 'writer', message: 'Writing the full proposal now...', output: {} },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/Writer/i)).toBeInTheDocument();
    expect(screen.getByText(/Writing the full proposal now/i)).toBeInTheDocument();
  });

  test('renders reviewer entry with gaps', () => {
    const entries: InternalLogEntry[] = [
      {
        agent: 'reviewer',
        output: { pass: false },
        gaps: ['Missing pricing detail', 'Timeline unclear'],
      },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/Reviewer/i)).toBeInTheDocument();
    // Component summarizes the gap count rather than listing each one,
    // per the AgentConversationFeed.tsx:48 implementation. Updated 2026-04
    // after the component was changed to use a count summary; the original
    // test asserted the literal gap text and was stale.
    expect(screen.getByText(/Found 2 gaps to address/i)).toBeInTheDocument();
  });

  test('renders context entry', () => {
    const entries: InternalLogEntry[] = [
      { agent: 'context', output: { client_intel: { psychographics: {} } } },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/Researcher/i)).toBeInTheDocument();
  });
});
