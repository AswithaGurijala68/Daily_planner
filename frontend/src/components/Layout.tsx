import {
  AlertCircle,
  Bell,
  CalendarDays,
  CalendarRange,
  Check,
  CheckSquare,
  Clock,
  Home,
  ListTodo,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Settings,
  Tags,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePlanner } from '../context/PlannerContext';
import { CelebrationModal } from './CelebrationModal';
import { MissPravsBrand } from './DoraemonDecor';
import { TaskCelebrationOverlay } from './TaskCelebrationOverlay';
import { TaskModal, type TaskModalInitialState } from './TaskModal';
import { UndoToast } from './UndoToast';

interface LayoutProps {
  children: (openTaskModal: (initial: TaskModalInitialState) => void) => ReactNode;
}

const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/weekly', label: 'Weekly Planner', icon: CalendarDays, end: false },
  { to: '/monthly', label: 'Monthly Planner', icon: CalendarRange, end: false },
  { to: '/personal', label: 'Personal Tasks', icon: ListTodo, end: false },
  { to: '/pending', label: 'Pending Tasks', icon: CheckSquare, end: false },
];

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const {
    saveStatus,
    saveError,
    clearSaveError,
    liveNow,
    inPageReminders,
    dismissReminderBanner,
    togglePersonalTaskStatus,
    pendingPersonalCount,
    pushInitStatus,
    pushInitReason,
    pushBannerDismissed,
    enablePushFromBanner,
    dismissPushBanner,
  } = usePlanner();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState<TaskModalInitialState | null>(null);

  const openTaskModal = (initial: TaskModalInitialState) => {
    setTaskModalState(initial);
  };

  return (
    <div className="min-h-dvh flex flex-col doraemon-sky-bg text-slate-800">
      <a
        href="#main-content"
        className="skip-link visually-hidden focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-xl focus:shadow-lg focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Compact Full-Width Top Navigation Bar (No bulky sidebar) */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-sky-100/90 px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-1.5 rounded-xl text-slate-600 hover:bg-sky-50"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Top-left compact Home button + MissPravs Branding */}
          <Link
            to="/"
            aria-label="Go to MissPravs Home"
            className="inline-flex items-center gap-2 px-2 py-1 rounded-2xl hover:bg-sky-50/80 transition-colors shrink-0"
          >
            <MissPravsBrand compact />
          </Link>

          {/* Compact Horizontal Pill Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 ml-2">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      isActive
                        ? 'bg-[#56B4F9] text-white shadow-xs shadow-sky-200'
                        : 'text-slate-600 hover:bg-sky-50 hover:text-sky-700'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.to === '/personal' && pendingPersonalCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-pink-500 text-white text-[10px] font-extrabold">
                      {pendingPersonalCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Right Controls: Save Pill, Clock, Quick Add, Categories/Settings, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div aria-live="polite" className="hidden xl:flex items-center">
            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold border border-sky-100">
                <Loader2 className="w-3 h-3 animate-spin" />
                Saving
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                <Check className="w-3 h-3" />
                Saved
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                <AlertCircle className="w-3 h-3" />
                Save failed
              </span>
            )}
          </div>

          <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50/80 border border-sky-100 text-[11px] font-bold text-sky-700">
            <Clock className="w-3 h-3" />
            {liveNow.time12hWithSec}
          </span>

          <button
            type="button"
            onClick={() =>
              openTaskModal({
                mode: 'create',
                startDate: liveNow.date,
                startTime: '09:00',
                endTime: '10:00',
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#3B9AE1] to-[#56B4F9] hover:from-[#2B86D6] hover:to-[#3B9AE1] text-white text-xs font-bold shadow-xs transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Session</span>
          </button>

          <Link
            to="/categories"
            aria-label="Task Categories"
            title="Categories"
            className={`hidden sm:inline-flex p-2 rounded-xl border transition-colors ${
              location.pathname === '/categories'
                ? 'bg-pink-50 border-pink-200 text-pink-600'
                : 'bg-white border-sky-100 text-slate-500 hover:text-sky-600 hover:bg-sky-50'
            }`}
          >
            <Tags className="w-4 h-4" />
          </Link>

          <Link
            to="/settings"
            aria-label="Notification & Profile Settings"
            title="Settings & Notifications"
            className={`hidden sm:inline-flex p-2 rounded-xl border transition-colors ${
              location.pathname === '/settings'
                ? 'bg-pink-50 border-pink-200 text-pink-600'
                : 'bg-white border-sky-100 text-slate-500 hover:text-sky-600 hover:bg-sky-50'
            }`}
          >
            <Settings className="w-4 h-4" />
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              aria-label="Account menu"
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-100 text-xs font-bold text-slate-700 transition-colors"
            >
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#56B4F9] to-[#FF8FB8] text-white flex items-center justify-center text-[11px] font-extrabold uppercase">
                {user?.displayName?.[0] || 'M'}
              </span>
              <span className="hidden xl:inline max-w-[100px] truncate">
                {user?.displayName}
              </span>
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-xl border border-sky-100 p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-800 truncate">{user?.displayName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                </div>
                <Link
                  to="/categories"
                  onClick={() => setProfileMenuOpen(false)}
                  className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-sky-50"
                >
                  <Tags className="w-4 h-4 text-pink-500" />
                  Categories
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-sky-50"
                >
                  <UserIcon className="w-4 h-4 text-sky-500" />
                  Notifications &amp; Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    void logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Database Save Error Banner */}
      {saveError && (
        <div
          role="alert"
          className="mx-3 sm:mx-5 mt-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-700"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={clearSaveError}
            className="text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Non-intrusive Auto Push Notification Setup Banner (only when permission needed or blocked) */}
      {!pushBannerDismissed &&
        (pushInitStatus === 'needs_permission' || pushInitStatus === 'denied') && (
          <div className="mx-3 sm:mx-5 mt-2 rounded-2xl bg-gradient-to-r from-[#EAF5FF] to-[#FFF2F7] border border-sky-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Bell className="w-4 h-4 text-[#2478CC] shrink-0" />
              <span>
                {pushInitStatus === 'needs_permission'
                  ? 'Enable browser push notifications so Doraemon can remind you even when MissPravs is closed.'
                  : pushInitReason ||
                    'Browser notifications are currently blocked. Allow them in your browser site settings to receive background reminders.'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {pushInitStatus === 'needs_permission' ? (
                <button
                  type="button"
                  onClick={() => void enablePushFromBanner()}
                  className="px-3 py-1 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white font-bold"
                >
                  Enable Notifications
                </button>
              ) : (
                <Link
                  to="/settings"
                  className="px-3 py-1 rounded-xl bg-white border border-sky-200 text-sky-700 font-bold hover:bg-sky-50"
                >
                  Notification Guide
                </Link>
              )}
              <button
                type="button"
                onClick={dismissPushBanner}
                aria-label="Dismiss notification banner"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* In-Page Doraemon Reminder Toasts */}
      {inPageReminders.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-14 right-4 z-40 space-y-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {inPageReminders.map((rem) => (
            <div
              key={rem.id}
              className="rounded-2xl bg-white/95 backdrop-blur-md border-2 border-sky-200 shadow-xl p-3.5 flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-[#EAF5FF] text-[#2478CC] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-slate-800">{rem.title}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">{rem.body}</p>
                {rem.sessionKind === 'personal' && rem.personalTaskId && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void togglePersonalTaskStatus(rem.personalTaskId!, 'completed');
                        dismissReminderBanner(rem.id);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      Mark as Completed
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dismissReminderBanner(rem.id);
                        navigate(`/personal?action=snooze&taskId=${encodeURIComponent(rem.personalTaskId!)}`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 text-[11px] font-bold"
                    >
                      Remind Me Again
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissReminderBanner(rem.id)}
                aria-label="Dismiss reminder"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Full-Window Main Content Area */}
      <main
        id="main-content"
        tabIndex={-1}
        key={location.pathname}
        className="flex-1 w-full px-2 sm:px-4 lg:px-5 py-3 pb-20 lg:pb-4 page-transition flex flex-col min-w-0"
      >
        {children(openTaskModal)}
      </main>

      {/* Mobile Slide Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl p-5 flex flex-col justify-between z-10">
            <div>
              <div className="flex items-center justify-between">
                <MissPravsBrand compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav aria-label="Mobile" className="mt-6 space-y-1.5">
                {[
                  ...PRIMARY_NAV,
                  { to: '/categories', label: 'Categories', icon: Tags, end: false },
                  { to: '/settings', label: 'Notifications & Profile', icon: Settings, end: false },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = item.end
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold ${
                        active
                          ? 'bg-[#EAF5FF] text-[#2478CC]'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void logout();
              }}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 text-rose-600 font-bold text-sm"
            >
              <LogOut className="w-4 h-4" />
              Log out
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Quick bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-sky-100 px-1 py-1.5 flex items-center justify-around"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold ${
                  isActive ? 'text-[#2478CC]' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[60px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>

      <TaskModal
        open={Boolean(taskModalState)}
        initial={taskModalState}
        onClose={() => setTaskModalState(null)}
      />
      <CelebrationModal />
      <TaskCelebrationOverlay />
      <UndoToast />
    </div>
  );
}
