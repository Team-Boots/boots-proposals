/**
 * ClientAddMenu — chooser dropdown that replaces the bare Add button on
 * /clients. Asserts: trigger toggles menu; manual link points to newClientHref;
 * "Create with Boots" entry is disabled until Spine-2 wires it.
 */

import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ClientAddMenu from '@/components/clients/ClientAddMenu';

describe('ClientAddMenu', () => {
  test('menu hidden by default; trigger reveals manual + with-boots options', () => {
    render(<ClientAddMenu newClientHref="/clients/new" />);
    expect(screen.queryByTestId('client-add-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    expect(screen.getByTestId('client-add-menu')).toBeInTheDocument();
    expect(screen.getByTestId('client-add-manual')).toHaveAttribute('href', '/clients/new');
    expect(screen.getByTestId('client-add-with-boots')).toBeDisabled();
    expect(screen.getByText(/Coming soon/i)).toBeInTheDocument();
  });

  test('forwards returnTo via newClientHref to the manual entry', () => {
    render(<ClientAddMenu newClientHref="/clients/new?returnTo=%2Fproposals" />);
    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    expect(screen.getByTestId('client-add-manual')).toHaveAttribute(
      'href',
      '/clients/new?returnTo=%2Fproposals',
    );
  });
});
