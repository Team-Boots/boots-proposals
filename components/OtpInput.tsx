'use client';

import { useRef, useState, useEffect, useCallback } from 'react';

interface OtpInputProps {
  length?: number;
  onComplete: (code: string) => void;
  disabled?: boolean;
  onResend?: () => void;
  resendCooldown?: number;
}

export default function OtpInput({
  length = 6,
  onComplete,
  disabled,
  onResend,
  resendCooldown = 60,
}: OtpInputProps) {
  const [digits, setDigits] = useState<string[]>(Array(length).fill(''));
  const [cooldown, setCooldown] = useState(resendCooldown);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const submitIfComplete = useCallback(
    (newDigits: string[]) => {
      const code = newDigits.join('');
      if (code.length === length && newDigits.every((d) => d !== '')) {
        onComplete(code);
      }
    },
    [length, onComplete],
  );

  function handleChange(index: number, value: string) {
    if (disabled) return;
    const digit = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...digits];
    newDigits[index] = digit;
    setDigits(newDigits);

    if (digit && index < length - 1) {
      refs.current[index + 1]?.focus();
    }

    submitIfComplete(newDigits);
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    const newDigits = Array(length).fill('');
    for (let i = 0; i < pasted.length; i++) {
      newDigits[i] = pasted[i];
    }
    setDigits(newDigits);
    const nextIndex = Math.min(pasted.length, length - 1);
    refs.current[nextIndex]?.focus();
    submitIfComplete(newDigits);
  }

  function handleResend() {
    if (cooldown > 0 || !onResend) return;
    setCooldown(resendCooldown);
    setDigits(Array(length).fill(''));
    refs.current[0]?.focus();
    onResend();
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Verification Code
      </label>
      <div className="flex gap-2 justify-center" onPaste={handlePaste}>
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            disabled={disabled}
            className="w-12 h-14 text-center text-xl font-bold border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors disabled:opacity-50"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
          />
        ))}
      </div>
      {onResend && (
        <p className="mt-3 text-center text-sm text-gray-500">
          {cooldown > 0 ? (
            <>Resend code in {cooldown}s</>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              className="text-[var(--gold-dark)] hover:underline font-medium"
            >
              Resend code
            </button>
          )}
        </p>
      )}
    </div>
  );
}
