import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

// The relay's tests run inside the Workers runtime, against the Worker and
// Durable Object that wrangler.jsonc configures.
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
  test: {
    include: ['worker/**/*.test.ts'],
  },
});
