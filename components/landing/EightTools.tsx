type Tool = {
  number: string;
  title: string;
  description: string;
  isNew?: boolean;
};

const TOOLS: Tool[] = [
  { number: '01', title: 'Onboarding', description: 'URL → brand voice.' },
  { number: '02', title: 'Client Intel', description: 'auto-research.' },
  { number: '03', title: 'Conversational', description: 'voice or chat.' },
  { number: '04', title: 'Intelligence', description: 'risk & pricing.' },
  { number: '05', title: 'Auto Settings', description: 'applied every time.' },
  { number: '06', title: 'Docs → Proposals', description: 'RFP to scope.' },
  { number: '07', title: 'Notes → Proposals', description: 'discovery doc.' },
  { number: '08', title: 'Sign & Pay', description: '', isNew: true },
];

export default function EightTools() {
  return (
    <section aria-labelledby="eight-tools-heading" className="mt-10">
      <h2
        id="eight-tools-heading"
        className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--gold-dark)] mb-4"
      >
        Eight Tools That Replace The Mess
      </h2>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        {TOOLS.map((tool) => (
          <li key={tool.number} className="flex gap-3 min-h-[44px] items-start">
            <span
              aria-hidden="true"
              className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-[var(--navy)] text-[var(--gold)] text-[11px] font-bold tabular-nums"
            >
              {tool.number}
            </span>
            <div className="flex-1 text-sm leading-snug pt-0.5">
              <span className="font-bold text-gray-900">{tool.title}</span>
              {tool.description && (
                <span className="text-gray-500"> — {tool.description}</span>
              )}
              {tool.isNew && (
                <span className="ml-2 inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#FF6B6B] text-white rounded align-middle">
                  New
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
