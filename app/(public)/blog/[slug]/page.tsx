import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAllPosts, getPostBySlug } from '@/lib/blog';
import type { Metadata } from 'next';

export async function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Post Not Found' };

  return {
    title: `${post.title} | Boots On The Ground AI`,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url: `https://portal.bootsagentai.com/blog/${slug}`,
      type: 'article',
      publishedTime: post.date,
      authors: post.author ? [post.author] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.excerpt,
    },
  };
}

export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <Link
        href="/blog"
        className="text-sm font-medium text-[var(--teal)] hover:text-[var(--gold-dark)] transition-colors"
      >
        &larr; Back to Blog
      </Link>

      <article className="mt-8">
        <p className="text-sm font-medium text-[var(--teal)]">{post.date}</p>
        <h1 className="text-3xl font-bold text-[var(--navy)] mt-2 mb-2">
          {post.title}
        </h1>
        {post.author && (
          <p className="text-sm text-gray-500 mb-8">By {post.author}</p>
        )}

        <div
          className="prose prose-lg max-w-none
            prose-headings:text-[var(--navy)] prose-headings:font-bold
            prose-a:text-[var(--teal)] prose-a:no-underline hover:prose-a:text-[var(--gold-dark)]
            prose-blockquote:border-l-[var(--gold)] prose-blockquote:text-gray-600
            prose-strong:text-[var(--navy)]"
          dangerouslySetInnerHTML={{ __html: post.contentHtml }}
        />
      </article>

      <div className="mt-16 pt-8 border-t border-gray-200 text-center">
        <p className="text-gray-600 mb-4">
          Ready to create AI-powered proposals for your business?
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
