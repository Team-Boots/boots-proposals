type Pillar = {
  number: string;
  title: string;
  description: string;
};

const PILLARS: Pillar[] = [
  {
    number: '01',
    title: 'Magic Onboarding',
    description:
      'Paste your URL. Boots reads your business and builds your services library in five minutes.',
  },
  {
    number: '02',
    title: 'Client Intel',
    description:
      'News, hiring signals, recent reviews — auto-pulled the moment you add a client.',
  },
  {
    number: '03',
    title: 'Conversational AI',
    description:
      'Talk through scope. Boots writes the proposal, prices it, flags risks before send.',
  },
];

export default function ThreePillars() {
  return (
    <section aria-labelledby="three-pillars-heading">
      <h2
        id="three-pillars-heading"
        className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--gold-dark)] mb-4"
      >
        The Three Pillars
      </h2>
      <ul className="space-y-3">
        {PILLARS.map((pillar) => (
          <li
            key={pillar.number}
            className="flex gap-4 bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow"
          >
            <span className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-lg bg-[var(--gold)]/10 text-[var(--gold-dark)] font-bold text-sm">
              {pillar.number}
            </span>
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-1">{pillar.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{pillar.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
