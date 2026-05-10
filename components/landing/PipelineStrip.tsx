type Step = {
  number: string;
  name: string;
  caption: string;
  badge?: string;
};

const STEPS: Step[] = [
  { number: '01', name: 'Generated', caption: 'AI draft', badge: 'NOW' },
  { number: '02', name: 'Reviewed', caption: 'Human approved' },
  { number: '03', name: 'Sent', caption: 'Link delivered' },
  { number: '04', name: 'Viewed', caption: 'Buyer engaged' },
  { number: '05', name: 'Signed', caption: 'Locked version' },
  { number: '06', name: 'Deposit', caption: 'Payment captured' },
  { number: '07', name: 'Onboarding', caption: 'Delivery started' },
];

export default function PipelineStrip() {
  return (
    <ol
      className="flex flex-col md:flex-row gap-2 md:gap-0 bg-white rounded-2xl border border-gray-200 p-2 shadow-sm overflow-hidden"
      aria-label="Proposal pipeline lifecycle"
    >
      {STEPS.map((step, index) => {
        const isActive = index === 0;
        return (
          <li
            key={step.number}
            className={`flex-1 relative px-5 py-4 ${
              isActive
                ? 'bg-[var(--gold)] text-[var(--navy)] rounded-xl md:rounded-r-none'
                : 'text-gray-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-xs font-bold ${
                  isActive ? 'text-[var(--navy)]/70' : 'text-gray-400'
                }`}
              >
                {step.number}
              </span>
              {step.badge && (
                <span className="text-[9px] font-bold uppercase tracking-wider bg-[var(--navy)] text-[var(--gold)] px-1.5 py-0.5 rounded">
                  {step.badge}
                </span>
              )}
            </div>
            <div
              className={`text-base font-bold mb-0.5 ${
                isActive ? 'text-[var(--navy)]' : 'text-gray-900'
              }`}
            >
              {step.name}
            </div>
            <div
              className={`text-xs ${
                isActive ? 'text-[var(--navy)]/70' : 'text-gray-500'
              }`}
            >
              {step.caption}
            </div>
            {isActive && (
              <span
                aria-hidden="true"
                className="hidden md:block absolute top-0 right-0 h-full w-3 translate-x-full"
                style={{
                  background:
                    'linear-gradient(to right top, var(--gold) 50%, transparent 50%), linear-gradient(to right bottom, var(--gold) 50%, transparent 50%)',
                  backgroundSize: '100% 50%',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'top, bottom',
                }}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
