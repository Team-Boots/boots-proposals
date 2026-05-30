'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Sparkles, X } from 'lucide-react';

export function CreateWithBootsModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [websiteScanApproved, setWebsiteScanApproved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const trimmedName = name.trim();
  const trimmedWebsite = website.trim();
  const websiteFilled = trimmedWebsite.length > 0;
  const consentChecked = websiteFilled && websiteScanApproved;
  const canSubmit = trimmedName.length > 0 && !submitting;

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    try {
      const clientRes = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          website_url: websiteFilled ? trimmedWebsite : null,
        }),
      });
      const clientBody = (await clientRes.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
        limit?: string;
        upgrade_url?: string;
      };
      if (!clientRes.ok || !clientBody.id) {
        if (clientBody.error === 'limit_reached') {
          throw new Error('You have reached your client limit. Upgrade your plan to add more.');
        }
        throw new Error(clientBody.error || `Failed to create client (HTTP ${clientRes.status})`);
      }
      const clientId = clientBody.id;

      const sourcesRequested: string[] = ['meeting_notes', 'prospect_research'];
      if (consentChecked) sourcesRequested.push('website');

      const startRes = await fetch('/api/client-intel/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          sourcesRequested,
          websiteScanApproved: consentChecked,
        }),
      });
      const startBody = (await startRes.json().catch(() => ({}))) as {
        runId?: string;
        error?: string;
      };

      if (!startRes.ok || !startBody.runId) {
        alert(
          startBody.error
            ? `Client created, but research could not start: ${startBody.error}`
            : 'Client created, but research could not start. You can retry from the client page.',
        );
        router.push(`/clients?selected=${clientId}`);
        onClose();
        return;
      }

      router.push(`/clients?selected=${clientId}&run=${startBody.runId}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(13, 21, 33, 0.6)' }}
      onClick={() => {
        if (!submitting) onClose();
      }}
      data-testid="create-with-boots-modal"
    >
      <div
        className="w-full max-w-[480px] rounded-lg bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--gold-dark)]" />
            <h2 className="text-lg font-semibold text-gray-900">Create with Boots</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-[13px] text-gray-600">
            Boots will create the client and start a research run. You&apos;ll review and approve every
            finding before it&apos;s saved.
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Client name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
              placeholder="Acme Roofing"
              data-testid="boots-modal-name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Website <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
              placeholder="https://acme.example"
              data-testid="boots-modal-website"
            />
          </div>

          <label
            className={`flex items-start gap-2 p-3 rounded-md border ${
              websiteFilled
                ? 'border-gray-200 bg-gray-50'
                : 'border-gray-100 bg-gray-50/40 opacity-60 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              checked={consentChecked}
              disabled={!websiteFilled}
              onChange={(e) => setWebsiteScanApproved(e.target.checked)}
              className="mt-0.5"
              data-testid="boots-modal-consent"
            />
            <span className="text-[12px] text-gray-700 leading-snug">
              Allow Boots to fetch{' '}
              {websiteFilled ? (
                <span className="font-medium text-gray-900">{trimmedWebsite}</span>
              ) : (
                <span className="text-gray-400">the website above</span>
              )}{' '}
              to research the client. The URL will be visited once.
            </span>
          </label>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
            data-testid="boots-modal-submit"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
            Start research
          </button>
        </div>
      </div>
    </div>
  );
}
