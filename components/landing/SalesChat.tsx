'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send } from 'lucide-react';
import BootsChatCards, { type ChatCard } from '../BootsChatCards';
import { BootsAvatarMark } from '../BootsLogo';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  cards?: ChatCard[];
  cardSelection?: string;
}

interface ChatApiResponse {
  message: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: ChatCard[] | null;
  demoTrigger: string | null;
  leadCaptured: { name: string; email: string } | null;
}

interface ScanApiResponse {
  profile: Record<string, unknown>;
}

type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

interface Props {
  onDemoTrigger: (demo: DemoType) => void;
}

const INITIAL_GREETING =
  "Hey! I'm Boots. I build proposals, contracts, and client intelligence for small businesses in about 60 seconds. Want to see something cool? Drop your website URL and I'll show you what I can do.";

const ROUTE_ACTIONS: Record<string, string> = {
  signup: '/signup',
  signup_free: '/signup',
  see_pricing: '/pricing',
};

const MAX_USER_EXCHANGES = 5;
const SIGNUP_URL = 'https://agentboots.ai/signup';
const CALENDAR_URL = 'https://calendar.app.google/PfTBMouEBSmeRJLP9';
const CLOSING_MESSAGE = "I could talk shop all day, but the best way to see what Boots can do is to try it yourself. Your first 3 proposals are free — no credit card needed.";

