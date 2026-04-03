'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { BootsAvatarMark } from '@/components/BootsLogo';

interface StrategyOutput {
  positioning: string;
  key_themes: string[];
  pricing_strategy: string;
  risks_to_address: string[];
  tone: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface StrategyCopilotChatProps {
  strategyOutput: StrategyOutput;
  clientName: string;
  proposalId: string;
  onApproved: () => void;
}

function stripMarkdown(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
}

export default function StrategyCopilotChat({
  strategyOutput,
  clientName,
  proposalId,
  onApproved,
}: StrategyCopilotChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [approved, setApproved] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const initializedRef = useRef(false);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Fetch initial strategy presentation from Claude on mount
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    async function fetchGreeting() {
      setLoading(true);
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: `Present the strategy for ${clientName} and ask for my approval.` }],
            context: {
              mode: 'strategy_review',
              strategy: strategyOutput,
              clientName,
            },
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setMessages([
            { role: 'assistant', content: data.message || 'Here\'s the strategy I came up with.' },
          ]);
        } else {
          setMessages([
            { role: 'assistant', content: `I've locked in a strategy for ${clientName}: ${strategyOutput.positioning}. Leading with a ${strategyOutput.tone} tone and ${strategyOutput.pricing_strategy} pricing. Sound good?` },
          ]);
        }
      } catch {
        // Fallback to static presentation if chat fails
        setMessages([
          { role: 'assistant', content: `Here's what I'm thinking for ${clientName}: ${strategyOutput.positioning}. Key themes: ${strategyOutput.key_themes.join(', ')}. ${strategyOutput.tone} tone, ${strategyOutput.pricing_strategy} pricing. Want me to go with this or adjust?` },
        ]);
      } finally {
        setLoading(false);
      }
    }

    fetchGreeting();
  }, [clientName, strategyOutput]);

  const sendMessage = useCallback(async (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText || loading || approved) return;

    const userMsg: ChatMessage = { role: 'user', content: messageText };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
          context: {
            mode: 'strategy_review',
            strategy: strategyOutput,
            clientName,
          },
        }),
      });

      if (!res.ok) throw new Error('Chat request failed');

      const data = await res.json();
      const assistantMsg: ChatMessage = { role: 'assistant', content: data.message || '' };
      setMessages(prev => [...prev, assistantMsg]);

      // Check if Claude approved the strategy
      if (data.action === 'approve_strategy' && data.extracted?.approved_strategy) {
        setApproved(true);
        // Call approve-strategy endpoint to resume pipeline
        try {
          const approveRes = await fetch('/api/brain/approve-strategy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              proposal_id: proposalId,
              approved_strategy: data.extracted.approved_strategy,
            }),
          });
          if (approveRes.ok) {
            onApproved();
          }
        } catch {
          // Strategy approval API failed — user will see the chat still
        }
      }
    } catch {
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Something went wrong. Try sending that again.' },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, approved, messages, strategyOutput, clientName, proposalId, onApproved]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <BootsAvatarMark size={32} />
            )}
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[var(--navy)] text-white rounded-br-md'
                  : 'bg-gray-100 text-gray-900 rounded-bl-md'
              }`}
            >
              {stripMarkdown(msg.content)}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <BootsAvatarMark size={32} />
            <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick approve buttons (shown after first assistant message, before approval) */}
      {messages.length > 0 && !approved && !loading && (
        <div className="px-5 py-2 flex gap-2">
          <button
            onClick={() => sendMessage('Looks good — go ahead and write the proposal.')}
            className="text-xs px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-medium hover:bg-emerald-100 transition-colors"
          >
            Approve strategy
          </button>
          <button
            onClick={() => inputRef.current?.focus()}
            className="text-xs px-3.5 py-1.5 rounded-full bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 transition-colors"
          >
            Suggest changes
          </button>
        </div>
      )}

      {/* Approved state */}
      {approved && (
        <div className="px-5 py-3 bg-emerald-50 border-t border-emerald-100">
          <p className="text-sm text-emerald-700 font-medium">Strategy approved — writing your proposal now.</p>
        </div>
      )}

      {/* Input bar */}
      {!approved && (
        <div className="px-5 py-3 border-t border-gray-200">
          <div className="flex items-end gap-2 rounded-xl px-4 py-2 border bg-gray-50 border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 96) + 'px';
              }}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Tell Boots how to adjust the strategy..."
              disabled={loading}
              className="flex-1 bg-transparent text-sm outline-none resize-none text-gray-900 placeholder-gray-400"
              style={{ height: 'auto', maxHeight: '96px', overflowY: 'auto' }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="p-2 rounded-lg bg-[var(--gold)] text-[var(--navy)] disabled:opacity-40 hover:bg-[var(--gold-dark)] transition-colors shrink-0"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
