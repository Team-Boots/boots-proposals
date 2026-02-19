'use client';

import { useState } from 'react';
import { X, Brain, Loader2 } from 'lucide-react';

interface Client {
  id: string;
  name: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { client_name: string; requirements_context: string; project_name: string }) => void;
  clients: Client[];
  loading?: boolean;
}

export default function BrainGenerateModal({ isOpen, onClose, onSubmit, clients, loading }: Props) {
  const [clientName, setClientName] = useState('');
  const [requirements, setRequirements] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!clientName.trim()) return;
    onSubmit({
      client_name: clientName.trim(),
      requirements_context: requirements.trim(),
      project_name: `${clientName.trim()} Proposal`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--navy)] flex items-center justify-center">
              <Brain size={18} className="text-[var(--gold)]" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900 text-sm">Generate with Brain</h2>
              <p className="text-xs text-gray-500">AI agents will research, strategize, and write</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label htmlFor="brain-client-name" className="block text-sm font-medium text-gray-700 mb-1">
              Client Name <span className="text-red-500">*</span>
            </label>
            <input
              id="brain-client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., TechFlow"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-[var(--gold)]/30 focus:border-[var(--gold)] outline-none"
              list="brain-client-suggestions"
            />
            <datalist id="brain-client-suggestions">
              {clients.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="brain-dump" className="block text-sm font-medium text-gray-700 mb-1">
              Tell Boots what you know about this deal
              <span className="text-gray-400 font-normal ml-1">(optional — but more context = better proposal)</span>
            </label>
            <textarea
              id="brain-dump"
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              rows={5}
              placeholder="e.g., They need React, no Azure, done by May. Budget ~$40k. Sarah makes the final call."
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-[var(--gold)]/30 focus:border-[var(--gold)] outline-none resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            aria-label="Cancel"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!clientName.trim() || loading}
            className="flex items-center gap-2 px-5 py-2 bg-[var(--navy)] text-white rounded-xl text-sm font-medium hover:bg-[var(--navy)]/90 disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Generate with Brain"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Brain size={16} />}
            {loading ? 'Dispatching agents…' : 'Generate with Brain'}
          </button>
        </div>
      </div>
    </div>
  );
}
