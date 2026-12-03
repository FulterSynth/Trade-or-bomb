import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The page source lives in app/, so the repository root can hold the built site
  // that GitHub Pages serves ("Deploy from a branch", folder /).
  root: 'app',
  publicDir: '../public',
  // Relative asset paths, so the build works from any folder or host.
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
  },
  test: {
    root: '.',
    include: ['tests/**/*.test.ts'],
  },
});
