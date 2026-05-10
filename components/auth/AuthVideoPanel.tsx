export default function AuthVideoPanel() {
  return (
    <div className="relative w-full h-full overflow-hidden bg-[var(--navy)]">
      <video
        poster="/videos/notestoproposal-poster.jpg"
        preload="metadata"
        autoPlay
        muted
        loop
        playsInline
        width={1280}
        height={720}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover"
      >
        <source src="/videos/notestoproposal-short720p.mp4" type="video/mp4" />
      </video>

      <div className="relative h-full flex flex-col justify-end p-10">
        <div className="inline-block self-start max-w-sm rounded-xl bg-[var(--navy)]/85 backdrop-blur-md px-5 py-4 text-white shadow-lg">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--gold)] mb-2">
            See it work
          </p>
          <h2 className="text-xl font-extrabold leading-tight">
            From rough notes to signed contract.
          </h2>
          <p className="mt-1.5 text-sm text-white/80">
            Watch Boots draft, price, and route a real proposal in under sixty seconds.
          </p>
        </div>
      </div>
    </div>
  );
}
