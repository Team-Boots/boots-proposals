'use client';

import { useState } from 'react';

interface PhoneInputProps {
  value: string;
  onChange: (e164: string) => void;
  disabled?: boolean;
}

export default function PhoneInput({ value, onChange, disabled }: PhoneInputProps) {
  const [display, setDisplay] = useState(() => {
    // Strip +1 prefix for display if present
    if (value.startsWith('+1')) return value.slice(2);
    return value;
  });

  function formatAndEmit(raw: string) {
    // Strip everything except digits
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setDisplay(digits);
    // Emit E.164 format (+1 for US)
    onChange(digits.length > 0 ? `+1${digits}` : '');
  }

  const isValid = display.replace(/\D/g, '').length === 10;

  return (
    <div>
      <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
        Phone Number
      </label>
      <div className="flex">
        <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500 text-sm">
          +1
        </span>
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          value={display}
          onChange={(e) => formatAndEmit(e.target.value)}
          disabled={disabled}
          placeholder="(555) 123-4567"
          className="flex-1 px-4 py-3 border border-gray-300 rounded-r-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
          autoComplete="tel-national"
        />
      </div>
      {display.length > 0 && !isValid && (
        <p className="mt-1 text-xs text-red-500">Enter a 10-digit US phone number</p>
      )}
    </div>
  );
}
