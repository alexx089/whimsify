import { recordAnalyticsEvent } from '../shared/analyticsStore.mjs';
import { jsonResponse } from '../shared/auth.mjs';

const ALLOWED_EVENTS = new Set([
  'page_view',
  'photo_snap',
  'strip_download',
  'duo_room_created',
  'duo_room_joined',
]);

export default async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const event = typeof body?.event === 'string' ? body.event : '';
  if (!ALLOWED_EVENTS.has(event)) {
    return jsonResponse({ error: 'Unsupported analytics event' }, 400);
  }

  try {
    await recordAnalyticsEvent({
      event,
      meta: typeof body?.meta === 'object' && body.meta !== null ? body.meta : {},
    });
    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('Analytics track error:', err);
    return jsonResponse({ error: 'Failed to record analytics event' }, 500);
  }
};
