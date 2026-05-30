/**
 * Helpers for parsing free-text inputs into the strongly-typed database
 * columns added in migration 20260430000003. Used by API handlers that
 * dual-write the legacy text columns and the new typed columns.
 *
 * Both helpers return null on any unparseable input — the caller writes
 * null to the typed column and the legacy text column remains the
 * authoritative display value via fallback in the renderer.
 */

export function parseIsoDate(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = s.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
}

export function parseCurrency(s: string | null | undefined): number | null {
  if (!s) return null;
  const stripped = s.replace(/[^0-9.\-]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(stripped)) return null;
  const n = Number(stripped);
  return Number.isFinite(n) ? n : null;
}
