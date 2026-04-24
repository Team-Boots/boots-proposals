import type { Metadata } from 'next';
import ProductsClient from './ProductsClient';

export const metadata: Metadata = {
  title: 'Products · Boots AI — Zero-Setup Business Brain',
  description:
    'AI proposal generation, agent pipeline, magic onboarding, and client memory. Build strategy-driven proposals in 60 seconds.',
  alternates: {
    canonical: 'https://agentboots.ai/products',
  },
  openGraph: {
    title: 'Products — Boots AI',
    description:
      'Four ways to build proposals: Magic Onboarding, Notes, Chat, Agents.',
    url: 'https://agentboots.ai/products',
    siteName: 'Boots AI',
    type: 'website',
    images: [
      {
        url: 'https://agentboots.ai/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Boots AI Products',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ProductsPage() {
  return <ProductsClient />;
}
