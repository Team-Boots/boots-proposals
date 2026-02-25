import { describe, test, expect, vi, beforeEach } from 'vitest';
import { getAllPosts, getPostBySlug } from '@/lib/blog';

// Mock fs module
vi.mock('fs', () => {
  const actual = vi.importActual('fs');
  return {
    ...actual,
    default: {
      existsSync: vi.fn(),
      readdirSync: vi.fn(),
      readFileSync: vi.fn(),
    },
    existsSync: vi.fn(),
    readdirSync: vi.fn(),
    readFileSync: vi.fn(),
  };
});

import fs from 'fs';

const SAMPLE_POST = `---
title: "Test Post"
date: "2026-01-15"
excerpt: "A test excerpt"
author: "Test Author"
tags: ["test"]
---

# Hello World

This is test content.
`;

const SAMPLE_POST_2 = `---
title: "Newer Post"
date: "2026-02-01"
excerpt: "A newer excerpt"
---

Second post content.
`;

describe('lib/blog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAllPosts', () => {
    test('returns empty array if blog directory does not exist', () => {
      vi.mocked(fs.existsSync).mockReturnValue(false);
      expect(getAllPosts()).toEqual([]);
    });

    test('returns sorted posts newest first', () => {
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readdirSync).mockReturnValue([
        'old-post.md' as unknown as import('fs').Dirent,
        'new-post.md' as unknown as import('fs').Dirent,
      ]);
      vi.mocked(fs.readFileSync)
        .mockReturnValueOnce(SAMPLE_POST)
        .mockReturnValueOnce(SAMPLE_POST_2);

      const posts = getAllPosts();
      expect(posts).toHaveLength(2);
      expect(posts[0].title).toBe('Newer Post');
      expect(posts[1].title).toBe('Test Post');
    });

    test('ignores non-md files', () => {
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readdirSync).mockReturnValue([
        'post.md' as unknown as import('fs').Dirent,
        'image.png' as unknown as import('fs').Dirent,
        '.DS_Store' as unknown as import('fs').Dirent,
      ]);
      vi.mocked(fs.readFileSync).mockReturnValue(SAMPLE_POST);

      const posts = getAllPosts();
      expect(posts).toHaveLength(1);
      expect(posts[0].slug).toBe('post');
    });
  });

  describe('getPostBySlug', () => {
    test('returns null for non-existent slug', async () => {
      vi.mocked(fs.existsSync).mockReturnValue(false);
      const post = await getPostBySlug('no-such-post');
      expect(post).toBeNull();
    });

    test('returns post with HTML content for valid slug', async () => {
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readFileSync).mockReturnValue(SAMPLE_POST);

      const post = await getPostBySlug('test-post');
      expect(post).not.toBeNull();
      expect(post!.title).toBe('Test Post');
      expect(post!.author).toBe('Test Author');
      expect(post!.contentHtml).toContain('<h1>Hello World</h1>');
      expect(post!.contentHtml).toContain('test content');
    });
  });
});
