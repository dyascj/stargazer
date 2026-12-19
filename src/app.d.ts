// Bindings from wrangler.jsonc.
declare module 'cloudflare:workers' {
  export const env: { FEEDS: import('@cloudflare/workers-types').KVNamespace };
}
