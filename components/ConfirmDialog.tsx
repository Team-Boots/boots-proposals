'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  children?: React.ReactNode;
}

/**
 * Accessible confirmation dialog.
 * Uses role="dialog" + aria-modal + aria-labelledby so screen readers
 * correctly announce the title when the dialog opens.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
  children,
}: ConfirmDialogProps) {
  const titleId = 'confirm-dialog-title';
  const descId = 'confirm-dialog-desc';
  const dialogRef = useRef<HTMLDivElement>(null);

  // Trap focus inside the dialog and close on Escape
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const atFirst = document.activeElement === first;
        const atLast = document.activeElement === last;
        if (e.shiftKey && atFirst) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && atLast) {
          e.preventDefault();
          first?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    // Move focus into the dialog
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Dialog panel */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={description || children ? descId : undefined}
        className="relative bg-white rounded-xl shadow-2xl p-6 max-w-md w-full border border-gray-100"
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <h2
            id={titleId}
            className="text-gray-900 font-bold text-lg leading-snug"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="ml-4 text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        {(description || children) && (
          <div id={descId} className="text-sm text-gray-600 mb-6">
            {description && <p>{description}</p>}
            {children}
          </div>
        )}

        {/* Footer */}
        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 text-sm font-bold text-[var(--navy)] bg-[var(--gold)] rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            {loading ? 'Sending…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
