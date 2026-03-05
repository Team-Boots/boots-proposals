import { redirect } from 'next/navigation';
import { getAllDocs } from '@/lib/docs';

export default function DocsIndex() {
  const docs = getAllDocs();
  const first = docs[0];

  if (first) {
    redirect(`/docs/${first.slug}`);
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-bold text-[var(--navy)] mb-4">Documentation</h1>
      <p className="text-gray-500">Documentation is coming soon. Check back shortly!</p>
    </div>
  );
}
