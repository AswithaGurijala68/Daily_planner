import {
  Bell,
  BellRing,
  CheckCircle2,
  Globe,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { usePlanner } from '../context/PlannerContext';
import type { NotificationPreferences } from '../types';
import {
  getBrowserPermissionStatus,
  isPushSupported,
  requestBrowserNotificationPermission,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from '../utils/notifications';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Australia/Sydney',
];

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const {
    notificationPrefs,
    updateNotificationPrefs,
    refreshAll,
    triggerInAppNotificationPreview,
  } = usePlanner();

  const [permStatus, setPermStatus] = useState(getBrowserPermissionStatus());
  const [pushBusy, setPushBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Profile form state
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [studyGoal, setStudyGoal] = useState(user?.studyGoal || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    setPermStatus(getBrowserPermissionStatus());
  }, []);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setStudyGoal(user.studyGoal || '');
    }
  }, [user]);

  const handleRequestBrowserPermission = async () => {
    setNotifError(null);
    const res = await requestBrowserNotificationPermission();
    setPermStatus(res);
    if (res === 'granted') {
      await updateNotificationPrefs({ browserEnabled: true });
    } else if (res === 'denied') {
      await updateNotificationPrefs({ browserEnabled: false });
      setNotifError(
        'Browser permission is blocked. Enable notifications in your browser site settings for this URL.',
      );
    } else {
      setNotifError('Permission was not granted yet. Browser notifications remain disabled.');
    }
  };

  const handleEnablePush = async () => {
    setNotifError(null);
    setTestResult(null);
    setPushBusy(true);
    try {
      const res = await subscribeToWebPush();
      setPermStatus(getBrowserPermissionStatus());
      if (!res.ok) {
        setNotifError(res.reason || 'Web Push subscription failed.');
      } else {
        await refreshAll();
        setTestResult('Web Push is active! Background reminders will be delivered even when the tab is closed.');
      }
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to subscribe to Web Push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setNotifError(null);
    try {
      await unsubscribeFromWebPush();
      await refreshAll();
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to unsubscribe.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestNotification = async () => {
    setNotifError(null);
    setTestResult(null);
    try {
      const res = await apiRequest<{
        subscriptionCount: number;
        pushSent: number;
        message: string;
      }>('/notifications/test', { method: 'POST', body: '{}' });

      triggerInAppNotificationPreview(
        'MissPravs Bell 🔔',
        'Doraemon says: Your scheduled & personal reminders are ready to keep you on track!',
      );
      setTestResult(res.message);
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Test notification failed.');
    }
  };

  const togglePref = (key: keyof NotificationPreferences, value: boolean) => {
    void updateNotificationPrefs({ [key]: value });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileStatus(null);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        studyGoal: studyGoal.trim() || null,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      setCurrentPassword('');
      setNewPassword('');
      setProfileStatus('Profile saved successfully.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const tzOptions = Array.from(
    new Set([notificationPrefs?.timezone || detectedTz, detectedTz, ...COMMON_TIMEZONES]),
  );

  const browserGranted = permStatus === 'granted';
  const pushTrulyActive =
    browserGranted &&
    Boolean(notificationPrefs?.pushEnabled) &&
    (notificationPrefs?.subscriptionCount ?? 0) > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Notification Permissions & Web Push Setup */}
      <section className="rounded-3xl bg-white border border-sky-100 shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
              <BellRing className="w-6 h-6 text-[#3B9AE1]" />
              Notification Settings
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Configure in-page reminders, Browser Notifications API, and background Web Push alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2B86D6] text-white text-xs font-bold shadow-xs"
          >
            <Bell className="w-4 h-4" />
            Test Notification
          </button>
        </div>

        {notifError && (
          <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
            {notifError}
          </div>
        )}

        {testResult && (
          <div role="status" className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs font-semibold text-sky-800">
            {testResult}
          </div>
        )}

        {/* Explicit Permission & Push Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-sky-100 bg-[#F8FBFF] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Browser Permission
              </span>
              {browserGranted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Granted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                  <ShieldAlert className="w-3.5 h-3.5" />{' '}
                  {permStatus === 'denied'
                    ? 'Blocked'
                    : permStatus === 'unsupported'
                    ? 'Unsupported'
                    : 'Permission Required'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {browserGranted
                ? 'Browser notifications are permitted for this site.'
                : permStatus === 'denied'
                ? 'Notifications are blocked by your browser. Click the lock/site-info icon in the address bar to allow notifications.'
                : 'Browser notification permission is required before OS-level alerts can appear while you study.'}
            </p>
            <div className="flex items-center gap-2">
              {!browserGranted && permStatus !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleRequestBrowserPermission()}
                  className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold"
                >
                  Grant Browser Permission
                </button>
              )}
              {browserGranted && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(notificationPrefs?.browserEnabled)}
                    onChange={(e) => togglePref('browserEnabled', e.target.checked)}
                    className="w-4 h-4 accent-sky-500 rounded"
                  />
                  Enable in-browser alerts
                </label>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-pink-100 bg-[#FFF8FB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Background Web Push
              </span>
              {pushTrulyActive ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Active ({notificationPrefs?.subscriptionCount})
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                  Not Subscribed
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isPushSupported()
                ? 'Subscribes this device to our backend scheduler via Service Worker + VAPID so reminders arrive even when the website is closed.'
                : 'Your current browser environment does not support PushManager.'}
            </p>
            <div className="flex items-center gap-2">
              {isPushSupported() && !pushTrulyActive && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void handleEnablePush()}
                  className="px-3.5 py-2 rounded-xl bg-pink-500 hover:bg-pink-600 text-white text-xs font-bold disabled:opacity-60"
                >
                  {pushBusy ? 'Subscribing...' : 'Enable Background Web Push'}
                </button>
              )}
              {pushTrulyActive && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void handleDisablePush()}
                  className="px-3.5 py-2 rounded-xl bg-white border border-pink-200 text-pink-700 hover:bg-pink-50 text-xs font-bold"
                >
                  Unsubscribe This Browser
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Detailed Reminder Preferences */}
        {notificationPrefs && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl border border-slate-100 p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-800">Session Reminders</h2>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pref-before" className="text-xs font-semibold text-slate-700">
                  Remind before session starts
                </label>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Minutes before session"
                    value={notificationPrefs.remindBeforeMinutes}
                    onChange={(e) =>
                      void updateNotificationPrefs({ remindBeforeMinutes: Number(e.target.value) })
                    }
                    className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                  >
                    <option value={5}>5m</option>
                    <option value={10}>10m</option>
                    <option value={15}>15m</option>
                    <option value={30}>30m</option>
                  </select>
                  <input
                    id="pref-before"
                    type="checkbox"
                    checked={notificationPrefs.remindBeforeSession}
                    onChange={(e) => togglePref('remindBeforeSession', e.target.checked)}
                    className="w-4 h-4 accent-sky-500"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Notify when session starts</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.remindOnStart}
                  onChange={(e) => togglePref('remindOnStart', e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pref-ending" className="text-xs font-semibold text-slate-700">
                  Notify when session is ending
                </label>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Minutes before session ends"
                    value={notificationPrefs.remindEndingMinutes}
                    onChange={(e) =>
                      void updateNotificationPrefs({ remindEndingMinutes: Number(e.target.value) })
                    }
                    className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                  >
                    <option value={5}>5m left</option>
                    <option value={10}>10m left</option>
                    <option value={15}>15m left</option>
                  </select>
                  <input
                    id="pref-ending"
                    type="checkbox"
                    checked={notificationPrefs.remindOnEnding}
                    onChange={(e) => togglePref('remindOnEnding', e.target.checked)}
                    className="w-4 h-4 accent-sky-500"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Notify when session finishes</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.remindOnEnd}
                  onChange={(e) => togglePref('remindOnEnd', e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Notify when next back-to-back session starts</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.remindNextSession}
                  onChange={(e) => togglePref('remindNextSession', e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-slate-100 p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-800">Wellness, Sound &amp; Quiet Hours</h2>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Lunch reminders</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.lunchReminders}
                  onChange={(e) => togglePref('lunchReminders', e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Short break reminders</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.breakReminders}
                  onChange={(e) => togglePref('breakReminders', e.target.checked)}
                  className="w-4 h-4 accent-orange-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                  Daily 100% completion celebration
                </span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.dailyCelebrationEnabled}
                  onChange={(e) => togglePref('dailyCelebrationEnabled', e.target.checked)}
                  className="w-4 h-4 accent-pink-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                  Gentle bell chime sound
                </span>
                <input
                  type="checkbox"
                  checked={notificationPrefs.soundEnabled}
                  onChange={(e) => togglePref('soundEnabled', e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer">
                  <span>Quiet hours (pause reminders)</span>
                  <input
                    type="checkbox"
                    checked={notificationPrefs.quietHoursEnabled}
                    onChange={(e) => togglePref('quietHoursEnabled', e.target.checked)}
                    className="w-4 h-4 accent-sky-500"
                  />
                </label>
                {notificationPrefs.quietHoursEnabled && (
                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="time"
                      aria-label="Quiet hours start"
                      value={notificationPrefs.quietHoursStart}
                      onChange={(e) =>
                        void updateNotificationPrefs({ quietHoursStart: e.target.value })
                      }
                      className="px-2 py-1 rounded-lg border border-slate-200"
                    />
                    <span className="text-slate-400">to</span>
                    <input
                      type="time"
                      aria-label="Quiet hours end"
                      value={notificationPrefs.quietHoursEnd}
                      onChange={(e) =>
                        void updateNotificationPrefs({ quietHoursEnd: e.target.value })
                      }
                      className="px-2 py-1 rounded-lg border border-slate-200"
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <label htmlFor="pref-tz" className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Globe className="w-3.5 h-3.5 text-sky-500" />
                  Timezone
                </label>
                <div className="flex gap-2">
                  <select
                    id="pref-tz"
                    value={notificationPrefs.timezone}
                    onChange={(e) => void updateNotificationPrefs({ timezone: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                  >
                    {tzOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void updateNotificationPrefs({ timezone: detectedTz })}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                  >
                    Detect
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Profile & Security Settings */}
      <section className="rounded-3xl bg-white border border-sky-100 shadow-sm p-6">
        <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-[#3B9AE1]" />
          Profile &amp; Account Security
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Signed in as <strong>{user?.email}</strong>. Your tasks and schedules are strictly isolated to your account.
        </p>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-5 space-y-4">
          {profileError && (
            <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
              {profileError}
            </div>
          )}
          {profileStatus && (
            <div role="status" className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-700">
              {profileStatus}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-bold text-slate-700 mb-1">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-goal" className="block text-xs font-bold text-slate-700 mb-1">
                Study Goal / Motto
              </label>
              <input
                id="prof-goal"
                type="text"
                value={studyGoal}
                onChange={(e) => setStudyGoal(e.target.value)}
                placeholder="e.g., Ace finals with calm daily focus"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="prof-cur-pwd" className="block text-xs font-bold text-slate-700 mb-1">
                Current Password (only to change password)
              </label>
              <input
                id="prof-cur-pwd"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-new-pwd" className="block text-xs font-bold text-slate-700 mb-1">
                New Password (min 8 chars)
              </label>
              <input
                id="prof-new-pwd"
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2B86D6] text-white text-sm font-bold shadow-xs"
          >
            Save Profile
          </button>
        </form>
      </section>
    </div>
  );
}
