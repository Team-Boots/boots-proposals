'use client';

import { useEffect, useState } from 'react';
import { Brain, Trash2, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const CONTENT_TYPES = [
  'service',
  'pricing',
  'voice',
  'case_study',
  'proposal_pattern',
] as const;

type ContentType = (typeof CONTENT_TYPES)[number];

const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  service: 'Services',
  pricing: 'Pricing',
  voice: 'Voice & Tone',
  case_study: 'Case Studies',
  proposal_pattern: 'Proposal Patterns',
};

const CONTENT_TYPE_HELPERS: Record<ContentType, string> = {
  service:
    'What services do you offer? e.g. "We build custom AI automations for small businesses, specializing in scheduling and lead capture."',
  pricing:
    'Your typical rates. e.g. "AI setup packages start at $5,000. Ongoing support retainers are $500\u2013$1,500/month."',
  voice:
    'Your writing style. e.g. "Professional but conversational. Never use corporate buzzwords. Write like a trusted advisor, not a salesperson."',
  case_study:
    'A real result you achieved. e.g. "We helped a local med spa reduce no-shows by 40% using an AI scheduling system."',
  proposal_pattern:
    'What makes your proposals win. e.g. "Always open with the client\'s problem stated back to them. Always include a risk mitigation section."',
};

interface BrainEntry {
  id: string;
  org_id: string;
  content_type: ContentType;
  content_text: string;
  created_at: string;
}

export default function BrainSettingsPage() {
  const [entries, setEntries] = useState<BrainEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [contentType, setContentType] = useState<ContentType>('service');
  const [contentText, setContentText] = useState('');

  useEffect(() => {
    fetchEntries();
  }, []);

  async function fetchEntries() {
    try {
      const res = await fetch('/api/settings/brain');
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (contentText.trim().length < 10) {
      toast.error('Entry must be at least 10 characters');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/settings/brain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content_type: contentType, content_text: contentText }),
      });

      if (res.ok) {
        const data = await res.json();
        setEntries((prev) => [...prev, data.entry]);
        setContentText('');
        toast.success('Entry added');
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to add entry');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/settings/brain/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      toast.success('Entry removed');
    } else {
      toast.error('Failed to remove entry');
    }
  }

  // Group entries by content_type
  const grouped = CONTENT_TYPES.reduce(
    (acc, type) => {
      const items = entries.filter((e) => e.content_type === type);
      if (items.length > 0) acc[type] = items;
      return acc;
    },
    {} as Record<ContentType, BrainEntry[]>
  );

  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Brain size={24} className="text-[var(--gold)]" />
        <h2 className="text-xl font-bold text-gray-900">Train the Brain</h2>
      </div>

      {/* Explainer */}
      <section className={sectionClass}>
        <p className="text-sm text-gray-600">
          Teach Boots about your business. The more context you provide, the better your
          AI-generated proposals will be. Add entries for your services, pricing, writing
          style, case studies, and winning proposal patterns.
        </p>
      </section>

      {/* Add Entry Form */}
      <section className={sectionClass}>
        <h3 className="text-gray-900 font-bold text-lg mb-4">Add Knowledge</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="content-type" className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              id="content-type"
              data-testid="content-type-select"
              value={contentType}
              onChange={(e) => setContentType(e.target.value as ContentType)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white"
            >
              {CONTENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {CONTENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-gray-400" data-testid="helper-text">
            {CONTENT_TYPE_HELPERS[contentType]}
          </p>

          <div>
            <label htmlFor="content-text" className="block text-sm font-medium text-gray-700 mb-1">
              Content
            </label>
            <textarea
              id="content-text"
              data-testid="content-text-input"
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              rows={4}
              placeholder="Enter your knowledge here..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            <Plus size={14} />
            {submitting ? 'Adding...' : 'Add Entry'}
          </button>
        </form>
      </section>

      {/* Entries by Category */}
      {Object.keys(grouped).length === 0 ? (
        <section className={sectionClass}>
          <p className="text-gray-400 text-sm text-center" data-testid="empty-state">
            No knowledge entries yet. Add your first one above.
          </p>
        </section>
      ) : (
        Object.entries(grouped).map(([type, items]) => (
          <section key={type} className={sectionClass}>
            <h3 className="text-gray-900 font-bold text-lg mb-3" data-testid={`group-${type}`}>
              {CONTENT_TYPE_LABELS[type as ContentType]}
            </h3>
            <div className="space-y-3">
              {items.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 bg-gray-50 rounded-lg p-3"
                  data-testid="brain-entry"
                >
                  <p className="text-sm text-gray-700 flex-1">{entry.content_text}</p>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
                    data-testid={`delete-${entry.id}`}
                    aria-label="Delete entry"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
