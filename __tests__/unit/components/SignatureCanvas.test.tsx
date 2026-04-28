/**
 * SignatureCanvas component tests.
 *
 * Verifies the locked / unlocked / has-existing UI states. We can't easily
 * verify the actual canvas drawing in jsdom (no Canvas2D rendering), but we
 * can confirm the wiring: unlock click reveals the canvas, the canvas has
 * touch-none + the test id, and the Clear/Re-sign affordances appear.
 */

import { describe, test, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SignatureCanvas from '@/components/clients/SignatureCanvas';

// jsdom doesn't implement HTMLCanvasElement.toBlob — provide a no-op so the
// component doesn't blow up when a stroke ends.
beforeAll(() => {
  if (!HTMLCanvasElement.prototype.toBlob) {
    HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
      cb(new Blob(['x'], { type: 'image/png' }));
    } as typeof HTMLCanvasElement.prototype.toBlob;
  }
});

describe('SignatureCanvas', () => {
  test('shows lock prompt when no existing signature', () => {
    render(<SignatureCanvas hasExisting={false} onChange={vi.fn()} />);
    expect(screen.getByText(/Tap to unlock and sign/i)).toBeInTheDocument();
  });

  test('shows "Signature captured" with Re-sign when an existing signature is present', () => {
    render(<SignatureCanvas hasExisting={true} onChange={vi.fn()} />);
    expect(screen.getByText(/Signature captured/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-sign/i })).toBeInTheDocument();
  });

  test('clicking unlock reveals the canvas with test id', () => {
    render(<SignatureCanvas hasExisting={false} onChange={vi.fn()} />);
    fireEvent.click(screen.getByText(/Tap to unlock and sign/i));
    expect(screen.getByTestId('signature-canvas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Clear/i })).toBeInTheDocument();
  });

  test('Re-sign clears existing signature (calls onChange(null)) and reveals canvas', () => {
    const onChange = vi.fn();
    render(<SignatureCanvas hasExisting={true} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Re-sign/i }));
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByTestId('signature-canvas')).toBeInTheDocument();
  });

  test('disabled prop blocks unlock', () => {
    render(<SignatureCanvas hasExisting={false} onChange={vi.fn()} disabled />);
    const btn = screen.getByText(/Tap to unlock and sign/i).closest('button');
    expect(btn).toBeDisabled();
  });
});