export default function SalesChat({ onDemoTrigger }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: INITIAL_GREETING },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [extractedProfile, setExtractedProfile] = useState<Record<string, unknown> | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem('boots_presignup_profile');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const [chatCapped, setChatCapped] = useState(false);
  const [leadCaptured, setLeadCaptured] = useState(false);

  // Persist extracted profile to localStorage
  useEffect(() => {
    if (extractedProfile) {
      try {
        localStorage.setItem('boots_presignup_profile', JSON.stringify(extractedProfile));
      } catch { /* storage full or unavailable */ }
    }
  }, [extractedProfile]);

  // Auto-scroll on new messages — use scrollTop to avoid page-level CLS
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Focus input after loading completes
  useEffect(() => {
    if (!loading) inputRef.current?.focus();
  }, [loading]);

  function mergeProfile(data: Record<string, unknown>) {
    setExtractedProfile((prev) => {
      const merged = { ...prev, ...data };
      return merged;
    });
  }

  const addAssistantMessage = useCallback((content: string, cards?: ChatCard[]) => {
    const msg: ChatMessage = { role: 'assistant', content };
    if (cards) msg.cards = cards;
    setMessages((prev) => [...prev, msg]);
  }, []);

  const scanWebsite = useCallback(async (url: string): Promise<Record<string, unknown> | null> => {
    try {
      const res = await fetch('/api/public/scan-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: 'Scan failed' }));
        addAssistantMessage(errData.error || 'I had trouble scanning that site. Could you double-check the URL?');
        return null;
      }

      const data: ScanApiResponse = await res.json();
      return data.profile;
    } catch {
      addAssistantMessage("I couldn't reach that website. Want to try a different URL?");
      return null;
    }
  }, [addAssistantMessage]);

  const sendMessage = useCallback(async (overrideText?: string) => {
    const text = overrideText || input.trim();
    if (!text || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    if (!overrideText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.map((m) => ({ role: m.role, content: m.content })),
          extractedProfile: extractedProfile || undefined,
        }),
      });

      if (!res.ok) {
        if (res.status === 429) {
          addAssistantMessage("I'm getting a lot of visitors right now! Give me a moment and try again.");
        } else {
          addAssistantMessage('Something went wrong on my end. Try again?');
        }
        setLoading(false);
        return;
      }

      const data: ChatApiResponse = await res.json();

      // Build assistant message
      const assistantMsg: ChatMessage = { role: 'assistant', content: data.message };
      if (data.cards) assistantMsg.cards = data.cards;
      setMessages((prev) => [...prev, assistantMsg]);

      // Merge extracted data
      if (data.extracted) {
        mergeProfile(data.extracted);
      }

      // Handle demo trigger
      if (data.demoTrigger) {
        onDemoTrigger(data.demoTrigger as DemoType);
      }

      // Lead capture — POST to leads endpoint (fire-and-forget)
      if (data.leadCaptured && extractedProfile) {
        fetch('/api/public/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: data.leadCaptured.name,
            email: data.leadCaptured.email,
            website_url: (extractedProfile as Record<string, string>).website_url || null,
            profile: extractedProfile,
          }),
        }).catch(() => {
          // Lead capture failure is silent to the visitor
        });
        setLeadCaptured(true);
      }

      // Count user messages and cap conversation
      const userMsgCount = updatedMessages.filter((m) => m.role === 'user').length;
      if (userMsgCount >= MAX_USER_EXCHANGES) {
        // Add closing CTA after this response
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: CLOSING_MESSAGE },
        ]);
        setChatCapped(true);
        setLoading(false);
        return;
      }

      // Handle actions
      if (data.action === 'scan_url') {
        // Extract URL from the user's message
        const urlMatch = text.match(/https?:\/\/[^\s]+/i) || text.match(/[a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s]*/);
        const url = urlMatch ? urlMatch[0] : text;

        setLoading(true);
        const profile = await scanWebsite(url);

        if (profile) {
          mergeProfile(profile as Record<string, unknown>);
          onDemoTrigger('onboarding');

          // Send a clean summary back to chat so Boots can react
          const p = profile as Record<string, string | string[]>;
          const name = p.companyName || 'your business';
          const industry = p.industry || '';
          const services = Array.isArray(p.services) ? p.services.join(', ') : '';
          const summary = `[Website scan complete] ${name}${industry ? ` — ${industry}` : ''}. Services: ${services || 'detected from site'}.`;
          const profileMsg: ChatMessage = { role: 'user', content: summary };
          const followupMessages = [...updatedMessages, assistantMsg, profileMsg];
          setMessages((prev) => [...prev, profileMsg]);

          // Get Boots' reaction to the scan
          try {
            const followupRes = await fetch('/api/public/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                messages: followupMessages.map((m) => ({ role: m.role, content: m.content })),
                extractedProfile: { ...extractedProfile, ...profile },
              }),
            });

            if (followupRes.ok) {
              const followupData: ChatApiResponse = await followupRes.json();
              const reactionMsg: ChatMessage = { role: 'assistant', content: followupData.message };
              if (followupData.cards) reactionMsg.cards = followupData.cards;
              setMessages((prev) => [...prev, reactionMsg]);

              if (followupData.extracted) mergeProfile(followupData.extracted);
              if (followupData.demoTrigger) onDemoTrigger(followupData.demoTrigger as DemoType);
            }
          } catch {
            // Scan succeeded but follow-up chat failed — not critical
          }
        }
      }

      if (data.action === 'route') {
        // The extracted data should contain a destination
        const destination = (data.extracted as Record<string, unknown>)?.destination as string;
        if (destination) {
          window.location.href = destination;
        }
      }
    } catch {
      addAssistantMessage('Something went wrong on my end. Try again?');
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, extractedProfile, onDemoTrigger, scanWebsite, addAssistantMessage]);

  function handleCardSelect(msgIndex: number, value: string) {
    // Check for route actions
    if (ROUTE_ACTIONS[value]) {
      window.location.href = ROUTE_ACTIONS[value];
      return;
    }

    // Mark card as selected
    setMessages((prev) =>
      prev.map((msg, i) =>
        i === msgIndex && msg.cards ? { ...msg, cardSelection: value } : msg
      )
    );

    // Send the card label as a message
    const msg = messages[msgIndex];
    const card = msg?.cards?.find((c) => c.value === value);
    const label = card?.label || value;
    sendMessage(label);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div data-testid="sales-chat" className="flex flex-col h-full bg-[var(--navy)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-white/10">
        <BootsAvatarMark size={36} />
        <div>
          <div className="text-white font-semibold text-sm">Boots</div>
          <div className="text-white/40 text-xs">AI Business Operations</div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {messages.map((msg, i) => (
          <div key={i}>
            <div className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && <BootsAvatarMark size={32} />}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[var(--gold)] text-[var(--navy)] rounded-br-md font-medium'
                    : 'bg-white/10 text-white rounded-bl-md'
                }`}
              >
                {msg.content}
              </div>
            </div>

            {/* Cards */}
            {msg.role === 'assistant' && msg.cards && (
              <div className="ml-11 mt-3 mb-2">
                <BootsChatCards
                  cards={msg.cards}
                  columns={msg.cards.length > 6 ? 4 : 3}
                  onSelect={(value) => handleCardSelect(i, value)}
                  selected={msg.cardSelection}
                  disabled={!!msg.cardSelection}
                />
              </div>
            )}
          </div>
        ))}

        {/* Loading indicator — 3 bouncing dots */}
        {loading && (
          <div className="flex gap-3 justify-start">
            <BootsAvatarMark size={32} />
            <div className="rounded-2xl rounded-bl-md px-4 py-3 bg-white/10">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:0ms]" />
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:150ms]" />
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        {/* CTAs — shown after lead capture or conversation cap */}
        {(leadCaptured || chatCapped) && (
          <div className="flex flex-col items-center gap-3 pt-2 pb-4">
            <a
              href={CALENDAR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-8 py-3 rounded-xl bg-[var(--navy)] text-[var(--gold)] font-bold text-sm border-2 border-[var(--gold)] hover:bg-[var(--gold)] hover:text-[var(--navy)] transition-colors shadow-lg"
            >
              Book a Free Consult
            </a>
            <a
              href={SIGNUP_URL}
              className="inline-block px-8 py-3 rounded-xl bg-[var(--gold)] text-[var(--navy)] font-bold text-sm hover:bg-[var(--gold-dark)] transition-colors shadow-lg"
            >
              Start Free — Build Your First Proposal
            </a>
          </div>
        )}

      </div>

      {/* Input bar — hidden after conversation cap */}
      {!chatCapped && (
        <div className="px-6 py-4">
          <div className="flex items-center gap-2 rounded-xl px-4 py-2 bg-white/5 border border-white/15 transition-all focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything or paste your website URL..."
              disabled={loading}
              className="flex-1 bg-transparent text-sm text-white placeholder-white/30 outline-none"
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--gold)] text-[var(--navy)] disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
