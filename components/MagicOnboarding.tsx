'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import { createBrowserClient } from '@/lib/supabase';
import { Globe, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { BRAND } from '@/config/brand';
import BootsLogo from '@/components/BootsLogo';

interface ExtractedService {
  name: string;
  description: string;
  target_audience: string;
}

interface CompanyProfile {
  company_name: string;
  tone_of_voice: string;
  primary_services: ExtractedService[];
  differentiator: string;
}

interface MagicOnboardingProps {
  orgId: string;
  orgName?: string;
  onComplete: () => void;
}

type Status = 'idle' | 'working' | 'review' | 'saving';

const SCAN_TIMEOUT_MS = 120_000; // 2 minutes

const LogLine = memo(function LogLine({ step }: { step: string }): React.JSX.Element {
  return (
    <div className="flex items-start gap-2">
      <span className="text-emerald-400 shrink-0">›</span>
      <span className="text-emerald-300/80">{step}</span>
    </div>
  );
});

export default function MagicOnboarding({ orgId, onComplete }: MagicOnboardingProps) {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [logs, setLogs] = useState<{ id: string; step: string }[]>([]);
  const [editedProfile, setEditedProfile] = useState<CompanyProfile | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stable browser client — avoids creating a new one on every render
  const supabase = useMemo(() => createBrowserClient(), []);

  // On mount: check if a company_profile already exists (e.g. scan completed before Realtime connected)
  useEffect(() => {
    if (!orgId) return;
    async function checkExistingProfile() {
      const { data } = await supabase
        .from('org_brain')
        .select('content_text')
        .eq('org_id', orgId)
        .eq('content_type', 'company_profile')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.content_text) {
        try {
          const parsed: CompanyProfile =
            typeof data.content_text === 'string'
              ? JSON.parse(data.content_text)
              : (data.content_text as unknown as CompanyProfile);
          setEditedProfile(JSON.parse(JSON.stringify(parsed)));
          setStatus('review');
        } catch {
          // No valid profile yet, stay in idle
        }
      }
    }
    checkExistingProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  // Auto-scroll the live log feed
  useEffect(() => {
    if (bottomRef.current && typeof bottomRef.current.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [logs]);

  // Realtime subscriptions — only active while scan is in progress
  useEffect(() => {
    if (status !== 'working') return;

    // agent_runs → live log messages
    const runChannel = supabase
      .channel(`onboarding-runs-${orgId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'agent_runs',
          filter: `org_id=eq.${orgId}`,
        },
        (payload) => {
          const run = payload.new as { id: string; current_step?: string; status?: string };
          if (run.current_step) {
            setLogs((prev) => [...prev, { id: run.id, step: run.current_step as string }]);
          }
          if (run.status === 'error' || run.status === 'failed') {
            setErrorMsg(run.current_step ?? 'Scan failed. Please try again.');
            setStatus('idle');
          }
        }
      )
      .subscribe();

    // org_brain → extracted company profile arrives here
    const brainChannel = supabase
      .channel(`onboarding-brain-${orgId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'org_brain',
          filter: `org_id=eq.${orgId}`,
        },
        (payload) => {
          const entry = payload.new as { content_type: string; content_text: string };
          if (entry.content_type === 'company_profile') {
            try {
              const parsed: CompanyProfile =
                typeof entry.content_text === 'string'
                  ? JSON.parse(entry.content_text)
                  : (entry.content_text as unknown as CompanyProfile);
              setEditedProfile(JSON.parse(JSON.stringify(parsed)));
              setStatus('review');
            } catch {
              setErrorMsg('Could not parse extracted profile. Please try again.');
              setStatus('idle');
            }
          }
        }
      )
      .subscribe();

    // Polling fallback — in case Realtime INSERT fires before subscription is established
    const pollInterval = setInterval(async () => {
      const { data } = await supabase
        .from('org_brain')
        .select('content_text')
        .eq('org_id', orgId)
        .eq('content_type', 'company_profile')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.content_text) {
        try {
          const parsed: CompanyProfile =
            typeof data.content_text === 'string'
              ? JSON.parse(data.content_text)
              : (data.content_text as unknown as CompanyProfile);
          setEditedProfile(JSON.parse(JSON.stringify(parsed)));
          setStatus('review');
        } catch {
          // Not parseable yet, keep polling
        }
      }
    }, 3000);

    return () => {
      clearInterval(pollInterval);
      supabase.removeChannel(runChannel);
      supabase.removeChannel(brainChannel);
    };
  }, [status, orgId, supabase]);

  // Timeout: if 'working' for too long, reset to idle with an error
  useEffect(() => {
    if (status === 'working') {
      timeoutRef.current = setTimeout(() => {
        setStatus('idle');
        setErrorMsg('Scan timed out. The brain service may be busy — try again or skip to set up manually.');
      }, SCAN_TIMEOUT_MS);
    }
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [status]);

  const handleCancel = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setStatus('idle');
    setLogs([]);
    setErrorMsg('');
  }, []);

  const startMagicOnboarding = useCallback(async () => {
    if (!url.trim()) return;
    setErrorMsg('');
    setStatus('working');
    setLogs([{ id: 'init', step: `Initializing scan of ${url}...` }]);

    const res = await fetch('/api/brain/onboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.trim() }),
    }).catch(() => null);

    if (!res || !res.ok) {
      setErrorMsg('Failed to start scan. Please try again.');
      setStatus('idle');
    }
  }, [url]);

  const handleSave = useCallback(async () => {
    if (!editedProfile) return;
    setStatus('saving');
    try {
      // Save tone + differentiator as a voice entry
      await fetch('/api/settings/brain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content_type: 'voice',
          content_text: `Company: ${editedProfile.company_name}. Tone: ${editedProfile.tone_of_voice}. ${editedProfile.differentiator}`,
        }),
      });

      // Save each extracted service
      for (const service of editedProfile.primary_services) {
        await fetch('/api/settings/brain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content_type: 'service',
            content_text: `${service.name}: ${service.description} Target audience: ${service.target_audience}`,
          }),
        });
      }

      // Mark onboarding complete
      await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed_onboarding: true }),
      });

      onComplete();
    } catch {
      setErrorMsg('Failed to save. Please try again.');
      setStatus('review');
    }
  }, [editedProfile, onComplete]);

  const handleSkip = useCallback(async () => {
    await fetch('/api/org', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed_onboarding: true }),
    });
    onComplete();
  }, [onComplete]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--navy)' }}>
      <div className="max-w-lg w-full mx-4">
        {/* Logo */}
        <div className="text-center mb-8">
          <BootsLogo size="xl" variant="light" />
          <p className="text-white/40 text-xs font-semibold tracking-widest uppercase">
            {BRAND.companyShort}
          </p>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-300">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Idle: URL input */}
        {status === 'idle' && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
            <h1 className="text-2xl font-bold text-white mb-2">
              Let&apos;s build your Business Brain
            </h1>
            <p className="text-white/50 text-sm mb-6 leading-relaxed">
              Enter your website URL. Boots will read it, extract your services, and learn your
              tone of voice in about 30 seconds.
            </p>
            <div className="flex gap-2 mb-4">
              <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/15 rounded-xl px-3">
                <Globe size={14} className="text-white/30 shrink-0" />
                <input
                  type="url"
                  placeholder="https://your-company.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && startMagicOnboarding()}
                  className="flex-1 bg-transparent py-3 text-sm text-white placeholder:text-white/30 focus:outline-none"
                />
              </div>
              <button
                onClick={startMagicOnboarding}
                disabled={!url.trim()}
                className="px-5 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold)]/90 transition-colors disabled:opacity-40"
              >
                Scan
              </button>
            </div>
            <button
              onClick={handleSkip}
              className="w-full py-2 text-xs text-white/30 hover:text-white/60 transition-colors"
              data-testid="skip-btn"
            >
              Skip — I&apos;ll set up manually
            </button>
          </div>
        )}

        {/* Working: live agent log */}
        {status === 'working' && (
          <div className="bg-[#0d1117] border border-white/10 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Loader2 size={14} className="text-[var(--gold)] animate-spin" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-widest">
                  Boots Onboarding Agent
                </span>
              </div>
              <button
                onClick={handleCancel}
                className="text-xs text-white/30 hover:text-white/60 transition-colors"
              >
                Cancel
              </button>
            </div>
            <div className="space-y-2 font-mono text-sm max-h-64 overflow-y-auto">
              {logs.map((log, i) => (
                <LogLine key={`${log.id}-${i}`} step={log.step} />
              ))}
              <div ref={bottomRef} />
            </div>
          </div>
        )}

        {/* Review: edit extracted profile */}
        {(status === 'review' || status === 'saving') && editedProfile && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8 space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 size={16} className="text-emerald-400" />
                <h2 className="text-lg font-bold text-white">Scan complete!</h2>
              </div>
              <p className="text-white/40 text-sm">
                Review what Boots extracted. Edit anything that isn&apos;t right.
              </p>
            </div>

            {/* Company Name */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1.5">
                Company Name
              </label>
              <input
                value={editedProfile.company_name}
                onChange={(e) =>
                  setEditedProfile((p) => (p ? { ...p, company_name: e.target.value } : p))
                }
                className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[var(--gold)]/50"
              />
            </div>

            {/* Tone of Voice */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1.5">
                Tone of Voice
              </label>
              <input
                value={editedProfile.tone_of_voice}
                onChange={(e) =>
                  setEditedProfile((p) => (p ? { ...p, tone_of_voice: e.target.value } : p))
                }
                className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[var(--gold)]/50"
              />
              <p className="text-xs text-white/25 mt-1">e.g. Professional, witty, direct</p>
            </div>

            {/* Services */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wider">
                Top Services Extracted
              </label>
              {editedProfile.primary_services.map((service, i) => (
                <div
                  key={i}
                  className="border border-white/10 rounded-xl p-4 space-y-2"
                  style={{ background: 'rgba(255,255,255,0.03)' }}
                >
                  <input
                    value={service.name}
                    onChange={(e) => {
                      const services = [...editedProfile.primary_services];
                      services[i] = { ...services[i], name: e.target.value };
                      setEditedProfile((p) => (p ? { ...p, primary_services: services } : p));
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-semibold focus:outline-none focus:border-[var(--gold)]/50"
                    placeholder="Service name"
                  />
                  <textarea
                    value={service.description}
                    onChange={(e) => {
                      const services = [...editedProfile.primary_services];
                      services[i] = { ...services[i], description: e.target.value };
                      setEditedProfile((p) => (p ? { ...p, primary_services: services } : p));
                    }}
                    rows={2}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white/70 text-xs resize-none focus:outline-none focus:border-[var(--gold)]/50"
                    placeholder="Service description"
                  />
                  <input
                    value={service.target_audience}
                    onChange={(e) => {
                      const services = [...editedProfile.primary_services];
                      services[i] = { ...services[i], target_audience: e.target.value };
                      setEditedProfile((p) => (p ? { ...p, primary_services: services } : p));
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white/50 text-xs focus:outline-none focus:border-[var(--gold)]/50"
                    placeholder="Target audience"
                  />
                </div>
              ))}
            </div>

            <button
              onClick={handleSave}
              disabled={status === 'saving'}
              className="w-full py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl text-sm hover:bg-[var(--gold)]/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {status === 'saving' ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Saving to Brain...
                </>
              ) : (
                'Looks Good — Save to Brain'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
