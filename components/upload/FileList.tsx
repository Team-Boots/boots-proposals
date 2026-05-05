'use client';

import { X } from 'lucide-react';

export interface StagedFile {
  id: string;
  name: string;
  size: number;
  kind: string;
  status: 'staged' | 'uploading' | 'uploaded' | 'error';
  errorMessage?: string;
}

interface FileListProps {
  files: StagedFile[];
  onRemove: (id: string) => void;
}

function formatSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileList({ files, onRemove }: FileListProps) {
  if (files.length === 0) return null;

  return (
    <ul className="mt-4 flex flex-col gap-2" aria-label="Uploaded files">
      {files.map((f) => {
        const isError = f.status === 'error';
        return (
          <li
            key={f.id}
            className={`flex items-center gap-3 rounded-[10px] border bg-white px-3.5 py-2.5 text-sm animate-fade-in-up ${
              isError ? 'border-[var(--coral)]' : 'border-[var(--gray-200)]'
            }`}
          >
            <div className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[rgba(247,184,68,0.1)] text-[10px] font-extrabold tracking-wider text-[var(--gold-dark)]">
              {f.kind}
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate font-semibold text-[var(--navy)]">{f.name}</div>
              {isError && f.errorMessage && (
                <div className="truncate text-[11px] text-[var(--coral)]">{f.errorMessage}</div>
              )}
            </div>
            <div className="flex-none font-mono text-[11px] text-[var(--gray-400)]">
              {formatSize(f.size)}
            </div>
            <button
              type="button"
              onClick={() => onRemove(f.id)}
              className="grid h-7 w-7 flex-none place-items-center rounded-md p-1 text-[var(--gray-400)] transition-colors hover:bg-[rgba(255,107,107,0.1)] hover:text-[var(--coral)]"
              aria-label={`Remove ${f.name}`}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
