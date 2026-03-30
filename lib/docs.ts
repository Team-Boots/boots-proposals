import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';
import remarkGfm from 'remark-gfm';

const DOCS_DIR = path.join(process.cwd(), 'content', 'docs');

export type DocSection = 'getting-started' | 'business' | 'architecture' | 'intelligence' | 'platform' | 'enterprise' | 'guides';

export interface DocPage {
  slug: string;
  title: string;
  description: string;
  section: DocSection;
  order: number;
}

export interface DocPageWithContent extends DocPage {
  contentHtml: string;
}

const SECTION_LABELS: Record<DocSection, string> = {
  'getting-started': 'Getting Started',
  'business': 'Business',
  'architecture': 'Architecture',
  'intelligence': 'Intelligence',
  'platform': 'Platform',
  'enterprise': 'Enterprise',
  'guides': 'Guides',
};

const SECTION_ORDER: DocSection[] = ['getting-started', 'business', 'architecture', 'intelligence', 'platform', 'enterprise', 'guides'];

export function getSectionLabel(section: DocSection): string {
  return SECTION_LABELS[section] ?? section;
}

export function getSectionOrder(): DocSection[] {
  return SECTION_ORDER;
}

export function getAllDocs(): DocPage[] {
  if (!fs.existsSync(DOCS_DIR)) return [];

  const docs: DocPage[] = [];

  function walk(dir: string, prefix: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        walk(path.join(dir, entry.name), prefix ? `${prefix}/${entry.name}` : entry.name);
      } else if (entry.name.endsWith('.md')) {
        const slug = prefix
          ? `${prefix}/${entry.name.replace(/\.md$/, '')}`
          : entry.name.replace(/\.md$/, '');
        const raw = fs.readFileSync(path.join(dir, entry.name), 'utf-8');
        const { data } = matter(raw);

        docs.push({
          slug,
          title: data.title ?? slug,
          description: data.description ?? '',
          section: data.section ?? 'getting-started',
          order: data.order ?? 99,
        });
      }
    }
  }

  walk(DOCS_DIR, '');

  return docs.sort((a, b) => {
    const sectionDiff = SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section);
    if (sectionDiff !== 0) return sectionDiff;
    return a.order - b.order;
  });
}

export async function getDocBySlug(slug: string): Promise<DocPageWithContent | null> {
  const filePath = path.join(DOCS_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;

  const raw = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = matter(raw);

  const result = await remark().use(remarkGfm).use(html, { sanitize: false }).process(content);

  return {
    slug,
    title: data.title ?? slug,
    description: data.description ?? '',
    section: data.section ?? 'getting-started',
    order: data.order ?? 99,
    contentHtml: result.toString(),
  };
}

export function getDocsBySection(): { section: DocSection; label: string; pages: DocPage[] }[] {
  const allDocs = getAllDocs();

  return SECTION_ORDER
    .map((section) => ({
      section,
      label: SECTION_LABELS[section],
      pages: allDocs.filter((d) => d.section === section),
    }))
    .filter((group) => group.pages.length > 0);
}
