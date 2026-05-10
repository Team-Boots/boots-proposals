type Integration = {
  key: string;
  label: string;
  category: string;
  stripeColor: string;
  mark: React.ReactNode;
};

const INTEGRATIONS: Integration[] = [
  {
    key: 'stripe',
    label: 'Stripe',
    category: 'Pay',
    stripeColor: '#635BFF',
    mark: (
      <span className="font-mono font-bold text-[#635BFF] text-base lowercase tracking-tight">
        stripe
      </span>
    ),
  },
  {
    key: 'hubspot',
    label: 'HubSpot',
    category: 'CRM',
    stripeColor: '#FF7A59',
    mark: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 2 L18 10 L10 18 L2 10 Z" fill="#FF7A59" />
      </svg>
    ),
  },
  {
    key: 'drive',
    label: 'Google Drive',
    category: 'Docs',
    stripeColor: '#34A853',
    mark: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 3 L18 17 L2 17 Z" stroke="#34A853" strokeWidth="2" fill="none" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    key: 'quickbooks',
    label: 'QuickBooks',
    category: 'Invoice',
    stripeColor: '#2CA01C',
    mark: (
      <span className="font-mono font-bold text-[#2CA01C] text-base lowercase tracking-tight">
        qb
      </span>
    ),
  },
  {
    key: 'analytics',
    label: 'Analytics',
    category: 'Insights',
    stripeColor: '#F4B400',
    mark: (
      <svg width="22" height="20" viewBox="0 0 22 20" fill="none" aria-hidden="true">
        <path d="M2 10 L8 4 L8 16 Z M11 10 L17 4 L17 16 Z" fill="#F4B400" />
      </svg>
    ),
  },
];

type Variant = 'compact' | 'full';

export default function IntegrationsRow({ variant = 'full' }: { variant?: Variant }) {
  const isCompact = variant === 'compact';

  return (
    <section aria-labelledby={`integrations-heading-${variant}`} className={isCompact ? 'mt-10' : ''}>
      <div className={`flex items-center gap-2 ${isCompact ? 'mb-4' : 'mb-6 justify-center'}`}>
        <h2
          id={`integrations-heading-${variant}`}
          className={`font-bold uppercase tracking-[0.25em] text-[var(--gold-dark)] ${
            isCompact ? 'text-[11px]' : 'text-xs md:text-sm'
          }`}
        >
          Integrations
        </h2>
        <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#FF6B6B] text-white rounded">
          New
        </span>
      </div>

      <ul
        className={
          isCompact
            ? 'grid grid-cols-5 gap-2'
            : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 max-w-4xl mx-auto'
        }
      >
        {INTEGRATIONS.map((integration) => (
          <li
            key={integration.key}
            className={`relative bg-white rounded-xl border border-gray-200 overflow-hidden text-center ${
              isCompact ? 'p-3' : 'p-5'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-1"
              style={{ backgroundColor: integration.stripeColor }}
            />
            <div className={`flex items-center justify-center ${isCompact ? 'h-6 mb-1' : 'h-8 mb-2'}`}>
              {integration.mark}
            </div>
            <div
              className={`font-bold text-gray-900 ${isCompact ? 'text-[11px]' : 'text-sm'}`}
            >
              {integration.label}
            </div>
            <div
              className={`font-mono uppercase tracking-wider text-gray-400 ${
                isCompact ? 'text-[8px]' : 'text-[10px]'
              }`}
            >
              {integration.category}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
