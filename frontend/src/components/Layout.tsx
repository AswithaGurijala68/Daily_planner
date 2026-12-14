import {
  AlertCircle,
  Bell,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  LayoutDashboard,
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
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePlanner } from '../context/PlannerContext';
import { CelebrationModal } from './CelebrationModal';
import { DoraBellLogo } from './DoraemonDecor';
import { TaskModal, type TaskModalInitialState } from './TaskModal';
import { UndoToast } from './UndoToast';

interface LayoutProps {
  children: (openTaskModal: (initial: TaskModalInitialState) => void) => ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/weekly', label: 'Weekly Planner', icon: CalendarDays },
  { to: '/monthly', label: 'Monthly Planner', icon: CalendarRange },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Notifications & Profile', icon: Settings },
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
  } = usePlanner();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState<TaskModalInitialState | null>(null);

  const openTaskModal = (initial: TaskModalInitialState) => {
    setTaskModalState(initial);
  };

  return (
    <div className="min-h-dvh flex bg-[#F5FAFF] text-slate-800">
      <a href="#main-content" className="skip-link visually-hidden focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-xl focus:shadow-lg focus:font-bold">
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-sky-100 px-4 py-6 justify-between">
        <div>
          <Link to="/" className="flex items-center gap-3 px-2">
            <DoraBellLogo className="w-10 h-10 shrink-0" />
            <div>
              <span className="block text-lg font-extrabold text-slate-800 leading-none">
                PocketBell
              </span>
              <span className="text-[11px] font-semibold text-sky-500">
                Doraemon Student Planner
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="mt-8 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
                      isActive
                        ? 'bg-[#EBF6FF] text-[#2B86D6] shadow-xs'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#EBF6FF] to-[#FFF4F8] border border-sky-100 p-4">
          <p className="text-xs font-extrabold text-slate-700">Today's Pocket Tip</p>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Drag across empty hours to block study time, and remember to schedule short breaks!
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-sky-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-sky-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" className="lg:hidden flex items-center gap-2">
              <DoraBellLogo className="w-8 h-8" />
              <span className="font-extrabold text-base text-slate-800">PocketBell</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span>{liveNow.date}</span>
              <span>•</span>
              <span className="text-sky-600 font-bold">{liveNow.time12hWithSec}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Save Status Pill */}
            <div aria-live="polite" className="hidden sm:flex items-center">
              {saveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-bold border border-sky-100">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                  <Check className="w-3.5 h-3.5" />
                  Saved to MySQL
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Save failed
                </span>
              )}
            </div>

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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2B86D6] text-white text-xs sm:text-sm font-bold shadow-sm shadow-sky-200 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label="Account menu"
                className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-100 text-sm font-bold text-slate-700 transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-[#62B6F5] text-white flex items-center justify-center text-xs font-extrabold uppercase">
                  {user?.displayName?.[0] || 'S'}
                </span>
                <span className="hidden md:inline max-w-[120px] truncate">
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
                    to="/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-sky-50"
                  >
                    <UserIcon className="w-4 h-4 text-sky-500" />
                    Profile &amp; Notifications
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
            className="mx-4 sm:mx-6 mt-3 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-700"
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

        {/* In-Page Doraemon Reminder Toasts */}
        {inPageReminders.length > 0 && (
          <div
            aria-live="polite"
            className="fixed top-16 right-4 z-40 space-y-2 max-w-sm w-[calc(100vw-2rem)]"
          >
            {inPageReminders.map((rem) => (
              <div
                key={rem.id}
                className="rounded-2xl bg-white border-2 border-sky-200 shadow-lg p-3.5 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EBF6FF] text-[#2B86D6] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-extrabold text-slate-800">{rem.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">{rem.body}</p>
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

        {/* Main View */}
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children(openTaskModal)}
        </main>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[80vw] bg-white h-full shadow-2xl p-5 flex flex-col justify-between z-10">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <DoraBellLogo className="w-9 h-9" />
                  <span className="font-extrabold text-lg text-slate-800">PocketBell</span>
                </div>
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
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.to === '/'
                      ? location.pathname === '/'
                      : location.pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold ${
                        active
                          ? 'bg-[#EBF6FF] text-[#2B86D6]'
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

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Quick bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-sky-100 px-2 py-1.5 flex items-center justify-around"
      >
        {[
          { to: '/', label: 'Today', icon: LayoutDashboard },
          { to: '/weekly', label: 'Weekly', icon: CalendarDays },
          { to: '/monthly', label: 'Monthly', icon: CalendarRange },
          { to: '/settings', label: 'Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-bold ${
                  isActive ? 'text-[#2B86D6]' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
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
      <UndoToast />
      {/* Screen-reader friendly save status announcer */}
      <span className="visually-hidden" aria-live="polite">
        {saveStatus === 'saved' ? 'Changes saved to database.' : ''}
      </span>
      {saveStatus === 'saved' && (
        <span className="hidden" aria-hidden="true">
          <CheckCircle2 />
        </span>
      )}
    </div>
  );
}
