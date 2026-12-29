import React, {useState} from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardPlus,
  Info,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ScanLine,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useEcoShield} from '../context/EcoShieldContext';
import {HEADER_THEMES, type HeaderAccent} from './HeaderBox';
import type {NavPage} from '../types';

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
}

const PRIMARY_NAV: NavItem[] = [
  {id: 'overview', label: 'Overview', icon: LayoutDashboard},
  {id: 'scanner', label: 'AI Waste Scanner', icon: ScanLine},
  {id: 'report', label: 'Report Waste', icon: ClipboardPlus},
  {id: 'risk-map', label: 'Risk Monitoring', icon: MapPin},
  {id: 'marketplace', label: 'Recycling Marketplace', icon: Store},
  {id: 'rewards', label: 'Citizen Rewards', icon: Award},
  {id: 'analytics', label: 'Impact Analytics', icon: BarChart3},
  {id: 'recycle-bin', label: 'Recycle Bin', icon: Trash2},
  {id: 'settings', label: 'Settings', icon: Settings},
];

const PAGE_TITLES: Record<
  NavPage,
  {
    title: string;
    section: string;
    accent: HeaderAccent;
    icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
  }
> = {
  overview: {title: 'Overview', section: 'Dashboard', accent: 'forest', icon: LayoutDashboard},
  scanner: {title: 'AI Waste Scanner', section: 'Classification', accent: 'teal', icon: ScanLine},
  report: {title: 'Report Waste', section: 'Civic Reporting', accent: 'amber', icon: ClipboardPlus},
  'risk-map': {title: 'Risk Monitoring', section: 'Field Map', accent: 'sky', icon: MapPin},
  admin: {title: 'Admin Dashboard', section: 'Operations', accent: 'indigo', icon: ShieldAlert},
  marketplace: {title: 'Recycling Marketplace', section: 'Exchange', accent: 'lime', icon: Store},
  rewards: {title: 'Citizen Rewards', section: 'Community', accent: 'gold', icon: Award},
  analytics: {title: 'Impact Analytics', section: 'Analytics', accent: 'emerald', icon: BarChart3},
  'recycle-bin': {title: 'Recycle Bin', section: 'Recovery', accent: 'sage', icon: Trash2},
  settings: {title: 'Settings', section: 'Preferences', accent: 'forest', icon: Settings},
};

interface SidebarLayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  onOpenAdminLogin: () => void;
  children: React.ReactNode;
}

