import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy } from '@/next.config';

describe('buildContentSecurityPolicy', () => {
  it('keeps unsafe-eval in local development', () => {
    const csp = buildContentSecurityPolicy({
      isProduction: false,
      isPreviewDeployment: false,
    });

    expect(csp).toContain("'unsafe-eval'");
  });

  it('keeps unsafe-eval in preview deployments', () => {
    const csp = buildContentSecurityPolicy({
      isProduction: true,
      isPreviewDeployment: true,
    });

    expect(csp).toContain("'unsafe-eval'");
  });

  it('removes unsafe-eval from production deployments', () => {
    const csp = buildContentSecurityPolicy({
      isProduction: true,
      isPreviewDeployment: false,
    });

    expect(csp).not.toContain("'unsafe-eval'");
  });
});
