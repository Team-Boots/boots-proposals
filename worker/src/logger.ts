type LogLevel = 'info' | 'warn' | 'error';

function log(level: LogLevel, message: string, context?: Record<string, unknown>) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...context,
  };
  const output = JSON.stringify(entry);
  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => log('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) => log('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) => log('error', message, context),

  forJob: (jobId: string) => ({
    info: (message: string, ctx?: Record<string, unknown>) => log('info', message, { job_id: jobId, ...ctx }),
    warn: (message: string, ctx?: Record<string, unknown>) => log('warn', message, { job_id: jobId, ...ctx }),
    error: (message: string, ctx?: Record<string, unknown>) => log('error', message, { job_id: jobId, ...ctx }),
  }),
};
