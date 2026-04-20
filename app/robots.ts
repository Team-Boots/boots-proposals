import type { MetadataRoute } from 'next';

const BASE_URL = 'https://agentboots.ai';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/auth/',
          '/admin',
          '/analytics',
          '/clients',
          '/contracts',
          '/contract-preview',
          '/dashboard',
          '/edit/',
          '/generate',
          '/new',
          '/onboarding',
          '/preview/',
          '/proposals',
          '/report-preview/',
          '/reports',
          '/services',
          '/settings',
          '/templates',
          '/welcome',
          '/p/',
          '/c/',
          '/r/',
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
