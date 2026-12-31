import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  // Relative URLs work under any GitHub Pages base path, including forks.
  base: './',
  worker: { format: 'es' },
  build: {
    target: 'es2023',
    rollupOptions: { input: [page('index.html'), page('compatibility.html')] },
  },
  test: {
    include: ['tests/**/*.test.ts', 'patches/**/*.test.ts'],
  },
});
