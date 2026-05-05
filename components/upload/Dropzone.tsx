'use client';

import { useRef, useState, type DragEvent, type ChangeEvent, type KeyboardEvent } from 'react';

interface DropzoneProps {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function Dropzone({ onFiles, disabled = false }: DropzoneProps) {
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDrag(false);
    if (disabled) return;
    if (e.dataTransfer.files?.length) {
      onFiles(Array.from(e.dataTransfer.files));
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      onFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  }

  function openPicker() {
    if (!disabled) inputRef.current?.click();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  }

  const baseClasses =
    'cursor-pointer rounded-2xl border-2 border-dashed border-[var(--gray-300)] bg-[var(--gray-50)] px-6 py-14 text-center transition-all duration-200';
  const hoverClasses = 'hover:border-[var(--gold)] hover:bg-[rgba(247,184,68,0.04)]';
  const dragClasses = drag
    ? 'border-solid border-[var(--gold)] bg-[rgba(247,184,68,0.08)]'
    : '';
  const disabledClasses = disabled ? 'cursor-not-allowed opacity-60 hover:border-[var(--gray-300)] hover:bg-[var(--gray-50)]' : '';

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label="Drop files here, or click to select"
      data-testid="upload-dropzone"
      className={`${baseClasses} ${hoverClasses} ${dragClasses} ${disabledClasses}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      onClick={openPicker}
      onKeyDown={onKeyDown}
    >
      <div className="mb-1.5 text-[15px] font-bold text-[var(--navy)]">
        Drop files here, or click to select
      </div>
      <div className="text-xs text-[var(--gray-500)]">
        Meeting notes
        <span className="mx-1.5 text-[var(--gray-300)]">·</span>
        Transcripts
        <span className="mx-1.5 text-[var(--gray-300)]">·</span>
        PDFs
        <span className="mx-1.5 text-[var(--gray-300)]">·</span>
        DOCX
        <span className="mx-1.5 text-[var(--gray-300)]">·</span>
        RFPs
        <span className="mx-1.5 text-[var(--gray-300)]">·</span>
        SOWs
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.md,.rtf,.vtt,.html"
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
      />
    </div>
  );
}
