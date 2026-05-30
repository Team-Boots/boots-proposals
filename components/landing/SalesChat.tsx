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

type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

const DEMO_VALUES: ReadonlySet<DemoType> = new Set(['onboarding', 'proposal', 'enterprise']);

const OPENING_DEMO_CARDS: ChatCard[] = [
  { icon: 'sparkles', label: 'Magic Onboarding', value: 'onboarding', color: 'green' },
  { icon: 'zap', label: 'Generate a proposal', value: 'proposal', color: 'blue' },
  { icon: 'briefcase', label: 'Enterprise dashboard', value: 'enterprise', color: 'purple' },
];

interface Props {
  onDemoTrigger: (demo: DemoType) => void;
}

const INITIAL_GREETING =
  "Hey, I'm Boots — I build proposals, contracts, and client briefs for small businesses in about 60 seconds. Pick a demo and I'll run it live, or ask me anything.";

const ROUTE_ACTIONS: Record<string, string> = {
  signup: '/signup',
  signup_free: '/signup',
  see_pricing: '/pricing',
};

const MAX_USER_EXCHANGES = 5;
const SIGNUP_URL = '/signup';
const PRICING_URL = '/pricing';
const CLOSING_MESSAGE = "The best way to see what Boots can do is to try it yourself. Sign up free and watch your Business Brain fill in live — Magic Onboarding takes 2 minutes and 3 proposals a month are on the house.";

export default function SalesChat({ onDemoTrigger }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: INITIAL_GREETING, cards: OPENING_DEMO_CARDS },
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
  }, [input, loading, messages, extractedProfile, onDemoTrigger, addAssistantMessage]);

  function handleCardSelect(msgIndex: number, value: string) {
    // Route actions (e.g. signup CTAs)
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

    // Demo cards trigger the scripted orchestrator replay directly — no Claude call.
    // This is the path the landing page uses to show "agent orchestration in real time"
    // without billing the Anthropic key or hitting an external fetch endpoint.
    if (DEMO_VALUES.has(value as DemoType)) {
      onDemoTrigger(value as DemoType);
      return;
    }

    // All other cards: send the label as a chat message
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

        {/* CTAs — shown after conversation cap */}
        {chatCapped && (
          <div className="flex flex-col items-center gap-3 pt-2 pb-4">
            <a
              href={SIGNUP_URL}
              className="inline-block px-8 py-3 rounded-xl bg-[var(--gold)] text-[var(--navy)] font-bold text-sm hover:bg-[var(--gold-dark)] transition-colors shadow-lg"
            >
              Start Free — See Your Brain Fill In Live
            </a>
            <a
              href={PRICING_URL}
              className="inline-block px-8 py-3 rounded-xl bg-[var(--navy)] text-[var(--gold)] font-bold text-sm border-2 border-[var(--gold)] hover:bg-[var(--gold)] hover:text-[var(--navy)] transition-colors shadow-lg"
            >
              See Pricing
            </a>
          </div>
        )}

      </div>

      {/* Input bar — hidden after conversation cap */}
      {!chatCapped && (
        <div className="px-6 py-4">
          <div className="flex items-center gap-2 rounded-xl px-4 py-2 bg-white/5 border border-white/15 transition-[border-color,box-shadow] focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about Boots..."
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
