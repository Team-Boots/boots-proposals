'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2 } from 'lucide-react';

export interface DoneStepProps {
  slug: string;
  sellerName: string;
  buyerCompanyName: string;
  signerName: string | null;
  signedAt: string | null;
  depositPaidAt: string | null;
}

type DownloadState =
  | { status: 'checking' }
  | { status: 'pending' }
  | { status: 'ready'; url: string }
  | { status: 'timeout' }
  | { status: 'error'; message: string };

const POLL_INTERVAL_MS = 2500;
const POLL_TIMEOUT_MS = 90_000;

function formatSignedDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function DoneStep({
  slug,
  sellerName,
  buyerCompanyName,
  signerName,
  signedAt,
  depositPaidAt,
}: DoneStepProps) {
  const [download, setDownload] = useState<DownloadState>({ status: 'checking' });
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    startedAtRef.current = Date.now();

    async function check() {
      try {
        const res = await fetch(
          `/api/public/proposals/${encodeURIComponent(slug)}/signed-pdf`,
          { cache: 'no-store' },
        );
        if (cancelled) return;

        if (res.status === 404 || res.status === 409) {
          setDownload({ status: 'error', message: 'Could not prepare download.' });
          return;
        }
        if (!res.ok) {
          setDownload({ status: 'error', message: 'Could not prepare download.' });
          return;
        }

        const body = (await res.json()) as
          | { ready: false }
          | { ready: true; url: string; expires_in: number };

        if (cancelled) return;

        if (body.ready) {
          setDownload({ status: 'ready', url: body.url });
          return;
        }

        if (Date.now() - startedAtRef.current >= POLL_TIMEOUT_MS) {
          setDownload({ status: 'timeout' });
          return;
        }

        setDownload({ status: 'pending' });
        timer = setTimeout(check, POLL_INTERVAL_MS);
      } catch {
        if (!cancelled) {
          setDownload({ status: 'error', message: 'Network error.' });
        }
      }
    }

    check();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [slug]);

  const signedDateLabel = formatSignedDate(signedAt);

  return (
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
            We&rsquo;re on — welcome aboard, {buyerCompanyName}.
          </h3>
          {signerName && signedDateLabel && (
            <p className="text-[12px] mt-1" style={{ color: 'var(--fg-muted)' }}>
              Signed by {signerName} · {signedDateLabel}
            </p>
          )}
        </div>
      </div>

      {depositPaidAt && (
        <div
          className="rounded-md px-3 py-2 text-[13px]"
          style={{
            background: 'var(--gray-100)',
            color: 'var(--navy)',
            border: '1px solid var(--border-default)',
          }}
        >
          Deposit cleared — your project is funded.
        </div>
      )}

      <div>
        <div className="text-[12px] font-bold mb-2" style={{ color: 'var(--navy)' }}>
          What happens next
        </div>
        <ol className="space-y-3 pl-1">
          {[
            { title: 'Within 1 hour', body: `${sellerName} receives the signed agreement.` },
            { title: 'Today', body: 'You’ll get a kickoff email with onboarding details.' },
            { title: 'Day 1', body: 'A short call to align on goals, scope, and timeline.' },
            { title: 'Week 1', body: 'Project work begins with weekly progress updates.' },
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

      <DownloadButton state={download} />
    </div>
  );
}

function DownloadButton({ state }: { state: DownloadState }) {
  const baseClasses =
    'w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 font-bold text-[14px] rounded-md transition-colors';

  if (state.status === 'ready') {
    return (
      <a
        href={state.url}
        target="_blank"
        rel="noopener noreferrer"
        className={baseClasses}
        style={{ background: 'var(--gold)', color: 'var(--navy)' }}
        data-testid="download-signed-pdf"
      >
        <Download size={15} strokeWidth={2.5} />
        Download signed PDF
      </a>
    );
  }

  if (state.status === 'timeout' || state.status === 'error') {
    const msg =
      state.status === 'timeout'
        ? 'Your signed copy is still being prepared. Refresh in a few minutes.'
        : state.message;
    return (
      <div
        className="rounded-md px-3 py-2 text-[12px]"
        style={{
          background: 'var(--gray-100)',
          color: 'var(--fg-muted)',
          border: '1px solid var(--border-default)',
        }}
        role="status"
      >
        {msg}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled
      className={`${baseClasses} cursor-not-allowed opacity-70`}
      style={{ background: 'var(--gray-100)', color: 'var(--fg-muted)' }}
      aria-busy="true"
    >
      <Loader2 size={15} strokeWidth={2.5} className="animate-spin" />
      Preparing your signed copy…
    </button>
  );
}
