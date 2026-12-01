export type TrackEventName =
  | 'page_view'
  | 'photo_snap'
  | 'strip_download'
  | 'duo_room_created'
  | 'duo_room_joined';

export interface TrackEventMeta {
  mode?: 'photobooth' | 'duo' | 'mirror';
  frameId?: string;
  count?: number;
  capacity?: number;
}

const SESSION_VISIT_KEY = 'whimsy_visit_tracked';

/**
 * Sends a fire-and-forget anonymous usage event to the serverless analytics endpoint.
 * Never sends photos, names, or personal identifiers.
 */
export function trackEvent(event: TrackEventName, meta: TrackEventMeta = {}): void {
  try {
    // Only count one page_view per browser session to keep visitor counts clean
    if (event === 'page_view') {
      if (sessionStorage.getItem(SESSION_VISIT_KEY)) {
        return;
      }
      sessionStorage.setItem(SESSION_VISIT_KEY, '1');
    }

    const payload = JSON.stringify({ event, meta });
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Silently ignore telemetry errors so photobooth experience is never affected
    });
  } catch {
    // Ignore storage/network restrictions
  }
}
