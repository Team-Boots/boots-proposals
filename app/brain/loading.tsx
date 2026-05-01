import PortalHeader from '@/components/PortalHeader';

export default function BrainLoading() {
  return (
    <>
      <PortalHeader activeTab="brain" />
      <div className="min-h-screen bg-[var(--apple-gray)]">
        <div className="max-w-3xl mx-auto px-6 py-8">
          <div className="h-3 w-40 bg-gray-200 rounded mb-6 animate-pulse" />
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="h-3 w-24 bg-gray-200 rounded mb-2 animate-pulse" />
              <div className="h-6 w-80 bg-gray-200 rounded mb-2 animate-pulse" />
              <div className="h-3 w-96 bg-gray-200 rounded animate-pulse" />
            </div>
            <div className="ml-6">
              <div className="h-8 w-16 bg-gray-200 rounded mb-1 animate-pulse" />
              <div className="h-3 w-20 bg-gray-200 rounded mb-2 animate-pulse" />
              <div className="h-1.5 w-[120px] bg-gray-200 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-12 bg-[var(--navy)] rounded-[10px] mb-6 animate-pulse" />
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-white rounded-xl border border-gray-100 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
