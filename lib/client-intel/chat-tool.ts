import type Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { dispatchClientIntelRun } from './dispatch';

export const CREATE_CLIENT_AND_RESEARCH_TOOL: Anthropic.Tool = {
  name: 'create_client_and_research',
  description:
    'Add a brand-new prospect to the user\'s client list and dispatch background research. ' +
    'Call ONLY when the user explicitly names a company they want to send a proposal to or research as a prospect, ' +
    'and the company is not already in their existing clients. Do NOT call for casual mentions, hypotheticals, or competitors. ' +
    'If the company already exists in the user\'s clients, the tool returns status="exists" without creating anything new.',
  input_schema: {
    type: 'object',
    properties: {
      client_name: {
        type: 'string',
        description: 'The full company or prospect name as the user said it. Required.',
      },
      website: {
        type: 'string',
        description: 'A website URL if the user mentioned one. Optional.',
      },
      notes: {
        type: 'string',
        description: 'Any extra context the user provided (industry, size, opportunity, etc.). Optional.',
      },
    },
    required: ['client_name'],
  },
};

export interface ToolInput {
  client_name?: unknown;
  website?: unknown;
  notes?: unknown;
}

export type ToolExecutionResult =
  | { status: 'dispatched'; clientId: string; clientName: string; runId: string }
  | { status: 'exists'; clientId: string; clientName: string }
  | { status: 'error'; error: string };

export interface ToolExecutionContext {
  orgId: string;
  userId: string;
}

export async function executeCreateClientAndResearch(
  supabase: SupabaseClient<Database>,
  ctx: ToolExecutionContext,
  rawInput: ToolInput,
): Promise<ToolExecutionResult> {
  const clientName = typeof rawInput.client_name === 'string' ? rawInput.client_name.trim() : '';
  const website = typeof rawInput.website === 'string' ? rawInput.website.trim() : null;
  const notes = typeof rawInput.notes === 'string' ? rawInput.notes.trim() : null;

  if (!clientName) {
    return { status: 'error', error: 'client_name is required' };
  }
  if (clientName.length > 200) {
    return { status: 'error', error: 'client_name is too long' };
  }

  const { data: existing, error: lookupErr } = await supabase
    .from('clients')
    .select('id, name')
    .eq('org_id', ctx.orgId)
    .ilike('name', clientName)
    .limit(1)
    .maybeSingle();

  if (lookupErr) {
    console.error('[create_client_and_research] lookup failed', lookupErr);
    return { status: 'error', error: 'Failed to look up existing clients' };
  }

  if (existing) {
    return { status: 'exists', clientId: existing.id, clientName: existing.name };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('clients')
    .insert({
      org_id: ctx.orgId,
      name: clientName,
      website_url: website || null,
      notes: notes || null,
      status: 'lead',
    })
    .select('id, name')
    .single();

  if (insertErr || !inserted) {
    console.error('[create_client_and_research] insert client failed', insertErr);
    return { status: 'error', error: 'Failed to create client' };
  }

  const dispatch = await dispatchClientIntelRun(supabase, {
    orgId: ctx.orgId,
    userId: ctx.userId,
    clientId: inserted.id,
  });

  if (!dispatch.ok) {
    return { status: 'error', error: dispatch.error };
  }

  return {
    status: 'dispatched',
    clientId: inserted.id,
    clientName: inserted.name,
    runId: dispatch.runId,
  };
}
