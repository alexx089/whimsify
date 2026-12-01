import { getStore } from '@netlify/blobs';
import fs from 'node:fs/promises';
import path from 'node:path';

const STORE_NAME = 'whimsy-analytics';
const STATS_KEY = 'stats-v1';
const LOCAL_FALLBACK_PATH = path.resolve(process.cwd(), '.netlify', 'local-analytics.json');

export function createEmptyStats() {
  return {
    version: 1,
    totalVisits: 0,
    totalPhotosSnapped: 0,
    totalDownloads: 0,
    duoRoomsCreated: 0,
    duoRoomsJoined: 0,
    mirrorSelfiesSnapped: 0,
    modeUsage: {
      photobooth: 0,
      duo: 0,
      mirror: 0,
    },
    frameUsage: {},
    daily: {},
    recentEvents: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeStats(raw) {
  const base = createEmptyStats();
  if (!raw || typeof raw !== 'object') return base;

  return {
    ...base,
    ...raw,
    modeUsage: {
      ...base.modeUsage,
      ...(raw.modeUsage || {}),
    },
    frameUsage: { ...(raw.frameUsage || {}) },
    daily: { ...(raw.daily || {}) },
    recentEvents: Array.isArray(raw.recentEvents) ? raw.recentEvents : [],
  };
}

function pruneDailyBuckets(daily) {
  const keys = Object.keys(daily).sort();
  if (keys.length <= 30) return daily;
  const trimmed = {};
  for (const key of keys.slice(-30)) {
    trimmed[key] = daily[key];
  }
  return trimmed;
}

function applyEvent(stats, eventPayload) {
  const next = normalizeStats(stats);
  const { event, meta = {} } = eventPayload;
  const today = new Date().toISOString().slice(0, 10);

  if (!next.daily[today]) {
    next.daily[today] = { visits: 0, snaps: 0, downloads: 0, duoRooms: 0 };
  }

  const mode = typeof meta.mode === 'string' && ['photobooth', 'duo', 'mirror'].includes(meta.mode)
    ? meta.mode
    : undefined;
  const frameId = typeof meta.frameId === 'string' && meta.frameId.length <= 40 ? meta.frameId : undefined;
  const count = typeof meta.count === 'number' && Number.isFinite(meta.count)
    ? Math.max(1, Math.min(10, Math.round(meta.count)))
    : 1;

  switch (event) {
    case 'page_view':
      next.totalVisits += 1;
      next.daily[today].visits += 1;
      break;
    case 'photo_snap':
      next.totalPhotosSnapped += count;
      next.daily[today].snaps += count;
      if (mode) {
        next.modeUsage[mode] = (next.modeUsage[mode] || 0) + count;
      }
      if (mode === 'mirror') {
        next.mirrorSelfiesSnapped += count;
      }
      if (frameId) {
        next.frameUsage[frameId] = (next.frameUsage[frameId] || 0) + 1;
      }
      break;
    case 'strip_download':
      next.totalDownloads += 1;
      next.daily[today].downloads += 1;
      if (frameId) {
        next.frameUsage[frameId] = (next.frameUsage[frameId] || 0) + 1;
      }
      break;
    case 'duo_room_created':
      next.duoRoomsCreated += 1;
      next.daily[today].duoRooms += 1;
      break;
    case 'duo_room_joined':
      next.duoRoomsJoined += 1;
      break;
    default:
      return next;
  }

  next.daily = pruneDailyBuckets(next.daily);

  const eventEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    event,
    mode: mode || null,
    frameId: frameId || null,
    count: event === 'photo_snap' ? count : null,
    capacity: typeof meta.capacity === 'number' ? meta.capacity : null,
    timestamp: new Date().toISOString(),
  };

  next.recentEvents = [eventEntry, ...next.recentEvents].slice(0, 25);
  next.updatedAt = new Date().toISOString();
  return next;
}

function getNetlifyBlobStore() {
  return getStore({ name: STORE_NAME, consistency: 'strong' });
}

function isMissingBlobsEnv(err) {
  return (
    err?.name === 'MissingBlobsEnvironmentError' ||
    String(err?.message || '').includes('MissingBlobsEnvironmentError') ||
    String(err?.message || '').includes('environment has not been configured')
  );
}

async function readLocalFallback() {
  try {
    const raw = await fs.readFile(LOCAL_FALLBACK_PATH, 'utf8');
    return normalizeStats(JSON.parse(raw));
  } catch {
    return createEmptyStats();
  }
}

async function writeLocalFallback(stats) {
  await fs.mkdir(path.dirname(LOCAL_FALLBACK_PATH), { recursive: true });
  await fs.writeFile(LOCAL_FALLBACK_PATH, JSON.stringify(stats, null, 2), 'utf8');
}

export async function readStats() {
  try {
    const store = getNetlifyBlobStore();
    const data = await store.get(STATS_KEY, { type: 'json' });
    return {
      stats: normalizeStats(data),
      storageMode: 'netlify-blobs',
    };
  } catch (err) {
    if (isMissingBlobsEnv(err) && !process.env.NETLIFY) {
      return {
        stats: await readLocalFallback(),
        storageMode: 'local-file',
      };
    }
    throw err;
  }
}

export async function recordAnalyticsEvent(eventPayload) {
  try {
    const store = getNetlifyBlobStore();

    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await store.getWithMetadata(STATS_KEY, { type: 'json' });
      const current = normalizeStats(existing?.data);
      const updated = applyEvent(current, eventPayload);

      const writeRes = existing?.etag
        ? await store.setJSON(STATS_KEY, updated, { onlyIfMatch: existing.etag })
        : await store.setJSON(STATS_KEY, updated, { onlyIfNew: true });

      if (writeRes?.modified) {
        return updated;
      }
      // Small backoff on concurrent write contention
      await new Promise((r) => setTimeout(r, 25 + Math.random() * 50));
    }

    // Fallback final overwrite if high contention
    const latest = await store.get(STATS_KEY, { type: 'json' });
    const updated = applyEvent(normalizeStats(latest), eventPayload);
    await store.setJSON(STATS_KEY, updated);
    return updated;
  } catch (err) {
    if (isMissingBlobsEnv(err) && !process.env.NETLIFY) {
      const current = await readLocalFallback();
      const updated = applyEvent(current, eventPayload);
      await writeLocalFallback(updated);
      return updated;
    }
    throw err;
  }
}

export async function resetAnalyticsStats() {
  const fresh = createEmptyStats();
  try {
    const store = getNetlifyBlobStore();
    await store.setJSON(STATS_KEY, fresh);
    return { stats: fresh, storageMode: 'netlify-blobs' };
  } catch (err) {
    if (isMissingBlobsEnv(err) && !process.env.NETLIFY) {
      await writeLocalFallback(fresh);
      return { stats: fresh, storageMode: 'local-file' };
    }
    throw err;
  }
}
