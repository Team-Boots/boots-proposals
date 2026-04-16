import { describe, it, expect } from 'vitest';
import { normalizeGmailThread } from '../../../src/integrations/gmail';
import type { RawItem } from '../../../src/integrations/types';

describe('Gmail field mapping', () => {
  it('normalizes a thread with multiple messages', () => {
    const item: RawItem = {
      externalId: 'gmail-701',
      documentType: 'gmail.thread',
      normalizedText: '',
      payload: {
        id: 'gmail-701',
        snippet: 'Thanks for the proposal',
        messages: [
          {
            id: 'msg-1',
            subject: 'Re: Proposal',
            from: 'jane@acme.com',
            body_text: 'Looks great!',
          },
          {
            id: 'msg-2',
            subject: 'Re: Proposal',
            from: 'damara@boots.ai',
            body_text: 'Glad you liked it.',
          },
        ],
      },
    };
    const text = normalizeGmailThread(item);
    expect(text).toContain('Thanks for the proposal');
    expect(text).toContain('jane@acme.com');
    expect(text).toContain('Looks great!');
  });

  it('handles thread with no messages', () => {
    const item: RawItem = {
      externalId: 'gmail-703',
      documentType: 'gmail.thread',
      normalizedText: '',
      payload: {
        id: 'gmail-703',
        snippet: 'Quick check-in',
        messages: [],
      },
    };
    const text = normalizeGmailThread(item);
    expect(text).toContain('Quick check-in');
  });
});
