import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

/*
 * No KV, R2, D1 or Durable Objects: nothing here is revalidated, so the
 * prerendered files are read straight from the static assets. That keeps the
 * deployment inside the Workers Free plan with no billable binding.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
