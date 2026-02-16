export default function Loading() {
  return (
    <div className="min-h-screen bg-[var(--apple-gray)] p-8">
      <div className="max-w-6xl mx-auto">
        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse mb-6" />
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-6">
              <div className="h-5 w-64 bg-gray-200 rounded animate-pulse mb-3" />
              <div className="h-4 w-40 bg-gray-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
