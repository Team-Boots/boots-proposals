export interface HandlerResult {
  data: Record<string, unknown>;
  tokens?: {
    input: number;
    output: number;
  };
}

export type ErrorCode =
  | 'billing'
  | 'rate_limit'
  | 'auth'
  | 'timeout'
  | 'ai_overloaded'
  | 'network'
  | 'parse_failure'
  | 'unknown';
