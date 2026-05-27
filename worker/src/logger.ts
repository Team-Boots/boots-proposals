type LogLevel = 'info' | 'warn' | 'error';

interface LogContext extends Record<string, unknown> {
  request_id?: string;
}

function log(level: LogLevel, message: string, context?: LogContext) {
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
  info: (message: string, context?: LogContext) => log('info', message, context),
  warn: (message: string, context?: LogContext) => log('warn', message, context),
  error: (message: string, context?: LogContext) => log('error', message, context),

  forJob: (jobId: string) => ({
    info: (message: string, ctx?: LogContext) => log('info', message, { job_id: jobId, ...ctx }),
    warn: (message: string, ctx?: LogContext) => log('warn', message, { job_id: jobId, ...ctx }),
    error: (message: string, ctx?: LogContext) => log('error', message, { job_id: jobId, ...ctx }),
  }),
};
