import { defineEnvVars } from '@sveltejs/kit/env';

// Optional: the NASA proxy falls back to DEMO_KEY without it.
export const variables = defineEnvVars({ NASA_API_KEY: { schema: (input) => input } });
