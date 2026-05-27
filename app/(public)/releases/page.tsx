import Link from 'next/link';
import { getAllReleasesWithContent } from '@/lib/releases';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Product Releases | Boots On The Ground AI',
  description:
    "What's new in Boots AI. Curated release notes with every product update.",
  openGraph: {
    title: 'Product Releases | Boots On The Ground AI',
    description:
      "What's new in Boots AI. Curated release notes with every product update.",
    url: 'https://agentboots.ai/releases',
  },
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default async function ReleasesPage() {
  const releases = await getAllReleasesWithContent();

  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-bold text-[var(--navy)] mb-2">
        Product Releases
      </h1>
      <p className="text-gray-500 mb-12">
        What&apos;s new in Boots AI &mdash; curated release notes with every
        update.
      </p>

      {releases.length === 0 ? (
        <p className="text-gray-400">No releases yet. Check back soon!</p>
      ) : (
        <div className="space-y-12">
          {releases.map((release, i) => (
            <article key={release.slug} id={`v${release.version}`}>
              {i > 0 && <div className="border-t border-gray-200 mb-10" />}

              <div className="flex flex-wrap items-center gap-3 mb-3">
                <span className="bg-[var(--navy)] text-white text-xs font-mono px-2.5 py-1 rounded-full">
                  v{release.version}
                </span>
                <span className="text-sm font-medium text-[var(--teal)]">
                  {formatDate(release.date)}
                </span>
                {release.categories.map((cat) => (
                  <span
                    key={cat}
                    className="bg-[var(--gold)]/15 text-[var(--gold-dark)] text-xs font-medium px-2 py-0.5 rounded-full"
                  >
                    {cat}
                  </span>
                ))}
              </div>

              <h2 className="text-xl font-bold text-[var(--navy)] mb-4">
                {release.title}
              </h2>

              <div
                className="prose prose-sm max-w-none text-gray-700
                  prose-strong:text-[var(--navy)] prose-strong:font-semibold
                  prose-li:my-1 prose-ul:my-2"
                dangerouslySetInnerHTML={{ __html: release.contentHtml }}
              />
            </article>
          ))}
        </div>
      )}

      <div className="mt-16 pt-10 border-t border-gray-200 text-center">
        <h3 className="text-xl font-bold text-[var(--navy)] mb-3">
          Ready to try Boots AI?
        </h3>
        <p className="text-gray-500 mb-6">
          Start creating AI-powered proposals in under 2 minutes.
        </p>
        <Link
          href="/signup"
          className="inline-block bg-[var(--gold)] text-[var(--navy)] font-semibold px-6 py-3 rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
        >
          Start Free
        </Link>
      </div>
    </div>
  );
}
