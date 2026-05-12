// One-shot backfill for the `proposals.sections` JSONB column introduced in
// Phase 3 of the section-registry redesign (`supabase/migrations/
// 20260515000000_add_proposals_sections_array.sql`).
//
// Why this exists. Phase 3 added the column nullable + dual-write on PUT, but
// did not touch historical rows. Until those rows get a fresh save, their
// `sections` value is NULL. Phase 4 flips the read path off the legacy
// columns — that flip is unsafe while any row is still NULL. This script
// closes the gap.
//
// How it runs. It is idempotent: it only touches rows where `sections IS NULL`,
// derives the array via the canonical `recordToSections()` helper (single
// source of truth — never reimplement the legacy → array mapping here), and
// updates each row in a small batched loop using the service-role key.
//
// Side effect to be aware of. `public.proposals` has a BEFORE UPDATE trigger
// (`proposals_updated_at` → `update_updated_at`) that unconditionally sets
// `updated_at = NOW()`. Every backfilled row therefore gets its `updated_at`
// bumped to the moment of the run. The proposals list at /proposals will
// briefly show every backfilled row as "just updated"; that self-corrects
// the moment the user touches any row through the normal edit path. The
// only way to skip this would be `ALTER TABLE ... DISABLE TRIGGER` either
// side of the run, which requires raw DDL the supabase-js client cannot
// execute.
//
// How to invoke (Damara runs this in her terminal):
//   npx tsx --env-file=.env.local scripts/backfill-proposal-sections.ts
//
// What to watch for. The script prints a header counting how many rows it is
// about to touch, then a single line per row, and a trailing summary. Re-run
// it after the next deploy of the worker / brain dual-write coverage to mop
// up any rows newly created with NULL sections in the meantime.

import { createClient } from '@supabase/supabase-js';

import {
  recordToSections,
  type SectionSourceRow,
} from '../lib/sections/registry';

interface BackfillRow extends SectionSourceRow {
  id: string;
}

const NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    '[backfill] Missing env. Need NEXT_PUBLIC_SUPABASE_URL and ' +
      'SUPABASE_SERVICE_ROLE_KEY. Run with --env-file=.env.local.',
  );
  process.exit(1);
}

const supabase = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);

const BATCH_SIZE = 100;

async function main() {
  const { data: rows, error, count } = await supabase
    .from('proposals')
    .select(
      'id, executive_summary, problem_section, features, architecture, ' +
        'tech_stack, timeline, pricing, about_section, next_steps, ' +
        'comparison, sections_included, template_labels',
      { count: 'exact' },
    )
    .is('sections', null)
    .limit(BATCH_SIZE)
    .returns<BackfillRow[]>();

  if (error) {
    console.error('[backfill] Failed to fetch NULL rows:', error.message);
    process.exit(1);
  }

  const total = count ?? rows?.length ?? 0;
  console.log(`[backfill] ${total} rows have sections = NULL. Starting.`);

  if (!rows || rows.length === 0) {
    console.log('[backfill] Nothing to do.');
    return;
  }

  let succeeded = 0;
  let failed = 0;
  for (const row of rows) {
    const sections = recordToSections(row);
    const { error: updateErr } = await supabase
      .from('proposals')
      .update({ sections })
      .eq('id', row.id)
      .is('sections', null); // belt-and-suspenders: skip rows another process just filled
    if (updateErr) {
      failed += 1;
      console.error(`[backfill] ${row.id} FAILED: ${updateErr.message}`);
      continue;
    }
    succeeded += 1;
    console.log(`[backfill] ${row.id} -> ${sections.length} sections`);
  }

  console.log(
    `[backfill] Done. succeeded=${succeeded} failed=${failed} total_scanned=${rows.length}`,
  );

  if (total > rows.length) {
    console.log(
      `[backfill] Note: ${total - rows.length} additional NULL rows remain ` +
        `beyond this batch of ${BATCH_SIZE}. Re-run the script to continue.`,
    );
  }
}

main().catch((err) => {
  console.error('[backfill] Unhandled error:', err);
  process.exit(1);
});
