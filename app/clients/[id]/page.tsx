'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Save, Trash2, Loader2 } from 'lucide-react';
import type { ServiceRecord } from '@/lib/types';

interface ClientForm {
  name: string;
  location: string;
  email: string;
  phone: string;
  service_category: string;
  notes: string;
  status: 'active' | 'lead' | 'archived';
}

const emptyClient: ClientForm = {
  name: '',
  location: '',
  email: '',
  phone: '',
  service_category: '',
  notes: '',
  status: 'lead',
};

export default function ClientEditorPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const isNew = id === 'new';

  const [form, setForm] = useState<ClientForm>(emptyClient);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [services, setServices] = useState<ServiceRecord[]>([]);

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
          });
          setLoading(false);
        });
    }
  }, [id, isNew]);

  async function handleSave() {
    setSaving(true);
    try {
      if (isNew) {
        const res = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
        const created = await res.json();
        router.replace(`/clients/${created.id}`);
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

  const inputClass = 'w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50';
  const labelClass = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1';

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--navy)] flex items-center justify-center">
        <div className="text-white/40">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--navy)]">
      <header className="border-b border-white/10 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/clients')} className="text-white/40 hover:text-white">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-white font-bold">{isNew ? 'New Client' : form.name || 'Edit Client'}</h1>
          </div>
          <div className="flex items-center gap-2">
            {!isNew && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-2 px-4 py-2 text-red-400/60 hover:text-red-400 text-sm rounded-lg transition-colors"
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
              <label className={labelClass}>Email</label>
              <input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input className={inputClass} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(555) 555-5555" />
            </div>
          </div>
          <div>
            <label className={labelClass}>Service Category</label>
            <select className={inputClass} value={form.service_category} onChange={(e) => setForm({ ...form, service_category: e.target.value })}>
              <option value="">Select a service...</option>
              {services.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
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
      </main>
    </div>
  );
}
