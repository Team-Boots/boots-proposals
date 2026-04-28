'use client';

import { useEffect, useState } from 'react';
import { X, Loader2, Image as ImageIcon, Upload } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase';
import type { ClientQuote, ClientRecord, ServiceRecord } from '@/lib/types';
import SignatureCanvas from './SignatureCanvas';

interface ClientQuoteFormProps {
  client: ClientRecord;
  quote?: ClientQuote | null;
  onClose: () => void;
  onSaved: () => void;
}

const ALLOWED_PHOTO_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5MB

type Status = 'pending' | 'accepted' | 'rejected';

export default function ClientQuoteForm({ client, quote, onClose, onSaved }: ClientQuoteFormProps) {
  const isEdit = !!quote;

  const [status, setStatus] = useState<Status>(quote?.status ?? 'pending');
  const [phone, setPhone] = useState(client.phone || '');
  const [email, setEmail] = useState(client.email || '');
  const [depositPaid, setDepositPaid] = useState(quote?.deposit_paid ?? false);
  const [service, setService] = useState(quote?.service ?? '');
  const [serviceDescription, setServiceDescription] = useState(quote?.service_description ?? '');
  const [discountedQuote, setDiscountedQuote] = useState<string>(
    quote?.discounted_quote != null ? String(quote.discounted_quote) : ''
  );
  const [photoPath, setPhotoPath] = useState<string | null>(quote?.photo_path ?? null);
  const [signaturePath, setSignaturePath] = useState<string | null>(quote?.signature_path ?? null);
  const [services, setServices] = useState<ServiceRecord[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/services')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setServices(data.filter((s: ServiceRecord) => s.active)))
      .catch(() => {});
  }, []);

  // ESC closes the modal
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_PHOTO_MIME.includes(file.type)) {
      setError('Photo must be a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError('Photo must be 5MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${client.org_id}/${client.id}/photo_${Date.now()}.${ext}`;
      const supabase = createBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from('client-assets')
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadErr) {
        setError(`Photo upload failed: ${uploadErr.message}`);
        return;
      }
      setPhotoPath(path);
    } finally {
      setUploading(false);
    }
  }

  async function handleSignatureChange(blob: Blob | null) {
    setError(null);
    if (!blob) {
      setSignaturePath(null);
      return;
    }
    setUploading(true);
    try {
      const path = `${client.org_id}/${client.id}/sig_${Date.now()}.png`;
      const supabase = createBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from('client-assets')
        .upload(path, blob, { contentType: 'image/png', upsert: false });
      if (uploadErr) {
        setError(`Signature upload failed: ${uploadErr.message}`);
        return;
      }
      setSignaturePath(path);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setError(null);

    if (!email.trim()) {
      setError('Contact email is required.');
      return;
    }
    if (status === 'accepted' && !signaturePath) {
      setError('A customer signature is required to mark this as accepted.');
      return;
    }

    setSaving(true);
    try {
      // 1. If phone/email changed, update parent client first (single source of truth).
      if (phone !== (client.phone || '') || email !== (client.email || '')) {
        const clientRes = await fetch(`/api/clients/${client.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, email }),
        });
        if (!clientRes.ok) {
          const body = await clientRes.json().catch(() => ({}));
          setError(body.error || 'Failed to update client contact info.');
          return;
        }
      }

      // 2. Save the quote.
      const payload = {
        client_id: client.id,
        status,
        quote_type: quote?.quote_type ?? 'Quote',
        service: service || null,
        service_description: serviceDescription || null,
        discounted_quote: discountedQuote ? Number(discountedQuote) : null,
        deposit_paid: depositPaid,
        photo_path: photoPath,
        signature_path: signaturePath,
      };

      const res = isEdit
        ? await fetch(`/api/client-quotes/${quote!.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/client-quotes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'Failed to save quote.');
        return;
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const statusBtn = (s: Status, label: string, activeClass: string) => (
    <button
      type="button"
      onClick={() => setStatus(s)}
      className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
        status === s ? activeClass : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(13, 21, 33, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] max-h-[90vh] overflow-y-auto rounded-lg bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEdit ? 'Edit Quote' : 'New Quote'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Status toggle */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Status</label>
            <div className="flex gap-2">
              {statusBtn('pending', 'Pending', 'bg-amber-50 border-amber-300 text-amber-700')}
              {statusBtn('accepted', 'Accepted', 'bg-emerald-50 border-emerald-300 text-emerald-700')}
              {statusBtn('rejected', 'Rejected', 'bg-red-50 border-red-300 text-red-700')}
            </div>
          </div>

          {/* Read-only client identity */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Customer</label>
              <div className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-700">
                {client.name}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Type</label>
              <div className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-700">
                {client.type}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Company</label>
            <div className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-700">
              {client.company || <span className="text-gray-400">—</span>}
            </div>
          </div>

          {/* Editable contact (writes back to client record) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Contact Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
                placeholder="(555) 555-5555"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Contact Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
                placeholder="email@example.com"
              />
            </div>
          </div>

          {/* Deposit */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">10% Deposit Paid</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDepositPaid(false)}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                  !depositPaid
                    ? 'bg-gray-100 border-gray-300 text-gray-700'
                    : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                }`}
              >
                N
              </button>
              <button
                type="button"
                onClick={() => setDepositPaid(true)}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                  depositPaid
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                }`}
              >
                Y
              </button>
            </div>
          </div>

          {/* Service + description */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Service</label>
            <input
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
              placeholder="Service name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Service Description</label>
            <select
              value={serviceDescription}
              onChange={(e) => setServiceDescription(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
            >
              <option value="">Select a service...</option>
              {services.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Discounted Quote</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountedQuote}
              onChange={(e) => setDiscountedQuote(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[var(--gold)]"
              placeholder="0.00"
            />
          </div>

          {/* Photo */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">Photo</label>
            <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-100 cursor-pointer">
              {photoPath ? <ImageIcon size={16} /> : <Upload size={16} />}
              <span className="flex-1 truncate">
                {photoPath ? photoPath.split('/').pop() : 'Upload photo (JPEG/PNG/WebP, max 5MB)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
                className="hidden"
                disabled={uploading || saving}
              />
            </label>
          </div>

          {/* Signature — only when accepted */}
          {status === 'accepted' && (
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Customer Signature <span className="text-red-500">*</span>
              </label>
              <SignatureCanvas
                hasExisting={!!signaturePath && !uploading}
                onChange={handleSignatureChange}
                disabled={saving}
              />
            </div>
          )}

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
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || uploading}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : null}
            {isEdit ? 'Save Changes' : 'Create Quote'}
          </button>
        </div>
      </div>
    </div>
  );
}
