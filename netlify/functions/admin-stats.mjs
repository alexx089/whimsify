import {
  isAdminConfigured,
  extractSessionFromRequest,
  jsonResponse,
} from '../shared/auth.mjs';
import { readStats, resetAnalyticsStats } from '../shared/analyticsStore.mjs';

export default async (req) => {
  if (!isAdminConfigured()) {
    return jsonResponse(
      { error: 'ADMIN_PASSWORD is not configured in Environment Variables.' },
      503
    );
  }

  const session = extractSessionFromRequest(req);
  if (!session) {
    return jsonResponse({ error: 'Unauthorized. Please log in as admin.' }, 401);
  }

  if (req.method === 'GET') {
    try {
      const { stats, storageMode } = await readStats();
      return jsonResponse({
        stats,
        storageMode,
        serverTime: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error reading analytics stats:', err);
      return jsonResponse({ error: 'Failed to load analytics stats.' }, 500);
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { stats, storageMode } = await resetAnalyticsStats();
      return jsonResponse({
        reset: true,
        stats,
        storageMode,
      });
    } catch (err) {
      console.error('Error resetting analytics stats:', err);
      return jsonResponse({ error: 'Failed to reset analytics stats.' }, 500);
    }
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
};
