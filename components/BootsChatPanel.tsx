// components/BootsChatPanel.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, X, Upload, ClipboardList, Minimize2 } from 'lucide-react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import BootsSummaryCard, { type ExtractedData } from './BootsSummaryCard';

const BOOTS_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg';

const PROJECT_TYPE_LABELS: Record<string, string> = {
  web_app: 'Web Application', mobile_app: 'Mobile App', ai_automation: 'AI & Automation',
  marketing: 'Marketing Campaign', consulting: 'Consulting', design: 'Design Project', other: 'Other',
};
const BUDGET_LABELS: Record<string, string> = {
  under_5k: 'Under $5K', '5k_15k': '$5K - $15K', '15k_50k': '$15K - $50K', over_50k: '$50K+',
};
const TIMELINE_LABELS: Record<string, string> = {
  under_1_month: 'Under 1 month', '1_3_months': '1 - 3 months', '3_6_months': '3 - 6 months', over_6_months: '6+ months',
};

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  mode: 'builder' | 'support';
  documentType?: 'proposal' | 'contract' | null;
  onGenerate?: (compiledNotes: string, projectType: string) => void;
  onSwitchToUpload?: () => void;
  onSwitchToNotes?: () => void;
  onClose?: () => void;
  inline?: boolean;
}

function compileNotesFromExtracted(extracted: ExtractedData, documentType: string): string {
  const lines: string[] = [];
  if (extracted.clientName) lines.push('CLIENT: ' + extracted.clientName);
  if (documentType === 'proposal') {
    if (extracted.projectType) lines.push('PROJECT TYPE: ' + (PROJECT_TYPE_LABELS[extracted.projectType] || extracted.projectType));
    if (extracted.description) lines.push('DESCRIPTION: ' + extracted.description);
    if (extracted.services?.length) lines.push('SERVICES: ' + extracted.services.join(', '));
    if (extracted.budget) lines.push('BUDGET RANGE: ' + (BUDGET_LABELS[extracted.budget] || extracted.budget));
    if (extracted.timeline) lines.push('TIMELINE: ' + (TIMELINE_LABELS[extracted.timeline] || extracted.timeline));
  } else {
    if (extracted.projectName) lines.push('PROJECT: ' + extracted.projectName);
    if (extracted.scopeDescription || extracted.description) lines.push('SCOPE: ' + (extracted.scopeDescription || extracted.description));
    if (extracted.deliverables?.length) lines.push('DELIVERABLES: ' + extracted.deliverables.join(', '));
    if (extracted.paymentTerms) lines.push('PAYMENT TERMS: ' + extracted.paymentTerms);
    if (extracted.timeline) lines.push('TIMELINE: ' + extracted.timeline);
  }
  return lines.join('\n');
}

export default function BootsChatPanel({ mode, documentType, onGenerate, onSwitchToUpload, onSwitchToNotes, onClose, inline }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const greeting = mode === 'builder'
      ? `Hey! I'm Boots. Let's build ${documentType === 'contract' ? 'a contract' : 'a proposal'} together. Tell me about the project — or just drop in whatever details you have and I'll take it from there.`
      : "Hey! I'm Boots. How can I help you today? Ask me anything about proposals, contracts, or how to use the system.";
    setMessages([{ role: 'assistant', content: greeting }]);
  }, [mode, documentType]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          context: { mode, documentType: documentType || null },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Chat failed' }));
        toast.error(err.error || 'Something went wrong');
        setLoading(false);
        return;
      }

      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);

      if (data.extracted) {
        setExtracted((prev) => {
          const merged = { ...prev };
          for (const [key, value] of Object.entries(data.extracted)) {
            if (value !== null && value !== undefined) {
              (merged as Record<string, unknown>)[key] = value;
            }
          }
          return merged;
        });
      }

      if (data.action === 'generate' && onGenerate) {
        const finalExtracted = { ...extracted, ...(data.extracted || {}) };
        const notes = compileNotesFromExtracted(finalExtracted, documentType || 'proposal');
        const projectType = finalExtracted.projectType || 'other';
        onGenerate(notes, projectType);
      }
    } catch {
      toast.error('Failed to send message');
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, mode, documentType, extracted, onGenerate]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const containerClass = inline
    ? 'flex flex-col w-full max-w-2xl mx-auto'
    : 'flex flex-col w-full h-full';

  return (
    <div className={containerClass}>
      {!inline && onClose && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Image src={BOOTS_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
            <div>
              <span className="font-semibold text-sm text-gray-900">Boots</span>
              <span className="text-xs text-gray-500 ml-2">
                {mode === 'builder' ? `Building ${documentType || 'proposal'}` : 'Support'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            {inline ? <Minimize2 size={18} /> : <X size={18} />}
          </button>
        </div>
      )}

      {mode === 'builder' && (
        <div className="px-4 pt-3">
          <BootsSummaryCard extracted={extracted} documentType={documentType || 'proposal'} />
        </div>
      )}

      <div className={`flex-1 overflow-y-auto px-4 py-4 space-y-4 ${inline ? 'min-h-[300px] max-h-[500px]' : ''}`}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full flex-shrink-0 mt-0.5" />
            )}
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[var(--navy)] text-white rounded-br-md'
                  : 'bg-gray-100 text-gray-900 rounded-bl-md'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full flex-shrink-0 mt-0.5" />
            <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {mode === 'builder' && messages.length <= 1 && (onSwitchToUpload || onSwitchToNotes) && (
        <div className="px-4 pb-2 flex gap-2">
          {onSwitchToUpload && (
            <button
              onClick={onSwitchToUpload}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <Upload size={12} /> Upload PDF
            </button>
          )}
          {onSwitchToNotes && (
            <button
              onClick={onSwitchToNotes}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <ClipboardList size={12} /> Paste notes
            </button>
          )}
        </div>
      )}

      <div className="px-4 py-3 border-t border-gray-200">
        <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === 'builder' ? 'Describe your project...' : 'Ask Boots anything...'}
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--gold)] text-[var(--navy)] disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
