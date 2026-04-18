'use client';

import { useCallback, useRef, useState } from 'react';
import { Upload, X, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { notifyTrustLadderChanged } from '@/lib/hooks/useTrustLadder';

interface ParsedClient {
  name: string;
  location: string;
  email: string;
  phone: string;
  service_category: string;
  status: string;
  notes: string;
  error?: string;
}

interface ImportResult {
  imported: number;
  skipped: number;
  skipped_reason: string | null;
}

interface Props {
  onClose: () => void;
  onImported: () => void;
}

const EXPECTED_HEADERS = ['name', 'location', 'email', 'phone', 'service_category', 'status', 'notes'];
const HEADER_ALIASES: Record<string, string> = {
  'client name': 'name',
  'client': 'name',
  'company': 'name',
  'company name': 'name',
  'city': 'location',
  'address': 'location',
  'email address': 'email',
  'phone number': 'phone',
  'service': 'service_category',
  'services': 'service_category',
  'category': 'service_category',
  'service category': 'service_category',
  'note': 'notes',
};

function normalizeHeader(raw: string): string {
  const lower = raw.trim().toLowerCase().replace(/[_\-]/g, ' ');
  return HEADER_ALIASES[lower] ?? (EXPECTED_HEADERS.includes(lower) ? lower : '');
}

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const parseLine = (line: string): string[] => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (inQuotes) {
        if (char === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          current += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',') {
          fields.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
    }
    fields.push(current.trim());
    return fields;
  };

  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map(parseLine);

  return { headers, rows };
}

function mapRows(headers: string[], rows: string[][]): ParsedClient[] {
  const columnMap: Record<number, string> = {};
  headers.forEach((h, i) => {
    const mapped = normalizeHeader(h);
    if (mapped) columnMap[i] = mapped;
  });

  // Find the rightmost text column (prefer "notes") to absorb overflow fields
  // caused by unquoted commas in CSV data. Without this, a row like:
  //   Acme,Chicago,...,active,Long-time client, renewed Q1 2026
  // would silently drop " renewed Q1 2026" because it counts as an 8th field
  // when the header only defines 7.
  const textFieldPriority = ['notes', 'location', 'name', 'service_category'];
  let overflowTargetIndex = -1;
  for (const field of textFieldPriority) {
    const entry = Object.entries(columnMap).find(([, f]) => f === field);
    if (entry) {
      const idx = Number(entry[0]);
      if (idx > overflowTargetIndex) overflowTargetIndex = idx;
    }
  }

  return rows.map((row) => {
    // If row has more fields than headers, merge the overflow back into the
    // last text column with commas preserved.
    let workingRow = row;
    if (row.length > headers.length && overflowTargetIndex >= 0) {
      const kept = row.slice(0, overflowTargetIndex);
      const merged = row.slice(overflowTargetIndex).join(', ');
      workingRow = [...kept, merged];
    }

    const client: ParsedClient = {
      name: '',
      location: '',
      email: '',
      phone: '',
      service_category: '',
      status: 'lead',
      notes: '',
    };

    Object.entries(columnMap).forEach(([indexStr, field]) => {
      const value = workingRow[Number(indexStr)] ?? '';
      if (field === 'status') {
        const lower = value.toLowerCase();
        client.status = ['active', 'lead', 'archived'].includes(lower) ? lower : 'lead';
      } else if (field === 'name' || field === 'location' || field === 'email' || field === 'phone' || field === 'service_category' || field === 'notes') {
        client[field] = value;
      }
    });

    if (!client.name.trim()) {
      client.error = 'Name is required';
    } else if (client.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email)) {
      client.error = 'Invalid email format';
    }

    return client;
  });
}

