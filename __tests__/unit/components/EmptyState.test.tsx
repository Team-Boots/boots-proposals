/**
 * EmptyState Component Tests
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EmptyState from '@/components/EmptyState';

describe('EmptyState', () => {
  test('renders CTA text matching resource type', () => {
    render(<EmptyState resourceType="proposal" createRoute="/proposals/new" />);
    expect(screen.getByTestId('empty-message')).toHaveTextContent(
      "You don't have any proposals yet.",
    );
    expect(screen.getByTestId('empty-cta')).toHaveTextContent('Create your first proposal');
  });

  test('CTA button links to correct create route', () => {
    render(<EmptyState resourceType="proposal" createRoute="/proposals/new" />);
    const cta = screen.getByTestId('empty-cta');
    expect(cta).toHaveAttribute('href', '/proposals/new');
  });
});
