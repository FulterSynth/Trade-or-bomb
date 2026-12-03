import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build works from any folder or host.
  base: './',
  build: {
    target: 'es2022',
  },
});
