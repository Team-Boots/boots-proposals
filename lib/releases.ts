import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';
import remarkGfm from 'remark-gfm';

const RELEASES_DIR = path.join(process.cwd(), 'content', 'releases');

export type ReleaseCategory = 'Proposals' | 'Contracts' | 'Intelligence' | 'Platform' | 'Security';

export interface Release {
  slug: string;
  version: string;
  date: string;
  title: string;
  categories: ReleaseCategory[];
}

export interface ReleaseWithContent extends Release {
  contentHtml: string;
}

export function getAllReleases(): Release[] {
  if (!fs.existsSync(RELEASES_DIR)) return [];

  const files = fs.readdirSync(RELEASES_DIR).filter((f) => f.endsWith('.md'));

  const releases = files.map((filename) => {
    const slug = filename.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(RELEASES_DIR, filename), 'utf-8');
    const { data } = matter(raw);

    return {
      slug,
      version: data.version ?? slug,
      date: data.date ?? '',
      title: data.title ?? '',
      categories: (data.categories ?? []) as ReleaseCategory[],
    };
  });

  return releases.sort((a, b) => (a.date > b.date ? -1 : 1));
}

export async function getAllReleasesWithContent(): Promise<ReleaseWithContent[]> {
  if (!fs.existsSync(RELEASES_DIR)) return [];

  const files = fs.readdirSync(RELEASES_DIR).filter((f) => f.endsWith('.md'));

  const releases = await Promise.all(
    files.map(async (filename) => {
      const slug = filename.replace(/\.md$/, '');
      const raw = fs.readFileSync(path.join(RELEASES_DIR, filename), 'utf-8');
      const { data, content } = matter(raw);

      const result = await remark().use(remarkGfm).use(html).process(content);

      return {
        slug,
        version: data.version ?? slug,
        date: data.date ?? '',
        title: data.title ?? '',
        categories: (data.categories ?? []) as ReleaseCategory[],
        contentHtml: result.toString(),
      };
    }),
  );

  return releases.sort((a, b) => (a.date > b.date ? -1 : 1));
}
