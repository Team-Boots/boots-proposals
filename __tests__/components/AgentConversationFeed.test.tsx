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
    expect(screen.getByText(/strategist/i)).toBeInTheDocument();
    expect(screen.getByText(/ROI-focused automation/i)).toBeInTheDocument();
  });

  test('renders writer entry with drafting message', () => {
    const entries: InternalLogEntry[] = [
      { agent: 'writer', output: {}, note: 'First draft complete' },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/writer/i)).toBeInTheDocument();
    expect(screen.getByText(/drafting/i)).toBeInTheDocument();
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
    expect(screen.getByText(/reviewer/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing pricing detail/i)).toBeInTheDocument();
  });

  test('renders context entry', () => {
    const entries: InternalLogEntry[] = [
      { agent: 'context', output: { client_intel: { psychographics: {} } } },
    ];
    render(<AgentConversationFeed entries={entries} />);
    expect(screen.getByText(/context/i)).toBeInTheDocument();
  });
});
