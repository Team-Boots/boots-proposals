/**
 * Component Tests: BrainGenerateModal
 *
 * Tests the Brain Dump modal — client name input, requirements textarea,
 * submit validation, and callback behavior.
 */

import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BrainGenerateModal from '@/components/BrainGenerateModal';

const mockClients = [{ id: 'c-1', name: 'TechFlow' }];

describe('BrainGenerateModal', () => {
  test('renders brain dump textarea and client name input', () => {
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        clients={mockClients}
      />
    );
    expect(screen.getByPlaceholderText(/React, no Azure/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/client name/i)).toBeInTheDocument();
  });

  test('does not render when isOpen is false', () => {
    render(
      <BrainGenerateModal
        isOpen={false}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        clients={mockClients}
      />
    );
    expect(screen.queryByLabelText(/client name/i)).not.toBeInTheDocument();
  });

  test('calls onSubmit with client_name and requirements_context', async () => {
    const mockSubmit = vi.fn();
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={mockSubmit}
        clients={mockClients}
      />
    );

    fireEvent.change(screen.getByLabelText(/client name/i), {
      target: { value: 'TechFlow' },
    });
    fireEvent.change(screen.getByPlaceholderText(/React, no Azure/i), {
      target: { value: 'React app, done by May' },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate/i }));

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledWith({
        client_name: 'TechFlow',
        requirements_context: 'React app, done by May',
        project_name: expect.stringContaining('TechFlow'),
      });
    });
  });

  test('disables submit when client_name is empty', () => {
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        clients={mockClients}
      />
    );
    const button = screen.getByRole('button', { name: /generate/i });
    expect(button).toBeDisabled();
  });

  test('calls onClose when cancel is clicked', () => {
    const mockClose = vi.fn();
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={mockClose}
        onSubmit={vi.fn()}
        clients={mockClients}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(mockClose).toHaveBeenCalled();
  });
});
