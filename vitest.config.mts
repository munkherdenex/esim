import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    // Unit tests never connect; the pool is lazy, but env validation needs a URL.
    env: {
      DATABASE_URL: 'postgres://test:test@127.0.0.1:1/test',
      APP_URL: 'https://holbo.test',
      NODE_ENV: 'test',
    },
  },
});
