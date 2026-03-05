import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getAllDocs, getDocBySlug, getDocsBySection } from '@/lib/docs';
import DocsSidebar from '@/components/DocsSidebar';
import type { Metadata } from 'next';

export async function generateStaticParams() {
  return getAllDocs().map((doc) => ({
    slug: doc.slug.split('/'),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const slugStr = slug.join('/');
  const doc = await getDocBySlug(slugStr);
  if (!doc) return { title: 'Page Not Found' };

  return {
    title: `${doc.title} | Boots AI Docs`,
    description: doc.description,
    openGraph: {
      title: `${doc.title} | Boots AI Docs`,
      description: doc.description,
      url: `https://portal.bootsagentai.com/docs/${slugStr}`,
      type: 'article',
    },
  };
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const slugStr = slug.join('/');
  const doc = await getDocBySlug(slugStr);
  if (!doc) notFound();

  const sections = getDocsBySection();

  // Find prev/next pages for navigation
  const allDocs = getAllDocs();
  const currentIndex = allDocs.findIndex((d) => d.slug === slugStr);
  const prev = currentIndex > 0 ? allDocs[currentIndex - 1] : null;
  const next = currentIndex < allDocs.length - 1 ? allDocs[currentIndex + 1] : null;

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex gap-10">
          <DocsSidebar sections={sections} />

          <article className="flex-1 min-w-0">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 md:p-10">
              {doc.description && (
                <p className="text-sm text-gray-500 mb-6">{doc.description}</p>
              )}

              {/* Content from local .md files (same pattern as blog) */}
              <div
                className="prose prose-lg max-w-none
                  prose-headings:text-[var(--navy)] prose-headings:font-bold
                  prose-h1:text-2xl prose-h1:mb-6
                  prose-h2:text-xl prose-h2:mt-10 prose-h2:mb-4
                  prose-h3:text-lg prose-h3:mt-8 prose-h3:mb-3
                  prose-a:text-[var(--teal)] prose-a:no-underline hover:prose-a:text-[var(--gold-dark)]
                  prose-blockquote:border-l-[var(--gold)] prose-blockquote:text-gray-600
                  prose-strong:text-[var(--navy)]
                  prose-code:bg-gray-50 prose-code:text-[var(--navy)] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-normal prose-code:before:content-none prose-code:after:content-none
                  prose-pre:bg-[#f8f9fc] prose-pre:border prose-pre:border-gray-200 prose-pre:rounded-xl
                  prose-table:text-sm
                  prose-th:bg-[var(--navy)] prose-th:text-white prose-th:font-semibold prose-th:px-4 prose-th:py-2
                  prose-td:px-4 prose-td:py-2 prose-td:border-b prose-td:border-gray-100"
                dangerouslySetInnerHTML={{ __html: doc.contentHtml }}
              />

              {/* Prev/Next navigation */}
              <div className="mt-12 pt-8 border-t border-gray-200 flex justify-between gap-4">
                {prev ? (
                  <Link
                    href={`/docs/${prev.slug}`}
                    className="group flex-1"
                  >
                    <span className="text-xs font-medium text-gray-400 group-hover:text-gray-600 transition-colors">
                      &larr; Previous
                    </span>
                    <span className="block text-sm font-medium text-[var(--navy)] group-hover:text-[var(--gold-dark)] transition-colors mt-1">
                      {prev.title}
                    </span>
                  </Link>
                ) : <div />}
                {next ? (
                  <Link
                    href={`/docs/${next.slug}`}
                    className="group flex-1 text-right"
                  >
                    <span className="text-xs font-medium text-gray-400 group-hover:text-gray-600 transition-colors">
                      Next &rarr;
                    </span>
                    <span className="block text-sm font-medium text-[var(--navy)] group-hover:text-[var(--gold-dark)] transition-colors mt-1">
                      {next.title}
                    </span>
                  </Link>
                ) : <div />}
              </div>
            </div>

            {/* CTA */}
            <div className="mt-8 text-center">
              <p className="text-gray-500 text-sm mb-3">
                Ready to create AI-powered proposals?
              </p>
              <Link
                href="/signup"
                className="inline-block bg-[var(--gold)] text-[var(--navy)] font-semibold px-6 py-2.5 rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
              >
                Start Free
              </Link>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
