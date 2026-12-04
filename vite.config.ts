import { defineConfig } from 'vitest/config';

// `base` is relative so the build works on GitHub Pages under /<repo>/ and from any static host.
export default defineConfig({
  base: './',
  test: { include: ['test/**/*.test.ts'] },
});
