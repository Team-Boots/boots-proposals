import Link from 'next/link';
import { getAllPosts } from '@/lib/blog';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog | Boots On The Ground AI',
  description:
    'Tips, insights, and stories about AI-powered proposals for small businesses.',
  openGraph: {
    title: 'Blog | Boots On The Ground AI',
    description:
      'Tips, insights, and stories about AI-powered proposals for small businesses.',
    url: 'https://portal.bootsagentai.com/blog',
  },
};

export default function BlogIndex() {
  const posts = getAllPosts();

  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-bold text-[var(--navy)] mb-2">Blog</h1>
      <p className="text-gray-500 mb-10">
        Insights on AI, proposals, and growing your small business.
      </p>

      {posts.length === 0 ? (
        <p className="text-gray-400">No posts yet. Check back soon!</p>
      ) : (
        <div className="space-y-10">
          {posts.map((post) => (
            <article key={post.slug}>
              <p className="text-sm font-medium text-[var(--teal)]">
                {post.date}
              </p>
              <h2 className="text-xl font-bold text-[var(--navy)] mt-1">
                <Link
                  href={`/blog/${post.slug}`}
                  className="hover:text-[var(--gold-dark)] transition-colors"
                >
                  {post.title}
                </Link>
              </h2>
              {post.excerpt && (
                <p className="text-gray-600 mt-2 leading-relaxed">
                  {post.excerpt}
                </p>
              )}
              <Link
                href={`/blog/${post.slug}`}
                className="inline-block mt-3 text-sm font-medium text-[var(--gold-dark)] hover:text-[var(--gold)] transition-colors"
              >
                Read more &rarr;
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
