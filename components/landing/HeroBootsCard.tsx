import Image from 'next/image';

export default function HeroBootsCard() {
  return (
    <div className="relative bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between bg-[var(--navy)] px-5 py-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white">
          Agent Boots
        </span>
        <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--gold)] text-[var(--navy)] rounded">
          On Duty
        </span>
      </div>

      <div
        className="relative bg-[#fdf6e3]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(247,184,68,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(247,184,68,0.18) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: '0 0',
        }}
      >
        <div className="relative aspect-[4/3] w-full">
          <Image
            src="/uploads/jpeg/bootslogovoice.jpeg"
            alt="Agent Boots — the Boots AI proposal co-pilot character"
            width={1920}
            height={1428}
            sizes="(max-width: 1024px) 90vw, 50vw"
            priority
            quality={80}
            className="absolute inset-0 w-full h-full object-contain object-bottom"
          />
        </div>
      </div>

      <div className="flex items-center justify-between bg-white border-t border-gray-100 px-5 py-3">
        <span className="text-sm font-bold text-gray-900">Proposal co-pilot.</span>
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--gold-dark)]">
          <span className="relative inline-flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--gold)] opacity-60 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--gold)]" />
          </span>
          Live
        </span>
      </div>
    </div>
  );
}