export default function ClientImporter({ onClose, onImported }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [clients, setClients] = useState<ParsedClient[]>([]);
  const [unmappedHeaders, setUnmappedHeaders] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) {
      toast.error('Please upload a CSV file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { headers, rows } = parseCSV(text);

      if (headers.length === 0 || rows.length === 0) {
        toast.error('CSV file is empty or has no data rows');
        return;
      }

      const unmapped = headers.filter((h) => !normalizeHeader(h));
      setUnmappedHeaders(unmapped);

      const parsed = mapRows(headers, rows);
      setClients(parsed);
      setResult(null);
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const validClients = clients.filter((c) => !c.error);
  const invalidClients = clients.filter((c) => c.error);

  async function handleImport() {
    if (validClients.length === 0) return;

    setImporting(true);
    try {
      const res = await fetch('/api/clients/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clients: validClients.map(({ error: _error, ...c }) => c),
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        if (body.error === 'limit_reached') {
          toast.error(`Client limit reached (${body.max} max). Upgrade your plan to import more.`);
        } else {
          toast.error(body.error || 'Import failed');
        }
        return;
      }

      const data: ImportResult = await res.json();
      setResult(data);

      if (data.imported > 0) {
        toast.success(`${data.imported} client${data.imported === 1 ? '' : 's'} imported`);
        onImported();
        notifyTrustLadderChanged();
      }
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-[var(--navy)]">Import Clients</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-100 transition-colors"
          >
            <X size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {clients.length === 0 && !result ? (
            <>
              {/* Upload zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center cursor-pointer hover:border-[var(--gold)] hover:bg-amber-50/30 transition-colors"
              >
                <Upload size={32} className="mx-auto text-gray-300 mb-3" />
                <p className="text-sm font-semibold text-gray-700 mb-1">
                  Drop a CSV file here or click to browse
                </p>
                <p className="text-xs text-gray-400">
                  Expected columns: Name (required), Location, Email, Phone, Service Category, Status, Notes
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />

              {/* Sample format */}
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs font-semibold text-gray-600 mb-2">Example CSV format:</p>
                <pre className="text-[11px] text-gray-500 overflow-x-auto">
{`Name,Location,Email,Phone,Service Category,Status
Acme Corp,Chicago IL,acme@example.com,555-0100,Web Design,active
Jane Smith,Denver CO,jane@example.com,,SEO,lead`}
                </pre>
              </div>
            </>
          ) : result ? (
            /* Import result */
            <div className="text-center py-8">
              <CheckCircle2 size={48} className="mx-auto text-emerald-500 mb-4" />
              <p className="text-lg font-bold text-gray-900 mb-2">
                {result.imported} client{result.imported === 1 ? '' : 's'} imported
              </p>
              {result.skipped > 0 && (
                <p className="text-sm text-amber-600">
                  {result.skipped} skipped: {result.skipped_reason}
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Preview table */}
              {unmappedHeaders.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <p className="text-xs text-amber-700">
                    Unrecognized columns (skipped): {unmappedHeaders.join(', ')}
                  </p>
                </div>
              )}

              <div className="text-sm text-gray-600 flex items-center gap-4">
                <span>{validClients.length} valid</span>
                {invalidClients.length > 0 && (
                  <span className="text-red-600">{invalidClients.length} with errors</span>
                )}
              </div>

              <div className="overflow-x-auto border border-gray-100 rounded-lg">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[var(--navy)]">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold text-white">Name</th>
                      <th className="text-left px-3 py-2 font-semibold text-white">Location</th>
                      <th className="text-left px-3 py-2 font-semibold text-white">Email</th>
                      <th className="text-left px-3 py-2 font-semibold text-white">Service</th>
                      <th className="text-left px-3 py-2 font-semibold text-white">Status</th>
                      <th className="text-left px-3 py-2 font-semibold text-white w-24">
                        {/* Error column */}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c, i) => (
                      <tr
                        key={i}
                        className={`border-b border-gray-200 ${c.error ? 'bg-red-50' : i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                      >
                        <td className="px-3 py-2 font-medium text-gray-900">{c.name || '—'}</td>
                        <td className="px-3 py-2 text-gray-600">{c.location || '—'}</td>
                        <td className="px-3 py-2 text-gray-600">{c.email || '—'}</td>
                        <td className="px-3 py-2 text-gray-600">{c.service_category || '—'}</td>
                        <td className="px-3 py-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {c.status}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {c.error && (
                            <span className="flex items-center gap-1 text-red-600">
                              <AlertCircle size={12} />
                              {c.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100">
          {result ? (
            <div className="ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
              >
                Done
              </button>
            </div>
          ) : clients.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => { setClients([]); setUnmappedHeaders([]); }}
                className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
              >
                Choose different file
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || validClients.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
              >
                {importing && <Loader2 size={14} className="animate-spin" />}
                Import {validClients.length} Client{validClients.length === 1 ? '' : 's'}
              </button>
            </>
          ) : (
            <div className="ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
