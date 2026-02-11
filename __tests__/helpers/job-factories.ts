let counter = 0;
function uniqueId() {
  return `test-${++counter}-${Date.now()}`;
}

/** Minimal valid generate_proposal job insert. */
export function buildJobInsert(orgId: string, userId: string, overrides: Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    created_by: userId,
    job_type: overrides.job_type ?? 'generate_proposal',
    payload: overrides.payload ?? { notes: `Test notes ${uniqueId()}` },
    ...(overrides.status ? { status: overrides.status } : {}),
  };
}

/** Shorthand for extract_text job insert. */
export function buildExtractTextJobInsert(orgId: string, userId: string, overrides: Record<string, unknown> = {}) {
  return buildJobInsert(orgId, userId, {
    job_type: 'extract_text',
    payload: overrides.payload ?? {
      storage_path: `${orgId}/test-${uniqueId()}.pdf`,
      filename: 'test.pdf',
    },
    ...overrides,
  });
}

/** Shorthand for parse_readme job insert. */
export function buildParseReadmeJobInsert(orgId: string, userId: string, overrides: Record<string, unknown> = {}) {
  return buildJobInsert(orgId, userId, {
    job_type: 'parse_readme',
    payload: overrides.payload ?? { readme: `# Test README ${uniqueId()}` },
    ...overrides,
  });
}
