import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'docs',
    sourcemap: true
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});
