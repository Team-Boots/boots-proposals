import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkLimit } from '@/lib/check-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { z } from 'zod';

const clientRowSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  location: z.string().optional().default(''),
  email: z.string().email('Invalid email').optional().or(z.literal('')).default(''),
  phone: z.string().optional().default(''),
  service_category: z.string().optional().default(''),
  status: z.enum(['active', 'lead', 'archived']).optional().default('lead'),
  notes: z.string().optional().default(''),
});

const importSchema = z.object({
  clients: z.array(clientRowSchema).min(1, 'At least one client is required').max(100, 'Maximum 100 clients per import'),
});

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { clients } = parsed.data;

  // Check how many clients the plan allows vs current count
  const limit = await checkLimit(ctx.orgId, 'clients');
  const slotsAvailable = limit.max === Infinity ? Infinity : limit.max - limit.current;

  if (slotsAvailable <= 0) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'clients',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  // Only import up to the available slots
  const toImport = slotsAvailable === Infinity ? clients : clients.slice(0, slotsAvailable);
  const skippedCount = clients.length - toImport.length;

  const supabase = await createSupabaseServer();

  const rows = toImport.map((c) => ({
    org_id: ctx.orgId,
    name: c.name,
    location: c.location,
    email: c.email,
    phone: c.phone,
    service_category: c.service_category,
    notes: c.notes,
    status: c.status,
  }));

  const { data, error } = await supabase
    .from('clients')
    .insert(rows)
    .select();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client.bulk_imported',
    actorScope: 'user',
    resourceType: 'client',
    metadata: {
      imported: data.length,
      skipped: skippedCount,
      total_requested: clients.length,
    },
    request,
  });

  return NextResponse.json({
    imported: data.length,
    skipped: skippedCount,
    skipped_reason: skippedCount > 0 ? `Plan limit reached (${limit.max} clients max)` : null,
  }, { status: 201 });
}
