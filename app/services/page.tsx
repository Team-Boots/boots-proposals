'use client';

import { useEffect, useState } from 'react';
import { Plus, GripVertical, Pencil, Trash2, X, Check, Loader2 } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import type { ServiceRecord } from '@/lib/types';

const COLOR_OPTIONS = [
  { value: 'blue', label: 'Blue', bg: 'bg-blue-100', text: 'text-blue-700', ring: 'ring-blue-400' },
  { value: 'purple', label: 'Purple', bg: 'bg-purple-100', text: 'text-purple-700', ring: 'ring-purple-400' },
  { value: 'amber', label: 'Amber', bg: 'bg-amber-100', text: 'text-amber-700', ring: 'ring-amber-400' },
  { value: 'orange', label: 'Orange', bg: 'bg-orange-100', text: 'text-orange-700', ring: 'ring-orange-400' },
  { value: 'teal', label: 'Teal', bg: 'bg-teal-100', text: 'text-teal-700', ring: 'ring-teal-400' },
  { value: 'green', label: 'Green', bg: 'bg-green-100', text: 'text-green-700', ring: 'ring-green-400' },
  { value: 'emerald', label: 'Emerald', bg: 'bg-emerald-100', text: 'text-emerald-700', ring: 'ring-emerald-400' },
  { value: 'pink', label: 'Pink', bg: 'bg-pink-100', text: 'text-pink-700', ring: 'ring-pink-400' },
  { value: 'indigo', label: 'Indigo', bg: 'bg-indigo-100', text: 'text-indigo-700', ring: 'ring-indigo-400' },
  { value: 'red', label: 'Red', bg: 'bg-red-100', text: 'text-red-700', ring: 'ring-red-400' },
  { value: 'gray', label: 'Gray', bg: 'bg-gray-100', text: 'text-gray-700', ring: 'ring-gray-400' },
];

