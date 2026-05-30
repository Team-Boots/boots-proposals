import type { Metadata } from "next";
import { Inter, Instrument_Serif } from 'next/font/google';
import "./globals.css";
import { BRAND } from "@/config/brand";

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
});

// Display serif used by ProposalEditorV2 + ProposalRendererV2 for screen
// titles. Loaded globally so the CSS variable is available everywhere, but
// only the V2 surfaces actually reference it via the `.font-display-serif`
// utility class in globals.css.
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  display: 'swap',
  weight: '400',
  variable: '--font-display-serif',
});
import { Suspense } from "react";
import { Toaster } from "react-hot-toast";
import ErrorBoundary from "@/components/ErrorBoundary";
import BootsChatBubble from "@/components/BootsChatBubble";
import TrustLadderChecklist from "@/components/trust-ladder/TrustLadderChecklist";
import { FeedbackButton } from "@/components/feedback/feedback-button";
import FloatingReadinessWidget from "@/components/FloatingReadinessWidget";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata: Metadata = {
  title: BRAND.meta.title,
  description: BRAND.meta.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  "name": "Boots AI Proposal Generator",
                  "url": "https://agentboots.ai",
                  "operatingSystem": "Web",
                  "applicationCategory": "BusinessApplication",
                  "applicationSubCategory": "Proposal Management",
                  "description":
                    "AI-powered proposal builder that generates professional business proposals, contracts, and reports in minutes \u2014 not hours. Built for consultants, agencies, and service businesses.",
                  "featureList": [
                    "Magic Onboarding — paste a URL, Boots reads your business and builds your services library",
                    "Client Intel — auto-pulled news, hiring signals, and recent reviews",
                    "Conversational AI — voice or chat scoping that drafts and prices the proposal",
                    "Intelligence — risk and pricing analysis before send",
                    "Auto Settings — brand voice and template defaults applied every time",
                    "Docs to Proposals — RFP and document upload converted to scope",
                    "Notes to Proposals — meeting notes turned into a discovery doc",
                    "Sign and Pay — buyer signs and pays the deposit on one link",
                    "Native Stripe payment integration",
                    "Native HubSpot CRM integration",
                    "Native Google Drive document integration",
                    "Native QuickBooks invoice integration",
                    "Real-time analytics and engagement insights",
                    "Multi-tenant team collaboration with row-level security",
                    "Professional PDF and contract export",
                  ],
                  "screenshot":
                    "https://agentboots.ai/og-image.png",
                  "aggregateRating": {
                    "@type": "AggregateRating",
                    "ratingValue": "4.9",
                    "ratingCount": "12",
                    "bestRating": "5",
                    "worstRating": "1",
                  },
                  "offers": [
                    {
                      "@type": "Offer",
                      "name": "Free Trial",
                      "price": "0.00",
                      "priceCurrency": "USD",
                      "description":
                        "Start your 7-day free trial \u2014 up to 3 free AI-generated proposals, no credit card required",
                    },
                    {
                      "@type": "Offer",
                      "name": "Starter",
                      "price": "29.00",
                      "priceCurrency": "USD",
                      "billingIncrement": "P1M",
                      "description":
                        "For solo consultants and freelancers",
                    },
                    {
                      "@type": "Offer",
                      "name": "Professional",
                      "price": "59.00",
                      "priceCurrency": "USD",
                      "billingIncrement": "P1M",
                      "description":
                        "For growing agencies and teams",
                    },
                  ],
                  "author": {
                    "@type": "Person",
                    "name": "Damara Carlentine",
                    "jobTitle": "Founder & CEO",
                    "worksFor": { "@id": "#boots-org" },
                  },
                },
                {
                  "@type": "Organization",
                  "@id": "#boots-org",
                  "name": "Boots On The Ground AI",
                  "url": "https://agentboots.ai",
                  "logo": "https://agentboots.ai/logo.png",
                  "description":
                    "AI-powered business operations for small businesses, consultants, and agencies. Built by a 25-year enterprise AI veteran who took AI hiring from startup to 14,000 McDonald\u2019s restaurants.",
                  "foundingDate": "2025",
                  "founder": {
                    "@type": "Person",
                    "name": "Damara Carlentine",
                  },
                  "areaServed": "US",
                  "knowsAbout": [
                    "Artificial Intelligence",
                    "Business Proposals",
                    "Small Business Automation",
                    "AI Document Generation",
                  ],
                },
                {
                  "@type": "FAQPage",
                  "mainEntity": [
                    {
                      "@type": "Question",
                      "name": "How does Boots AI generate proposals?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Upload your documents or describe your project, and our AI builds a complete professional proposal in minutes. No templates to fill out \u2014 just answer a few questions and let AI do the heavy lifting.",
                      },
                    },
                    {
                      "@type": "Question",
                      "name": "How is Boots AI different from PandaDoc or LawDepot?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Traditional tools make you fill out forms or pick from templates. Boots AI uses conversational AI to generate proposals, contracts, and reports from scratch \u2014 faster, smarter, and starting at $29/month.",
                      },
                    },
                    {
                      "@type": "Question",
                      "name": "Is there a free trial?",
                      "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Yes! Start your 7-day free trial with up to 3 free AI-generated proposals \u2014 no credit card required. See the quality for yourself before committing.",
                      },
                    },
                  ],
                },
              ],
            }),
          }}
        />
      </head>
      <body className={`${inter.className} antialiased`}>
        <ErrorBoundary>{children}</ErrorBoundary>
        <Toaster position="bottom-right" />
        <Suspense fallback={null}>
          <BootsChatBubble />
        </Suspense>
        <TrustLadderChecklist />
        <div className="fixed bottom-4 right-20 z-40 flex items-center gap-2">
          <FloatingReadinessWidget />
          <FeedbackButton />
        </div>
        <SpeedInsights />
      </body>
    </html>
  );
}
