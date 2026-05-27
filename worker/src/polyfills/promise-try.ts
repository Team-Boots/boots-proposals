// Polyfill: Promise.try (TC39 Stage 4 / ES2025)
// pdfjs-dist >=5.6 (bundled inside unpdf) uses Promise.try(), which requires
// Node >=22.6. The worker Dockerfile pins node:20-alpine. This shim bridges
// the gap until the Dockerfile is upgraded.
// Remove this file when the Dockerfile moves to node:22-alpine or later.
export function installPromiseTryPolyfill(): void {
  // @ts-expect-error -- Promise.try is not in the ES2022 lib; checking for it.
  if (typeof Promise.try === 'function') return;

  // @ts-expect-error -- Promise.try is not in the ES2022 lib; polyfilling it.
  Promise.try = function promiseTry<T, A extends unknown[]>(
    callbackFn: (...args: A) => T | PromiseLike<T>,
    ...args: A
  ): Promise<T> {
    return new Promise<T>((resolve) => resolve(callbackFn(...args)));
  };
}