function getColorClasses(color: string) {
  const match = COLOR_OPTIONS.find((c) => c.value === color);
  if (match) return match;
  // Hex color fallback — render with inline styles instead of Tailwind classes
  if (color?.startsWith('#')) {
    return { value: color, label: color, bg: '', text: '', hex: color };
  }
  return COLOR_OPTIONS[COLOR_OPTIONS.length - 1];
}

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', color: 'blue' });
  const [adding, setAdding] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', description: '', color: 'blue' });
  const [saving, setSaving] = useState(false);

  async function fetchServices() {
    const res = await fetch('/api/services');
    if (res.ok) {
      setServices(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchServices();
  }, []);

  async function handleCreate() {
    if (!newForm.name.trim()) return;
    setSaving(true);
    await fetch('/api/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newForm),
    });
    setNewForm({ name: '', description: '', color: 'blue' });
    setAdding(false);
    setSaving(false);
    fetchServices();
  }

  async function handleUpdate(id: string) {
    setSaving(true);
    await fetch(`/api/services/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    setEditingId(null);
    setSaving(false);
    fetchServices();
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"? Clients using this service will keep the text but lose the link.`)) return;
    await fetch(`/api/services/${id}`, { method: 'DELETE' });
    fetchServices();
  }

  async function handleToggleActive(service: ServiceRecord) {
    await fetch(`/api/services/${service.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !service.active }),
    });
    fetchServices();
  }

  function startEdit(service: ServiceRecord) {
    setEditingId(service.id);
    setEditForm({ name: service.name, description: service.description, color: service.color });
    setAdding(false);
  }

  const inputClass = 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30';

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="services" />

      <main className="max-w-4xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-gray-900 font-bold text-xl">Service Catalog</h2>
            <p className="text-gray-500 text-sm mt-1">Manage services offered to clients</p>
          </div>
          {!adding && (
            <button
              onClick={() => { setAdding(true); setEditingId(null); }}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              <Plus size={16} />
              Add Service
            </button>
          )}
        </div>

        {/* Add new service form */}
        {adding && (
          <div className="bg-white border border-gray-200 shadow-sm rounded-xl p-5 mb-6 space-y-3">
            <div className="text-sm font-medium text-gray-900">New Service</div>
            <input className={inputClass} value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} placeholder="Service name" autoFocus />
            <input className={inputClass} value={newForm.description} onChange={(e) => setNewForm({ ...newForm, description: e.target.value })} placeholder="Short description" />
            <div>
              <div className="text-xs text-gray-500 mb-2">Badge Color</div>
              <div className="flex gap-2 flex-wrap">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setNewForm({ ...newForm, color: c.value })}
                    className={`px-3 py-1 text-xs rounded-full border transition-all ${
                      newForm.color === c.value
                        ? `${c.bg} ${c.text} border-transparent ring-2 ring-offset-1 ${c.ring} font-semibold`
                        : 'border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={handleCreate} disabled={saving || !newForm.name.trim()} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save
              </button>
              <button onClick={() => setAdding(false)} className="px-4 py-2 text-gray-500 hover:text-gray-900 text-sm">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Services list */}
        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : (
          <div className="space-y-3">
            {services.map((service) => {
              const colorClasses = getColorClasses(service.color);
              const isEditing = editingId === service.id;

              if (isEditing) {
                return (
                  <div key={service.id} className="bg-white border border-gray-200 shadow-sm rounded-xl p-5 space-y-3">
                    <input className={inputClass} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Service name" autoFocus />
                    <input className={inputClass} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Short description" />
                    <div>
                      <div className="text-xs text-gray-500 mb-2">Badge Color</div>
                      <div className="flex gap-2 flex-wrap">
                        {COLOR_OPTIONS.map((c) => (
                          <button
                            key={c.value}
                            onClick={() => setEditForm({ ...editForm, color: c.value })}
                            className={`px-3 py-1 text-xs rounded-full border transition-all ${
                              editForm.color === c.value
                                ? `${c.bg} ${c.text} border-transparent ring-2 ring-offset-1 ${c.ring} font-semibold`
                                : 'border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300'
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                      {!COLOR_OPTIONS.some((c) => c.value === editForm.color) && !editForm.color?.startsWith('#') && (
                        <p className="mt-2 text-xs text-amber-600">
                          Current color &ldquo;{editForm.color}&rdquo; isn&apos;t in the palette — pick one above to update.
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => handleUpdate(service.id)} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
                        {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save
                      </button>
                      <button onClick={() => setEditingId(null)} className="px-4 py-2 text-gray-500 hover:text-gray-900 text-sm">
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={service.id}
                  className={`bg-white border border-gray-100 shadow-sm rounded-xl p-5 flex items-center gap-4 hover:shadow-md hover:border-gray-200 transition-all ${!service.active ? 'opacity-50' : ''}`}
                >
                  <GripVertical size={16} className="text-gray-300 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-gray-900 font-semibold">{service.name}</span>
                      {'hex' in colorClasses ? (
                        <span
                          className="w-3 h-3 rounded-full inline-block"
                          style={{ backgroundColor: colorClasses.hex }}
                        />
                      ) : (
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${colorClasses.bg} ${colorClasses.text}`}>
                          {colorClasses.label}
                        </span>
                      )}
                      {!service.active && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-600/20 text-gray-500">
                          Inactive
                        </span>
                      )}
                    </div>
                    {service.description && (
                      <p className="text-gray-500 text-sm truncate">{service.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => handleToggleActive(service)}
                      className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                        service.active
                          ? 'text-emerald-600 hover:text-emerald-700 bg-emerald-50'
                          : 'text-gray-500 hover:text-gray-900 bg-gray-100'
                      }`}
                    >
                      {service.active ? 'Active' : 'Enable'}
                    </button>
                    <button
                      onClick={() => startEdit(service)}
                      className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(service.id, service.name)}
                      className="p-2 text-red-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
