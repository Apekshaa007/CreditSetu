import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  Building2,
  IndianRupee,
  ShieldCheck,
  Calculator,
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
import BrandMark from '../components/brand/BrandMark.jsx';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/app/financials', label: 'Financial Records', icon: IndianRupee },
      { to: '/app/readiness', label: 'Credit Readiness', icon: ShieldCheck },
      { to: '/app/emi-calculator', label: 'EMI Calculator', icon: Calculator },
    ],
  },
  {
    label: 'Business & Trust',
    items: [
      { to: '/app/onboarding', label: 'Business Onboarding', icon: ClipboardCheck },
      { to: '/app/profile', label: 'Business Profile', icon: Building2 },
      { to: '/app/schemes', label: 'Credit Schemes', icon: Landmark },
      { to: '/app/consent', label: 'Consent & Data', icon: FileCheck2 },
      { to: '/app/how-it-works', label: 'How It Works', icon: BookOpen },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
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
      <nav aria-label="Main navigation" className="space-y-6 px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#DCE8DD]/55">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#28785B]/35 text-[#F8F7F1]'
                          : 'text-[#DCE8DD]/80 hover:bg-white/8 hover:text-[#F8F7F1]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#C76D4B]"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive
                              ? 'text-[#F8F7F1]'
                              : 'text-[#DCE8DD]/65 group-hover:text-[#F8F7F1]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F8F7F1] text-[#242923] lg:flex">
      <a
        href="#main-content"
        className="skip-link fixed top-3 left-3 z-[60] rounded-lg bg-[#173F35] px-4 py-2 text-xs font-medium text-[#F8F7F1] shadow-md"
      >
        Skip to main content
      </a>

      {/* Desktop Forest Sidebar */}
      <aside className="surface-forest-grain hidden border-r border-[#12332B] lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => navigate('/app/dashboard')}
            className="text-left focus-visible:outline-white"
          >
            <BrandMark inverted showSubtitle size="sm" subtitle="MSME Credit Platform" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-white/10 p-4">
          <div className="rounded-lg border border-white/10 bg-white/6 p-3 text-xs text-[#DCE8DD]/90">
            <div className="flex items-center gap-1.5 font-medium text-[#F8F7F1]">
              <Shield className="h-3.5 w-3.5 text-[#8EC5A9]" aria-hidden="true" />
              <span>Authenticated Session</span>
            </div>
            {userEmail && (
              <p className="mt-1 truncate text-[11px] text-[#DCE8DD]/70">{userEmail}</p>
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
            className="fixed inset-0 bg-[#173F35]/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="surface-forest-grain fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <BrandMark inverted size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[#DCE8DD] hover:bg-white/10 focus-visible:outline-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
            {userEmail && (
              <div className="border-t border-white/10 px-5 py-3 text-[11px] text-[#DCE8DD]/75">
                {userEmail}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E5E7DF] bg-[#F8F7F1]/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-[#D1D5C9] bg-white p-2 text-[#173F35] hover:bg-[#EDF3ED] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="lg:hidden">
              <BrandMark size="sm" />
            </div>

            {businesses.length > 0 && (
              <div className="hidden items-center gap-2 sm:flex">
                <label
                  htmlFor="active-business-select"
                  className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#68736B]"
                >
                  Business
                </label>
                <select
                  id="active-business-select"
                  value={activeBusiness?.id || ''}
                  onChange={(e) => setActiveBusinessId(e.target.value)}
                  className="max-w-[230px] rounded-lg border border-[#D1D5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#242923] transition hover:border-[#28785B] sm:max-w-xs"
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

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D1D5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#242923] transition hover:border-[#173F35]/40 hover:bg-[#F1EFE6]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#68736B]" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Mobile business switcher strip */}
        {businesses.length > 0 && (
          <div className="border-b border-[#E5E7DF] bg-[#F1EFE6]/70 px-4 py-2 sm:hidden">
            <label htmlFor="active-business-select-mobile" className="sr-only">
              Active Business
            </label>
            <select
              id="active-business-select-mobile"
              value={activeBusiness?.id || ''}
              onChange={(e) => setActiveBusinessId(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5C9] bg-white px-3 py-2 text-xs font-medium text-[#242923]"
            >
              {businesses.map((biz) => (
                <option key={biz.id} value={biz.id}>
                  {biz.business_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <main id="main-content" className="flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
