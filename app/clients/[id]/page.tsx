'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { ArrowLeft, Save, Trash2, Loader2, FileText, ExternalLink, Eye, ScrollText } from 'lucide-react';
import type { ServiceRecord } from '@/lib/types';

interface ClientForm {
  name: string;
  location: string;
  email: string;
  phone: string;
  service_category: string;
  notes: string;
  status: 'active' | 'lead' | 'archived';
  type: 'Residential' | 'Commercial';
  company: string;
}

interface ActivityItem {
  id: string;
  type: 'proposal' | 'contract';
  name: string;
  status: string;
  slug: string | null;
  date: string;
}

const emptyClient: ClientForm = {
  name: '',
  location: '',
  email: '',
  phone: '',
  service_category: '',
  notes: '',
  status: 'lead',
  type: 'Residential',
  company: '',
};

export default function ClientEditorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center"><div className="text-gray-500">Loading...</div></div>}>
      <ClientEditorContent />
    </Suspense>
  );
}

function ClientEditorContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get('returnTo');
  // Only allow internal paths to prevent open redirect
  const returnTo = rawReturnTo?.startsWith('/') ? rawReturnTo : null;
  const id = params.id as string;
  const isNew = id === 'new';

  const [form, setForm] = useState<ClientForm>(emptyClient);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [showAddService, setShowAddService] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [addingService, setAddingService] = useState(false);

  useEffect(() => {
    fetch('/api/services')
      .then((res) => res.json())
      .then((data) => setServices(data.filter((s: ServiceRecord) => s.active)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isNew) {
      fetch(`/api/clients/${id}`)
        .then((res) => res.json())
        .then((data) => {
          setForm({
            name: data.name || '',
            location: data.location || '',
            email: data.email || '',
            phone: data.phone || '',
            service_category: data.service_category || '',
            notes: data.notes || '',
            status: data.status || 'lead',
            type: data.type || 'Residential',
            company: data.company || '',
          });
          setLoading(false);
        });

      // Fetch activity feed
      fetch(`/api/clients/${id}/activity`)
        .then((res) => res.json())
        .then((data) => setActivity(data))
        .catch(() => {});
    }
  }, [id, isNew]);

  async function handleAddService() {
    if (!newServiceName.trim()) return;
    setAddingService(true);
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newServiceName.trim(), active: true }),
      });
      if (res.ok) {
        const created = await res.json();
        setServices((prev) => [...prev, created]);
        setForm((prev) => ({ ...prev, service_category: created.name }));
        setNewServiceName('');
        setShowAddService(false);
      }
    } finally {
      setAddingService(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      if (isNew) {
        const res = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
        await res.json();
        router.replace(returnTo || '/clients');
      } else {
        await fetch(`/api/clients/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete "${form.name}"?`)) return;
    await fetch(`/api/clients/${id}`, { method: 'DELETE' });
    router.push('/clients');
  }

  const inputClass = 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30';
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1';

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-600',
    published: 'bg-emerald-50 text-emerald-700',
    archived: 'bg-gray-100 text-gray-500',
    sent: 'bg-blue-50 text-blue-700',
    signed: 'bg-emerald-50 text-emerald-700',
    active: 'bg-amber-50 text-amber-700',
    completed: 'bg-teal-50 text-teal-700',
    cancelled: 'bg-red-50 text-red-600',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push(returnTo || '/clients')} className="text-gray-400 hover:text-gray-900">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-gray-900 font-bold">{isNew ? 'New Client' : form.name || 'Edit Client'}</h1>
          </div>
          <div className="flex items-center gap-2">
            {!isNew && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-2 px-4 py-2 text-red-400 hover:text-red-600 text-sm rounded-lg transition-colors"
              >
                <Trash2 size={14} /> Delete
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        <div className="space-y-5">
          <div>
            <label className={labelClass}>Name</label>
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Client or business name" />
          </div>
          <div>
            <label className={labelClass}>Location</label>
            <input className={inputClass} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, State" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Type</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, type: 'Residential' })}
                  className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    form.type === 'Residential'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Residential
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, type: 'Commercial' })}
                  className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    form.type === 'Commercial'
                      ? 'bg-orange-50 border-orange-300 text-orange-700'
                      : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Commercial
                </button>
              </div>
            </div>
            <div>
              <label className={labelClass}>Company <span className="text-gray-400 font-normal">(optional)</span></label>
              <input className={inputClass} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company name" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Email</label>
              <input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input className={inputClass} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(555) 555-5555" />
            </div>
          </div>
          <div>
            <label className={labelClass}>Service Category <span className="text-gray-400 font-normal">(optional)</span></label>
            <div className="flex gap-2">
              <select className={`${inputClass} flex-1`} value={form.service_category} onChange={(e) => setForm({ ...form, service_category: e.target.value })}>
                <option value="">None</option>
                {services.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowAddService(!showAddService)}
                className="px-3 py-2 text-sm font-medium text-[var(--gold-dark)] border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap"
                data-testid="add-service-btn"
              >
                + Service
              </button>
            </div>
            {showAddService && (
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="New service name..."
                  className={`${inputClass} flex-1`}
                  data-testid="new-service-input"
                />
                <button
                  type="button"
                  onClick={handleAddService}
                  disabled={addingService || !newServiceName.trim()}
                  className="px-3 py-2 text-sm font-medium text-white bg-[var(--navy)] rounded-lg hover:bg-[var(--navy)]/90 transition-colors disabled:opacity-50"
                  data-testid="save-service-btn"
                >
                  {addingService ? '...' : 'Add'}
                </button>
              </div>
            )}
          </div>
          <div>
            <label className={labelClass}>Status</label>
            <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ClientForm['status'] })}>
              <option value="lead">Lead</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Notes</label>
            <textarea className={`${inputClass} min-h-[120px] resize-y`} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Internal notes about this client..." />
          </div>
        </div>

        {/* Activity Feed */}
        {!isNew && (
          <div className="mt-10 pt-8 border-t border-gray-200">
            <h2 className="text-gray-900 font-bold text-lg mb-4 flex items-center gap-2">
              <ScrollText size={18} className="text-[var(--gold)]" />
              Activity
            </h2>
            {activity.length === 0 ? (
              <p className="text-gray-500 text-sm">No proposals or contracts for this client yet.</p>
            ) : (
              <div className="space-y-3">
                {activity.map((item) => (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="flex items-center justify-between bg-white border border-gray-100 shadow-sm rounded-lg px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-md ${item.type === 'proposal' ? 'bg-blue-500/10' : 'bg-[var(--gold)]/10'}`}>
                        {item.type === 'proposal' ? (
                          <FileText size={14} className="text-blue-400" />
                        ) : (
                          <ScrollText size={14} className="text-[var(--gold)]" />
                        )}
                      </div>
                      <div>
                        <p className="text-gray-900 text-sm font-medium">{item.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-500 uppercase">{item.type}</span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${statusColors[item.status] || 'bg-gray-500/20 text-gray-400'}`}>
                            {item.status}
                          </span>
                          <span className="text-[10px] text-gray-400">{item.date}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => router.push(item.type === 'proposal' ? `/edit/${item.id}` : `/contracts/${item.id}`)}
                        className="p-1.5 text-gray-400 hover:text-gray-900 rounded transition-colors"
                        title="Edit"
                      >
                        <FileText size={13} />
                      </button>
                      {item.slug && (
                        <button
                          onClick={() => window.open(`/${item.type === 'proposal' ? 'p' : 'c'}/${item.slug}`, '_blank')}
                          className="p-1.5 text-emerald-500 hover:text-emerald-700 rounded transition-colors"
                          title="View published"
                        >
                          <ExternalLink size={13} />
                        </button>
                      )}
                      <button
                        onClick={() => router.push(item.type === 'proposal' ? `/preview/${item.id}` : `/contracts/${item.id}`)}
                        className="p-1.5 text-gray-400 hover:text-gray-900 rounded transition-colors"
                        title="Preview"
                      >
                        <Eye size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
