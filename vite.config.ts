import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Marks the built page with its version: a hash of the page itself, which names
 * the script and the styles by their own hashes, so it changes with any of them.
 * Open pages load themselves again when it does (src/update.ts).
 */
const gameVersion: Plugin = {
  name: 'game-version',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => {
      const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
      return html.replace('</title>', `</title>\n    <meta name="game-version" content="${version}" />`);
    },
  },
};

export default defineConfig({
  // The page source lives in app/, so the repository root can hold the built site
  // that GitHub Pages serves ("Deploy from a branch", folder /).
  root: 'app',
  publicDir: '../public',
  // Relative asset paths, so the build works from any folder or host.
  base: './',
  plugins: [gameVersion],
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
