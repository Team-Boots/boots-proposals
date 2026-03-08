/**
 * Onboarding Component Tests
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Onboarding from '@/components/Onboarding';

describe('Onboarding', () => {
  const mockOnComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  });

  test('renders welcome screen on first step', () => {
    render(<Onboarding onComplete={mockOnComplete} />);
    expect(screen.getByText("Let's set up your workspace")).toBeInTheDocument();
    expect(screen.getByText('Get Started')).toBeInTheDocument();
  });

  test('"Skip" button advances to next step', () => {
    render(<Onboarding onComplete={mockOnComplete} />);

    // Step 0 -> Skip -> Step 1
    fireEvent.click(screen.getByTestId('skip-btn'));
    expect(screen.getByText('Company Info')).toBeInTheDocument();
  });

  test('submitting company info calls API to update org', async () => {
    render(<Onboarding orgName="Test Co" onComplete={mockOnComplete} />);

    // Go to step 1
    fireEvent.click(screen.getByText('Get Started'));
    expect(screen.getByTestId('company-name-input')).toHaveValue('Test Co');

    // Submit
    fireEvent.click(screen.getByTestId('save-company-btn'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/org', expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ name: 'Test Co' }),
      }));
    });
  });

  test('final step calls onComplete', async () => {
    render(<Onboarding onComplete={mockOnComplete} />);

    // Skip to step 1
    fireEvent.click(screen.getByTestId('skip-btn'));
    // Skip to step 2
    fireEvent.click(screen.getByTestId('skip-btn'));
    // Click "Create your first proposal"
    fireEvent.click(screen.getByTestId('create-proposal-btn'));

    await waitFor(() => {
      expect(mockOnComplete).toHaveBeenCalled();
    });
  });
});
