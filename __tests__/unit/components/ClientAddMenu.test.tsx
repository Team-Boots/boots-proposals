/**
 * ClientAddMenu — chooser dropdown that replaces the bare Add button on
 * /clients. Asserts: trigger toggles menu; manual link points to newClientHref;
 * "Create with Boots" entry opens the research modal.
 */

import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ClientAddMenu from '@/components/clients/ClientAddMenu';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('ClientAddMenu', () => {
  test('menu hidden by default; trigger reveals manual + with-boots options', () => {
    render(<ClientAddMenu newClientHref="/clients/new" />);
    expect(screen.queryByTestId('client-add-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    expect(screen.getByTestId('client-add-menu')).toBeInTheDocument();
    expect(screen.getByTestId('client-add-manual')).toHaveAttribute('href', '/clients/new');
    expect(screen.getByTestId('client-add-with-boots')).not.toBeDisabled();
  });

  test('clicking "Create with Boots" opens the research modal', () => {
    render(<ClientAddMenu newClientHref="/clients/new" />);
    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    fireEvent.click(screen.getByTestId('client-add-with-boots'));
    expect(screen.getByTestId('create-with-boots-modal')).toBeInTheDocument();
    expect(screen.getByTestId('boots-modal-name')).toBeInTheDocument();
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
