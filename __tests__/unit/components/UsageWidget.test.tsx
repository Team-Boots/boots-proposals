/**
 * UsageWidget Component Tests
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import UsageWidget from '@/components/UsageWidget';

describe('UsageWidget', () => {
  test('renders all resource types with correct values', () => {
    render(
      <UsageWidget
        items={[
          { label: 'AI Proposals', current: 2, max: 3 },
          { label: 'Proposals', current: 5, max: 10 },
          { label: 'Contracts', current: 3, max: 5 },
        ]}
      />,
    );
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    expect(screen.getByText('5 / 10')).toBeInTheDocument();
    expect(screen.getByText('3 / 5')).toBeInTheDocument();
  });

  test('bar is green when usage < 70%', () => {
    const { container } = render(
      <UsageWidget items={[{ label: 'Proposals', current: 5, max: 10 }]} />,
    );
    const bar = container.querySelector('[data-testid="bar-Proposals"]');
    expect(bar?.className).toContain('bg-emerald-500');
  });

  test('bar is gold when usage 70-90%', () => {
    const { container } = render(
      <UsageWidget items={[{ label: 'Proposals', current: 8, max: 10 }]} />,
    );
    const bar = container.querySelector('[data-testid="bar-Proposals"]');
    expect(bar?.className).toContain('bg-[var(--gold)]');
  });

  test('bar is red when usage > 90%', () => {
    const { container } = render(
      <UsageWidget items={[{ label: 'Proposals', current: 10, max: 10 }]} />,
    );
    const bar = container.querySelector('[data-testid="bar-Proposals"]');
    expect(bar?.className).toContain('bg-red-500');
  });

  test('shows "Unlimited" for professional/enterprise resources', () => {
    render(
      <UsageWidget
        items={[{ label: 'Proposals', current: 50, max: Infinity }]}
      />,
    );
    expect(screen.getByText('50 / Unlimited')).toBeInTheDocument();
  });
});
