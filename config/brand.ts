// ─── Brand Configuration ────────────────────────────────────
// PLATFORM ONLY — these values are for the Boots platform UI
// (marketing pages, nav, meta tags). NEVER use in tenant content
// (proposals, contracts, reports). Tenant content uses org.branding
// from the database, populated during onboarding.
// Change this file to white-label the entire portal.
// Every hardcoded company reference reads from here.

export const BRAND = {
  // ─── Company Identity ───────────────────────────────────
  companyName: 'Boots On The Ground AI',
  companyShort: 'Boots AI',
  portalName: 'Boots Portal',
  location: 'Aurora, IL',
  locationFull: 'Aurora, Illinois',
  tagline: 'AI Solutions for Small Business',

  // ─── Logo ───────────────────────────────────────────────
  // The "B." text mark is now rendered via <BootsLogo /> component.
  // logoUrl is kept for backwards compat (proposal cover PDFs, etc.)
  logoUrl: 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg',
  logoInitial: 'B',

  // ─── Contract Defaults ──────────────────────────────────
  contract: {
    providerName: 'Boots On The Ground AI',
    governingState: 'Illinois',
    paymentMethods: 'Zelle, Venmo, ACH transfer, or check',
    lateFeeTerms: 'Invoices unpaid after 15 days will incur a 1.5% monthly late fee.',
    revisionRate: '$150/hour',
    revisionRounds: 2,
    prototypeReviewDays: 5,
    confidentialityYears: 2,
    terminationNoticeDays: 14,
  },

  // ─── Proposal Defaults ──────────────────────────────────
  proposal: {
    coverFooter: 'Boots On The Ground AI | Aurora, IL | AI Solutions for Small Business',
    aboutParagraphs: [
      'Boots On The Ground AI is a local AI solutions company based in Aurora, Illinois. We build practical, production-ready AI systems for small businesses and organizations &mdash; not concepts, not slides, but working software.',
      'We specialize in conversational AI, workflow automation, RAG knowledge systems, and custom integrations.',
    ],
    aboutStats: [
      { number: 'AI', label: 'First Approach' },
      { number: 'IL', label: 'Local to Chicagoland' },
      { number: '100%', label: 'Builder-Owned' },
      { number: '24/7', label: 'AI Never Sleeps' },
    ],
    nextSteps: [
      { title: 'Review & Approve This Proposal', text: 'Review the scope, timeline, and pricing.' },
      { title: 'Sign Services Agreement', text: 'Execute the services agreement with payment terms.' },
      { title: 'Submit Deposit', text: 'Deposit triggers project kickoff.' },
      { title: 'Kickoff', text: 'Development begins with weekly progress updates.' },
    ],
    nextStepsFooter: 'Boots On The Ground AI | Aurora, Illinois<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.',
  },

  // ─── Metadata ───────────────────────────────────────────
  meta: {
    title: 'Boots AI — Zero-Setup Business Brain for Small Business',
    description: 'The first Zero-Setup Business Brain. Go from URL to a fully-trained AI workforce in minutes — the identity layer for your business AI.',
    proposalSuffix: 'Project Proposal | Boots On The Ground AI',
    contractSuffix: 'Services Agreement | Boots On The Ground AI',
  },
} as const;
