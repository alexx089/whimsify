import React, { useState, useEffect, useCallback } from 'react';
import { AdminAnalyticsStats } from '../types';
import { FRAMES } from '../utils/framesAndStickers';
import {
  Lock,
  Unlock,
  Eye,
  EyeOff,
  RefreshCw,
  LogOut,
  Users,
  Camera,
  Download,
  Video,
  CircleDot,
  Sparkles,
  Trash2,
  ShieldAlert,
  ArrowLeft,
  BarChart3,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface AdminDashboardProps {
  onNavigateHome: () => void;
}

const FRAME_NAME_MAP: Record<string, string> = {
  ...Object.fromEntries(FRAMES.map((f) => [f.id, f.name])),
  'traffic-red': 'Road Convex Mirror',
  'vintage-gold': 'Vintage Gold Mirror',
  'pearl-bubble': 'Pearl Bubble Mirror',
  'pastel-ribbon': 'Pastel Ribbon Mirror',
};

const EVENT_LABELS: Record<string, string> = {
  page_view: 'Visited Whimsy Booth',
  photo_snap: 'Snapped a photo',
  strip_download: 'Downloaded keepsake',
  duo_room_created: 'Created a Group Call room',
  duo_room_joined: 'Joined a Group Call room',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigateHome }) => {
  const [checkingSession, setCheckingSession] = useState(true);
  const [isConfigured, setIsConfigured] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [stats, setStats] = useState<AdminAnalyticsStats | null>(null);
  const [storageMode, setStorageMode] = useState<string>('');
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const fetchStats = useCallback(async () => {
    setIsLoadingStats(true);
    setStatsError(null);
    try {
      const res = await fetch('/api/admin-stats', {
        method: 'GET',
        credentials: 'include',
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setStatsError(data?.error || 'Could not load analytics.');
        return;
      }
      setStats(data.stats);
      setStorageMode(data.storageMode || 'netlify-blobs');
    } catch {
      setStatsError('Network error loading admin analytics.');
    } finally {
      setIsLoadingStats(false);
    }
  }, []);

  const checkAuthSession = useCallback(async () => {
    setCheckingSession(true);
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'GET',
        credentials: 'include',
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAuthError('Admin backend endpoints are unavailable in this static environment.');
        setCheckingSession(false);
        return;
      }
      const data = await res.json();
      setIsConfigured(Boolean(data.configured));
      setIsAuthenticated(Boolean(data.authenticated));
      if (data.authenticated) {
        await fetchStats();
      }
    } catch {
      setAuthError('Unable to reach authentication service.');
    } finally {
      setCheckingSession(false);
    }
  }, [fetchStats]);

  useEffect(() => {
    checkAuthSession();
  }, [checkAuthSession]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || isLoggingIn) return;

    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data.configured === 'boolean') {
          setIsConfigured(data.configured);
        }
        setAuthError(data?.error || 'Login failed.');
        return;
      }
      setPassword('');
      setIsAuthenticated(true);
      await fetchStats();
    } catch {
      setAuthError('Failed to connect to login endpoint.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin-auth', {
        method: 'DELETE',
        credentials: 'include',
      });
    } finally {
      setIsAuthenticated(false);
      setStats(null);
      setConfirmReset(false);
    }
  };

  const handleResetStats = async () => {
    setIsResetting(true);
    try {
      const res = await fetch('/api/admin-stats', {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setConfirmReset(false);
      }
    } finally {
      setIsResetting(false);
    }
  };

  // Loading session state
  if (checkingSession) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#F6DCE5] border-t-[#8C4D64] animate-spin mb-4" />
        <p className="font-handwritten text-2xl text-[#51465A]">Verifying owner access...</p>
      </div>
    );
  }

  // Admin Login / Configuration Gate
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <button
          onClick={onNavigateHome}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7B6F85] hover:text-[#51465A] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Whimsy Booth</span>
        </button>

        <div className="bg-white rounded-3xl p-8 border-2 border-[#F6DCE5] shadow-soft-lg relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-[#F6DCE5] via-[#DDD5F5] to-[#FFF0B8]" />

          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F6DCE5] to-[#DDD5F5] flex items-center justify-center mx-auto mb-4 shadow-sm border border-white">
            <Lock className="w-7 h-7 text-[#8C4D64]" />
          </div>

          <h1 className="font-handwritten text-3xl font-bold text-center text-[#51465A] mb-1">
            Owner Admin Lounge
          </h1>
          <p className="text-xs text-center text-[#7B6F85] mb-6">
            Private analytics & studio metrics — verified server-side.
          </p>

          {!isConfigured ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Admin Password Not Set Yet</span>
              </div>
              <p className="leading-relaxed">
                For your security, no default password exists in code. To unlock your Admin Page:
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Open your site in the <strong>Netlify Dashboard</strong>.</li>
                <li>Go to <strong>Site configuration → Environment variables</strong>.</li>
                <li>Add <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200 font-mono">ADMIN_PASSWORD</code> with your secret password.</li>
                <li>Trigger a redeploy in Netlify, then log in here!</li>
              </ol>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#51465A] mb-1.5">
                  Owner Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your secret admin password"
                    autoFocus
                    className="w-full px-4 py-3 pr-11 rounded-xl border border-[#DDD5F5] focus:outline-none focus:ring-2 focus:ring-[#E89CB5] text-sm bg-[#FFF9F0]/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7B6F85] hover:text-[#51465A]"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn || !password.trim()}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#8C4D64] to-[#584C7B] hover:opacity-95 disabled:opacity-50 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Unlock className="w-4 h-4" />
                <span>{isLoggingIn ? 'Unlocking...' : 'Unlock Admin Dashboard'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  const sortedFrames = stats
    ? Object.entries(stats.frameUsage)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
    : [];
  const maxFrameCount = sortedFrames[0]?.[1] || 1;

  const totalModeSnaps = stats
    ? stats.modeUsage.photobooth + stats.modeUsage.duo + stats.modeUsage.mirror
    : 0;

  const dailyRows = stats
    ? Object.entries(stats.daily)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 7)
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F6DCE5] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F6DCE5] to-[#DDD5F5] flex items-center justify-center text-lg border border-white shadow-xs">
              👑
            </span>
            <h1 className="font-handwritten text-3xl sm:text-4xl font-bold text-[#51465A]">
              Whimsy Booth Admin Dashboard
            </h1>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>Owner Verified</span>
            </span>
          </div>
          <p className="text-xs text-[#7B6F85] mt-1 flex items-center gap-2">
            <span>Global anonymous visitor & studio analytics</span>
            {storageMode && (
              <>
                <span>•</span>
                <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-[#DDD5F5]">
                  Storage: {storageMode === 'netlify-blobs' ? 'Netlify Blobs' : 'Local Dev Store'}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchStats}
            disabled={isLoadingStats}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF5F8] border border-[#DDD5F5] text-xs font-semibold text-[#51465A] flex items-center gap-1.5 shadow-xs transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStats ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-600 flex items-center gap-1.5 shadow-xs transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Stats</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl">
              <span className="text-[11px] font-bold text-rose-700">Clear all?</span>
              <button
                onClick={handleResetStats}
                disabled={isResetting}
                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700"
              >
                {isResetting ? '...' : 'Yes'}
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 rounded-lg bg-white text-stone-600 text-[11px] font-bold border border-stone-200"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl bg-[#51465A] hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock & Log Out</span>
          </button>
        </div>
      </div>

      {statsError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{statsError}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Total Visits',
            value: stats?.totalVisits ?? 0,
            icon: <Users className="w-5 h-5 text-[#8C4D64]" />,
            bg: 'bg-[#FFF5F8]',
            border: 'border-[#F6DCE5]',
          },
          {
            label: 'Photos Snapped',
            value: stats?.totalPhotosSnapped ?? 0,
            icon: <Camera className="w-5 h-5 text-[#584C7B]" />,
            bg: 'bg-[#F7F5FE]',
            border: 'border-[#DDD5F5]',
          },
          {
            label: 'Keepsakes Saved',
            value: stats?.totalDownloads ?? 0,
            icon: <Download className="w-5 h-5 text-[#3E5E45]" />,
            bg: 'bg-[#F2FAF4]',
            border: 'border-[#D8EBDD]',
          },
          {
            label: 'Party Call Rooms',
            value: stats?.duoRoomsCreated ?? 0,
            sub: `${stats?.duoRoomsJoined ?? 0} friend joins`,
            icon: <Video className="w-5 h-5 text-pink-600" />,
            bg: 'bg-pink-50/70',
            border: 'border-pink-200',
          },
          {
            label: 'Mirror Selfies',
            value: stats?.mirrorSelfiesSnapped ?? 0,
            icon: <CircleDot className="w-5 h-5 text-[#BA751B]" />,
            bg: 'bg-[#FFFDF2]',
            border: 'border-[#FFF0B8]',
          },
        ].map((card, i) => (
          <div
            key={i}
            className={`${card.bg} border-2 ${card.border} rounded-2xl p-4 shadow-xs flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#7B6F85]">{card.label}</span>
              <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shadow-xs">
                {card.icon}
              </div>
            </div>
            <div>
              <div className="text-3xl font-display font-bold text-[#51465A]">
                {card.value.toLocaleString()}
              </div>
              {card.sub && (
                <div className="text-[11px] text-[#7B6F85] mt-0.5 font-medium">{card.sub}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Mode Breakdown + Popular Frames */}
        <div className="lg:col-span-7 space-y-6">
          {/* Mode Usage */}
          <div className="bg-white rounded-3xl p-6 border border-[#DDD5F5] shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-[#8C4D64]" />
              <h2 className="font-display font-bold text-base text-[#51465A]">
                Snaps by Studio Mode
              </h2>
            </div>
            <div className="space-y-3">
              {[
                { key: 'photobooth', label: 'Classic Photobooth', value: stats?.modeUsage.photobooth ?? 0, color: 'bg-[#E89CB5]' },
                { key: 'duo', label: 'Party / Duo Video Call', value: stats?.modeUsage.duo ?? 0, color: 'bg-[#A78BFA]' },
                { key: 'mirror', label: 'Convex Mirror Magic', value: stats?.modeUsage.mirror ?? 0, color: 'bg-[#F59E0B]' },
              ].map((row) => {
                const pct = totalModeSnaps > 0 ? Math.round((row.value / totalModeSnaps) * 100) : 0;
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#51465A]">
                      <span>{row.label}</span>
                      <span className="font-mono text-[#7B6F85]">
                        {row.value} snaps ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#FAF7F2] rounded-full overflow-hidden border border-[#F6DCE5]/60">
                      <div
                        className={`h-full ${row.color} rounded-full transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Popular Frames */}
          <div className="bg-white rounded-3xl p-6 border border-[#DDD5F5] shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="font-display font-bold text-base text-[#51465A]">
                Most Popular Frames
              </h2>
            </div>

            {sortedFrames.length === 0 ? (
              <p className="text-xs text-[#7B6F85] py-4 text-center">
                No frame data recorded yet. Once visitors snap or save strips, top frames will appear here!
              </p>
            ) : (
              <div className="space-y-2.5">
                {sortedFrames.map(([frameId, count]) => {
                  const pct = Math.max(6, Math.round((count / maxFrameCount) * 100));
                  return (
                    <div key={frameId} className="flex items-center gap-3 text-xs">
                      <span className="w-40 truncate font-semibold text-[#51465A]">
                        {FRAME_NAME_MAP[frameId] || frameId}
                      </span>
                      <div className="flex-1 h-2.5 bg-[#FAF7F2] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#F6DCE5] to-[#A78BFA] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono font-bold text-[#8C4D64]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Daily Activity + Recent Activity Feed */}
        <div className="lg:col-span-5 space-y-6">
          {/* Last 7 Days Table */}
          <div className="bg-white rounded-3xl p-6 border border-[#DDD5F5] shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-[#10B981]" />
              <h2 className="font-display font-bold text-base text-[#51465A]">
                Recent Daily Summary
              </h2>
            </div>

            {dailyRows.length === 0 ? (
              <p className="text-xs text-[#7B6F85] py-4 text-center">No daily metrics yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[#F6DCE5] text-[#7B6F85] font-mono text-[11px]">
                      <th className="pb-2">Date</th>
                      <th className="pb-2 text-right">Visits</th>
                      <th className="pb-2 text-right">Snaps</th>
                      <th className="pb-2 text-right">Saves</th>
                      <th className="pb-2 text-right">Rooms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FAF7F2]">
                    {dailyRows.map(([date, b]) => (
                      <tr key={date} className="text-[#51465A]">
                        <td className="py-2 font-mono text-[11px]">{date}</td>
                        <td className="py-2 text-right font-semibold">{b.visits}</td>
                        <td className="py-2 text-right font-semibold">{b.snaps}</td>
                        <td className="py-2 text-right font-semibold">{b.downloads}</td>
                        <td className="py-2 text-right font-semibold">{b.duoRooms}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Anonymous Activity */}
          <div className="bg-white rounded-3xl p-6 border border-[#DDD5F5] shadow-xs">
            <h2 className="font-display font-bold text-base text-[#51465A] mb-3">
              Recent Activity Stream
            </h2>

            {!stats?.recentEvents?.length ? (
              <p className="text-xs text-[#7B6F85] py-4 text-center">
                Waiting for live activity...
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {stats.recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-[#FAF7F2] border border-[#F6DCE5]/60"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#51465A] truncate">
                        {EVENT_LABELS[ev.event] || ev.event}
                      </p>
                      <p className="text-[10px] text-[#7B6F85] truncate">
                        {[
                          ev.mode ? `mode: ${ev.mode}` : null,
                          ev.frameId ? `frame: ${FRAME_NAME_MAP[ev.frameId] || ev.frameId}` : null,
                          ev.capacity ? `max ${ev.capacity} friends` : null,
                        ]
                          .filter(Boolean)
                          .join(' • ') || 'anonymous session'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-[#A399AB] shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
