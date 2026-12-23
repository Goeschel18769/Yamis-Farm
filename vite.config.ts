import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works on any host or sub-folder.
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
