// The bindings the relay tests see as cloudflare:test's env, from wrangler.jsonc.
import type { Env as RelayEnv } from './index';

declare global {
  namespace Cloudflare {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Env extends RelayEnv {}
  }
}
