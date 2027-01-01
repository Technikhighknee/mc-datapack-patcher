import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** Reports of problems name the commit that the website was built from. */
function findRevision(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig({
  define: { __REVISION__: JSON.stringify(findRevision()) },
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
