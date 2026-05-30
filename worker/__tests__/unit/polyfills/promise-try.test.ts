import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { installPromiseTryPolyfill } from '../../../src/polyfills/promise-try';

describe('installPromiseTryPolyfill', () => {
  // @ts-expect-error -- Promise.try not in ES2022 lib
  const nativeTry = Promise.try;

  beforeEach(() => {
    // @ts-expect-error -- removing native to simulate Node 20
    delete Promise.try;
  });

  afterEach(() => {
    // @ts-expect-error -- restoring
    Promise.try = nativeTry;
  });

  test('installs Promise.try when missing', () => {
    // @ts-expect-error -- not in lib
    expect(typeof Promise.try).not.toBe('function');
    installPromiseTryPolyfill();
    // @ts-expect-error -- not in lib
    expect(typeof Promise.try).toBe('function');
  });

  test('does not overwrite existing Promise.try', () => {
    const sentinel = () => Promise.resolve('sentinel');
    // @ts-expect-error -- setting up test
    Promise.try = sentinel;
    installPromiseTryPolyfill();
    // @ts-expect-error -- not in lib
    expect(Promise.try).toBe(sentinel);
  });

  test('resolves synchronous return value', async () => {
    installPromiseTryPolyfill();
    // @ts-expect-error -- not in lib
    const result = await Promise.try((a: number, b: number) => a + b, 3, 4);
    expect(result).toBe(7);
  });

  test('rejects synchronous throw', async () => {
    installPromiseTryPolyfill();
    await expect(
      // @ts-expect-error -- not in lib
      Promise.try(() => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });

  test('resolves async return value', async () => {
    installPromiseTryPolyfill();
    // @ts-expect-error -- not in lib
    const result = await Promise.try(async (x: number) => x * 2, 10);
    expect(result).toBe(20);
  });

  test('rejects when callback returns a rejected promise', async () => {
    installPromiseTryPolyfill();
    await expect(
      // @ts-expect-error -- not in lib
      Promise.try(() => Promise.reject(new Error('nested'))),
    ).rejects.toThrow('nested');
  });

  test('passes multiple arguments matching pdfjs pattern', async () => {
    installPromiseTryPolyfill();
    // pdfjs calls Promise.try(fn, e.data) and Promise.try(fn, e.data, sink)
    // @ts-expect-error -- not in lib
    const result = await Promise.try(
      (data: { x: number }, sink: { name: string }) => `${data.x}-${sink.name}`,
      { x: 42 },
      { name: 'test' },
    );
    expect(result).toBe('42-test');
  });
});
