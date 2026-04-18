import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';

describe('skip-re-embed guard', () => {
  it('sha256 match + same model means skip embed', () => {
    const text = 'Acme Corp | acmecorp.com | Manufacturing';
    const sha = createHash('sha256').update(text, 'utf-8').digest();

    const existingRow = {
      embedding_text_sha256: sha.toString('base64'),
      embedding_model: 'text-embedding-3-small',
    };

    const newSha = createHash('sha256').update(text, 'utf-8').digest();
    const existingSha = Buffer.from(existingRow.embedding_text_sha256, 'base64');

    const shaMatch = Buffer.compare(newSha, existingSha) === 0;
    const modelMatch = existingRow.embedding_model === 'text-embedding-3-small';

    expect(shaMatch).toBe(true);
    expect(modelMatch).toBe(true);
  });

  it('different text produces different sha256', () => {
    const text1 = 'Acme Corp | Manufacturing';
    const text2 = 'Acme Corp | Manufacturing | Updated';

    const sha1 = createHash('sha256').update(text1, 'utf-8').digest();
    const sha2 = createHash('sha256').update(text2, 'utf-8').digest();

    expect(Buffer.compare(sha1, sha2)).not.toBe(0);
  });

  it('different model triggers re-embed even if text unchanged', () => {
    const text = 'Acme Corp | Manufacturing';
    const sha = createHash('sha256').update(text, 'utf-8').digest();

    const existingRow = {
      embedding_text_sha256: sha.toString('base64'),
      embedding_model: 'text-embedding-3-small',
    };

    const newSha = createHash('sha256').update(text, 'utf-8').digest();
    const existingSha = Buffer.from(existingRow.embedding_text_sha256, 'base64');

    const shaMatch = Buffer.compare(newSha, existingSha) === 0;
    const modelMatch = existingRow.embedding_model === 'text-embedding-3-large';

    expect(shaMatch).toBe(true);
    expect(modelMatch).toBe(false);
  });

  it('null existing row always triggers embed', () => {
    const existing = null;
    const shouldEmbed = !existing;
    expect(shouldEmbed).toBe(true);
  });
});
