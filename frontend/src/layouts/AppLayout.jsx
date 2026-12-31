import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  Building2,
  IndianRupee,
  ShieldCheck,
  Landmark,
  FileCheck2,
  Settings,
  BookOpen,
  Menu,
  X,
  LogOut,
  Shield,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import ThemeSwitcher from '../components/ui/ThemeSwitcher.jsx';

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/onboarding', label: 'Business Onboarding', icon: ClipboardCheck },
  { to: '/app/profile', label: 'Business Profile', icon: Building2 },
  { to: '/app/financials', label: 'Financial Records', icon: IndianRupee },
  { to: '/app/readiness', label: 'Credit Readiness', icon: ShieldCheck },
  { to: '/app/schemes', label: 'Credit Schemes', icon: Landmark },
  { to: '/app/consent', label: 'Consent & Data', icon: FileCheck2 },
  { to: '/app/how-it-works', label: 'How It Works', icon: BookOpen },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { businesses, activeBusiness, setActiveBusinessId } = useAppState();
  const { user, backendUser, signOut } = useAuth();
  const navigate = useNavigate();

  const userEmail = backendUser?.user?.email || user?.email || '';

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  function renderNavLinks(onNavigate) {
    return (
      <nav aria-label="Main navigation" className="space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <button
            type="button"
            onClick={() => navigate('/app/dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              CS
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900">CreditSetu</p>
              <p className="text-[11px] text-slate-500">MSME Credit Readiness</p>
            </div>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Shield className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Authenticated Session
            </div>
            {userEmail && (
              <p className="mt-1 truncate text-[11px] text-slate-500">{userEmail}</p>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <span className="text-base font-bold text-slate-900">CreditSetu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {businesses.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="active-business-select" className="sr-only">
                  Active Business
                </label>
                <select
                  id="active-business-select"
                  value={activeBusiness?.id || ''}
                  onChange={(e) => setActiveBusinessId(e.target.value)}
                  className="max-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 sm:max-w-xs"
                >
                  {businesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.business_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
