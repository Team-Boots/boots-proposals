import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import dotenv from 'dotenv';

// Load .env.local for integration tests (Supabase keys)
dotenv.config({ path: '.env.local' });

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./__tests__/setup.ts'],

    include: [
      '__tests__/**/*.{test,spec}.{ts,tsx}',
    ],
    exclude: ['__tests__/e2e/**', '__tests__/integration/**', 'node_modules', '.next'],

    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: [
        'lib/**/*.ts',
        'app/api/**/*.ts',
        'components/**/*.tsx',
      ],
      exclude: [
        'node_modules',
        '__tests__',
        '**/*.d.ts',
      ],
    },

    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