export function SidebarLayout({
  activePage,
  onNavigate,
  onOpenAdminLogin,
  children,
}: SidebarLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {reports, recycleBin, totalPoints, toast, clearToast} = useEcoShield();
  const {user, logout} = useAuth();

  const openHighPriorityCount = reports.filter(
    (r) =>
      r.status !== 'Resolved' && (r.priority === 'Critical' || r.priority === 'High'),
  ).length;

  const pageMeta = PAGE_TITLES[activePage];

  const handleSelect = (page: NavPage) => {
    if (page === 'admin' && user?.role !== 'admin') {
      setMobileOpen(false);
      onOpenAdminLogin();
      return;
    }
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const navContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#06231a] via-[#082c21] to-[#041912] text-[#e6f2ec] border-r border-white/5 shadow-[4px_0_24px_-12px_rgba(4,25,18,0.65)]">
      {/* Brand mark */}
      <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 shrink-0">
        <button
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#34d399] rounded-md group"
        >
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-[#10b981] to-[#047857] text-white shrink-0 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.55)] group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-5 h-5" strokeWidth={2} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            EcoShield
          </span>
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-[#a7c4b7] hover:text-white rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation Items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Main navigation">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap ${
                isActive
                  ? 'ecoshield-menu-tab-active text-white'
                  : 'ecoshield-menu-tab text-[#cfe3da] hover:text-white'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#6ee7b7]' : 'text-[#89b5a3]'}`}
                strokeWidth={1.85}
              />
              <span className="truncate">{item.label}</span>
              {item.id === 'risk-map' && openHighPriorityCount > 0 && (
                <span className="ml-auto font-mono text-xs tabular-nums text-[#fcd34d]">
                  {openHighPriorityCount}
                </span>
              )}
              {item.id === 'recycle-bin' && recycleBin.length > 0 && (
                <span className="ml-auto font-mono text-xs tabular-nums text-[#6ee7b7]">
                  {recycleBin.length}
                </span>
              )}
            </button>
          );
        })}

        {/* Operations / Admin Console */}
        <div className="pt-4 mt-4 border-t border-white/10">
          <p className="px-3 pb-2 text-xs font-medium text-[#86aa9a]">Administration</p>
          <button
            onClick={() => handleSelect('admin')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap ${
              activePage === 'admin'
                ? 'ecoshield-menu-tab-active text-white'
                : 'ecoshield-menu-tab text-[#cfe3da] hover:text-white'
            }`}
            aria-current={activePage === 'admin' ? 'page' : undefined}
          >
            <ShieldAlert
              className={`w-4 h-4 shrink-0 ${
                activePage === 'admin' ? 'text-[#6ee7b7]' : 'text-[#89b5a3]'
              }`}
              strokeWidth={1.85}
            />
            <span className="truncate">
              {user?.role === 'admin' ? 'Admin Dashboard' : 'Admin Login'}
            </span>
            {user?.role === 'admin' && (
              <span className="ml-auto font-mono text-xs tabular-nums text-[#a7c4b7]">
                {reports.filter((r) => r.status !== 'Resolved').length}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Signed-in Profile Footer */}
      <div className="p-3.5 border-t border-white/10 shrink-0">
        <div className="ecoshield-menu-tab rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name ?? 'Guest'}</p>
            <p className="text-xs text-[#9dc0b1] tabular-nums">
              {user?.role === 'admin' ? 'Administrator' : `Citizen · ${totalPoints} pts`}
            </p>
          </div>
          <button
            onClick={() => void logout()}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#cfe3da] hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex ecoshield-canvas text-[#10231c]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#062118]/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{navContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 h-16 bg-white/62 backdrop-blur-xl border-b border-white/75 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shadow-[inset_0_-1px_0_rgba(6,33,24,0.05),0_8px_24px_-16px_rgba(6,33,24,0.25)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#425a51] hover:text-[#10231c] rounded-lg hover:bg-white/60 backdrop-blur-md"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {(() => {
              const PageIcon = pageMeta.icon;
              const chipStyle = HEADER_THEMES[pageMeta.accent].topChip;
              return (
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg min-w-0 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] ${chipStyle}`}>
                  <PageIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span className="hidden sm:inline text-xs font-medium opacity-75 whitespace-nowrap">
                    {pageMeta.section}
                  </span>
                  <span className="hidden sm:inline opacity-40" aria-hidden="true">
                    /
                  </span>
                  <h1 className="font-display text-sm sm:text-[15px] font-bold truncate">
                    {pageMeta.title}
                  </h1>
                </div>
              );
            })()}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activePage !== 'report' && (
              <button
                onClick={() => handleSelect('report')}
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#0a3326] to-[#0f503c] hover:from-[#0d4231] hover:to-[#13664c] rounded-lg shadow-[0_6px_16px_-8px_rgba(10,51,38,0.65)] transition-all whitespace-nowrap shrink-0"
              >
                Report Waste
              </button>
            )}
          </div>
        </header>

        <main
          key={activePage}
          className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 ecoshield-enter"
        >
          {children}
        </main>
      </div>

      {/* Transient Notification Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm ${
            toast.tone === 'error'
              ? 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
              : toast.tone === 'info'
                ? 'bg-white border-[#dce4df] text-[#10231c]'
                : 'bg-[#082b20] border-[#0f4735] text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
          ) : toast.tone === 'info' ? (
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34d399]" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            onClick={clearToast}
            className="opacity-70 hover:opacity-100 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
