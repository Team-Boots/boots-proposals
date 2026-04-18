import type { RawItem } from './types';

interface GmailMessage {
  id: string;
  from?: string;
  to?: string;
  subject?: string;
  internalDate?: string;
  body_text?: string;
}

interface GmailThread {
  id: string;
  threadId?: string;
  snippet?: string;
  messages?: GmailMessage[];
}

export function normalizeGmailThread(item: RawItem): string {
  const thread = item.payload as unknown as GmailThread;
  const parts: string[] = [];
  if (thread.snippet) parts.push(thread.snippet);
  for (const msg of thread.messages ?? []) {
    const msgParts = [
      msg.subject,
      msg.from ? `from: ${msg.from}` : null,
      msg.body_text?.slice(0, 1000),
    ].filter(Boolean);
    parts.push(msgParts.join(' | '));
  }
  return parts.join('\n---\n');
}

export const GMAIL_METHODS = ['threads'] as const;
