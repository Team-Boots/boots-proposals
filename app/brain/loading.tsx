import PortalHeader from '@/components/PortalHeader';

export default function BrainLoading() {
  return (
    <div className="min-h-screen bg-[var(--navy)]">
      <PortalHeader activeTab="brain" />
      <main className="max-w-6xl mx-auto px-8 py-10">
        <div className="h-8 w-72 bg-white/10 rounded mb-3 animate-pulse" />
        <div className="h-4 w-96 bg-white/10 rounded mb-8 animate-pulse" />
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 mb-8">
          <div className="h-4 w-24 bg-white/10 rounded mb-3 animate-pulse" />
          <div className="h-2 bg-white/10 rounded-full animate-pulse" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-5 border border-white/10 bg-white/[0.02] h-36 animate-pulse"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
