/**
 * UpgradePrompt Component Tests
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import UpgradePrompt from '@/components/UpgradePrompt';

describe('UpgradePrompt', () => {
  test('renders with correct current/max values', () => {
    render(
      <UpgradePrompt
        resourceType="ai_proposals"
        current={3}
        max={3}
        currentPlan="free"
      />,
    );
    expect(screen.getByText(/3\/3 AI proposals/)).toBeInTheDocument();
  });

  test('shows correct next tier name for free plan', () => {
    render(
      <UpgradePrompt
        resourceType="ai_proposals"
        current={3}
        max={3}
        currentPlan="free"
      />,
    );
    expect(screen.getByText(/Starter \(\$29\/mo\)/)).toBeInTheDocument();
  });

  test('CTA links to /pricing', () => {
    render(
      <UpgradePrompt
        resourceType="proposals"
        current={10}
        max={10}
        currentPlan="free"
      />,
    );
    const link = screen.getByText('View Plans').closest('a');
    expect(link).toHaveAttribute('href', '/pricing');
  });

  test('does not render when allowed is true', () => {
    const { container } = render(
      <UpgradePrompt
        resourceType="proposals"
        current={5}
        max={10}
        currentPlan="free"
        allowed={true}
      />,
    );
    expect(container.innerHTML).toBe('');
  });
});
