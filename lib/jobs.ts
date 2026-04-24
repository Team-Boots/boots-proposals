export async function pollJobUntilDone(
  jobId: string,
  intervalMs = 1500,
  maxMs = 120000,
  signal?: AbortSignal,
): Promise<{ result?: Record<string, unknown>; error?: string; errorCode?: string }> {
  const deadline = Date.now() + maxMs;

  while (Date.now() < deadline && !signal?.aborted) {
    const res = await fetch(`/api/jobs/${jobId}`, signal ? { signal } : undefined);
    if (!res.ok) {
      return { error: 'Failed to check job status' };
    }

    const job = await res.json();

    if (job.status === 'completed') return { result: job.result };
    if (job.status === 'failed') return { error: job.error || 'Job failed', errorCode: job.error_code };
    if (job.status === 'cancelled') return { error: 'Job was cancelled' };

    await new Promise<void>((r) => {
      const t = setTimeout(r, intervalMs);
      signal?.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
    });
  }

  if (signal?.aborted) return { error: 'Cancelled' };
  return { error: 'Job timed out' };
}
