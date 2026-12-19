import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { getTles, parseIds } from '#lib/server/tle.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ fetch, setHeaders, url }) => {
  const ids = parseIds(url.searchParams.get('ids'));
  if (!ids) error(400, 'Invalid catalog ids');
  setHeaders({ 'cache-control': 'public, max-age=900' });
  return Response.json(await getTles(fetch, ids, env.FEEDS));
};
