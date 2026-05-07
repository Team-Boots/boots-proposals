'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, CreditCard, Lock, PenTool } from 'lucide-react';
import SignatureCanvas from '@/components/clients/SignatureCanvas';

type Step = 'sign' | 'pay' | 'done';

export interface SignBlockProps {
  slug: string;
  projectName: string;
  sellerName: string;
  totalAmount?: string;
  initialSignedAt?: string | null;
}

export default function SignBlock({
  slug,
  projectName,
  sellerName,
  totalAmount,
  initialSignedAt,
}: SignBlockProps) {
  const router = useRouter();
  const initialSignedDate = initialSignedAt ? new Date(initialSignedAt) : null;
  const [step, setStep] = useState<Step>(initialSignedDate ? 'pay' : 'sign');
  const [signerName, setSignerName] = useState('');
  const [signatureBlob, setSignatureBlob] = useState<Blob | null>(null);
  const [signedAt, setSignedAt] = useState<Date | null>(initialSignedDate);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const canConfirmSignature =
    !submitting && signerName.trim().length > 0 && signatureBlob !== null;

  async function handleConfirmSignature() {
    if (!canConfirmSignature || !signatureBlob) return;
    setError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('signer_name', signerName.trim());
      formData.append('signature', signatureBlob, 'signature.png');

      const res = await fetch(`/api/public/proposals/${encodeURIComponent(slug)}/sign`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? 'Couldn’t save your signature — please try again.');
        return;
      }

      const data = (await res.json()) as { signed_at: string };
      setSignedAt(new Date(data.signed_at));
      setStep('pay');
      router.refresh();
    } catch {
      setError('Network error — please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handlePayLater() {
    setStep('done');
  }

  return (
    <section
      aria-label="Sign and accept proposal"
      className="rounded-2xl bg-white border print:hidden"
      style={{ borderColor: 'var(--border-default)' }}
    >
      <SignBlockHeader step={step} />

      {step === 'sign' && (
        <div className="p-6 space-y-5">
          <div>
            <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
              Sign to accept this proposal
            </h3>
            <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
              By signing below, you accept the scope, timeline, and pricing for{' '}
              <span className="font-bold">{projectName}</span> from {sellerName}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[12px] font-bold" style={{ color: 'var(--navy)' }}>
                Full name
              </span>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Your full legal name"
                className="mt-1 w-full px-3 py-2 text-[14px] rounded-md border"
                style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
                data-testid="signer-name-input"
              />
            </label>
            <div className="block">
              <span className="text-[12px] font-bold" style={{ color: 'var(--navy)' }}>
                Date
              </span>
              <div
                className="mt-1 w-full px-3 py-2 text-[14px] rounded-md border bg-[var(--gray-100)]"
                style={{ borderColor: 'var(--border-default)', color: 'var(--fg-muted)' }}
              >
                {today}
              </div>
            </div>
          </div>

          <div>
            <span
              className="text-[12px] font-bold block mb-2"
              style={{ color: 'var(--navy)' }}
            >
              Signature
            </span>
            <SignatureCanvas hasExisting={false} onChange={setSignatureBlob} />
          </div>

          <button
            type="button"
            onClick={handleConfirmSignature}
            disabled={!canConfirmSignature}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 font-bold text-[14px] rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'var(--gold)', color: 'var(--navy)' }}
          >
            <PenTool size={15} strokeWidth={2.5} />
            {submitting ? 'Saving signature…' : 'Confirm signature'}
          </button>

          {error && (
            <p
              role="alert"
              aria-live="polite"
              className="text-[12px] font-bold"
              style={{ color: 'var(--accent-red, #c0392b)' }}
            >
              {error}
            </p>
          )}
        </div>
      )}

      {step === 'pay' && (
        <div className="p-6 space-y-5">
          <div>
            <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
              Submit deposit to start project
            </h3>
            <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
              Signed on {signedAt?.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}.{' '}
              Deposit triggers project kickoff.
            </p>
          </div>

          {totalAmount && (
            <div
              className="rounded-lg p-4 flex items-baseline justify-between"
              style={{ background: 'var(--gray-100)' }}
            >
              <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--fg-muted)' }}>
                Project total
              </span>
              <span className="text-[20px] font-bold" style={{ color: 'var(--navy)' }}>
                {totalAmount}
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 font-bold text-[14px] rounded-md opacity-60 cursor-not-allowed"
              style={{ background: 'var(--gold)', color: 'var(--navy)' }}
            >
              <CreditCard size={15} strokeWidth={2.5} />
              Pay deposit
              <Lock size={11} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={handlePayLater}
              className="flex-1 px-6 py-3 font-bold text-[14px] rounded-md border transition-colors"
              style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
            >
              I&apos;ll pay later — mark accepted
            </button>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            Online payment capture is coming soon. {sellerName} will follow up with deposit instructions.
          </p>
        </div>
      )}

      {step === 'done' && (
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div
              className="flex-none grid place-items-center rounded-full"
              style={{ width: 40, height: 40, background: 'var(--teal, #4ECDC4)', color: 'white' }}
            >
              <CheckCircle2 size={22} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
                Thanks for signing
              </h3>
              <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
                {sellerName} will follow up with onboarding details.
              </p>
            </div>
          </div>
          <ol className="space-y-3 pl-1">
            {[
              { title: 'Onboarding email', body: 'Within 1 business day.' },
              { title: 'Kickoff call', body: 'Scheduled to align on goals and timeline.' },
              { title: 'Project starts', body: 'Development begins with weekly progress updates.' },
            ].map((item, idx) => (
              <li key={item.title} className="flex items-start gap-3">
                <div
                  className="flex-none grid place-items-center rounded-full text-[11px] font-bold"
                  style={{
                    width: 22,
                    height: 22,
                    background: 'var(--gray-100)',
                    color: 'var(--navy)',
                  }}
                >
                  {idx + 1}
                </div>
                <div>
                  <div className="text-[13px] font-bold" style={{ color: 'var(--navy)' }}>
                    {item.title}
                  </div>
                  <div className="text-[12px]" style={{ color: 'var(--fg-muted)' }}>
                    {item.body}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

function SignBlockHeader({ step }: { step: Step }) {
  const stepLabels: Array<{ id: Step; label: string }> = [
    { id: 'sign', label: 'Sign' },
    { id: 'pay', label: 'Pay deposit' },
    { id: 'done', label: 'Done' },
  ];
  const currentIdx = stepLabels.findIndex((s) => s.id === step);

  return (
    <div
      className="px-6 py-3 flex items-center gap-3"
      style={{ borderBottom: '1px solid var(--border-default)', background: 'var(--gray-100)' }}
    >
      {stepLabels.map((s, i) => {
        const state = i < currentIdx ? 'done' : i === currentIdx ? 'current' : 'future';
        return (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className="grid place-items-center rounded-full text-[10px] font-bold"
              style={{
                width: 20,
                height: 20,
                background:
                  state === 'done'
                    ? 'var(--teal, #4ECDC4)'
                    : state === 'current'
                      ? 'var(--gold)'
                      : 'var(--gray-100)',
                color: state === 'future' ? 'var(--fg-muted)' : 'var(--navy)',
                border: state === 'future' ? '1px solid var(--border-default)' : 'none',
              }}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {state === 'done' ? <CheckCircle2 size={11} strokeWidth={3} /> : i + 1}
            </div>
            <span
              className="text-[12px] font-bold"
              style={{ color: state === 'future' ? 'var(--fg-muted)' : 'var(--navy)' }}
            >
              {s.label}
            </span>
            {i < stepLabels.length - 1 && (
              <span className="text-[12px] mx-1" style={{ color: 'var(--fg-muted)' }}>
                ›
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
