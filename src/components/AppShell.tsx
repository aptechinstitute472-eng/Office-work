import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Landmark,
  GraduationCap,
  ClipboardList,
  Building2,
  Wallet,
  Store,
  Home,
  FileSpreadsheet,
  ClipboardCheck,
  FolderOpen,
  Sparkles,
  MessageSquareText,
  ScanSearch,
  Workflow,
  FlaskConical,
  Cpu,
  ShieldCheck,
  Settings,
  Info,
  Search,
  Bell,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
  LogIn,
  LogOut,
  WifiOff,
  X,
  CheckCheck,
  Menu,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { NavModuleId } from '../types';
import { usePWAInstall } from '../lib/pwa';

interface NavEntry {
  id: NavModuleId;
  label: string;
  group: 'Workspace' | 'Departments' | 'Intelligence' | 'System';
  icon: React.FC<{ className?: string }>;
  deptKey?: keyof ReturnType<typeof useWorkspace>['settings']['activeDepartments'];
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    isOnline,
    syncStatus,
    activeModule,
    setActiveModule,
    settings,
    updateSettings,
    data,
    signIn,
    signOut,
    markAllNotificationsRead,
    toast,
    commandOpen,
    setCommandOpen,
    pendingSyncCount,
    lastSavedAt,
  } = useWorkspace();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  const navItems: NavEntry[] = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard', group: 'Workspace', icon: LayoutDashboard },
      { id: 'banking', label: 'Banking Office', group: 'Departments', icon: Landmark, deptKey: 'banking' },
      { id: 'education', label: 'Education', group: 'Departments', icon: GraduationCap, deptKey: 'education' },
      { id: 'clerk', label: 'University Clerk', group: 'Departments', icon: ClipboardList, deptKey: 'clerk' },
      { id: 'corporate', label: 'Corporate & HR', group: 'Departments', icon: Building2, deptKey: 'corporate' },
      { id: 'finance', label: 'Finance', group: 'Departments', icon: Wallet, deptKey: 'finance' },
      { id: 'shop', label: 'Shop & POS', group: 'Departments', icon: Store, deptKey: 'shop' },
      { id: 'realestate', label: 'Real Estate', group: 'Departments', icon: Home, deptKey: 'realestate' },
      { id: 'revenue', label: 'Revenue & Land', group: 'Departments', icon: FileSpreadsheet, deptKey: 'revenue' },
      { id: 'audit', label: 'Audit & Compliance', group: 'Departments', icon: ClipboardCheck, deptKey: 'audit' },
      { id: 'documents', label: 'Documents', group: 'Departments', icon: FolderOpen, deptKey: 'documents' },
      { id: 'ai-studio', label: settings.studioName || 'aryan.ai', group: 'Intelligence', icon: Sparkles },
      { id: 'assistant', label: settings.assistantName || 'aryan Assistant', group: 'Intelligence', icon: MessageSquareText },
      { id: 'verify', label: '9-AI Verifier', group: 'Intelligence', icon: ScanSearch },
      { id: 'workflows', label: 'Automation', group: 'Intelligence', icon: Workflow, deptKey: 'workflows' },
      { id: 'lab', label: 'Innovation Lab', group: 'Intelligence', icon: FlaskConical, deptKey: 'lab' },
      { id: 'providers', label: 'AI Providers', group: 'System', icon: Cpu },
      { id: 'admin', label: 'Admin Control', group: 'System', icon: ShieldCheck },
      { id: 'settings', label: 'Identity & Settings', group: 'System', icon: Settings },
      { id: 'about', label: 'About & Developer', group: 'System', icon: Info },
    ],
    [settings.studioName, settings.assistantName]
  );

  const visibleNav = useMemo(
    () => navItems.filter((item) => !item.deptKey || settings.activeDepartments[item.deptKey]),
    [navItems, settings.activeDepartments]
  );

  const unreadCount = data.notifications.filter((n) => !n.read).length;
  const activeLabel = navItems.find((n) => n.id === activeModule)?.label || 'Dashboard';

  const displayIdentity = settings.hideRealName
    ? settings.nickname || 'Workspace Owner'
    : settings.displayName || user?.displayName || 'Workspace Owner';

  const searchResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const results: { id: string; title: string; subtitle: string; target: NavModuleId }[] = [];

    for (const item of visibleNav) {
      if (!q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)) {
        results.push({ id: `nav-${item.id}`, title: item.label, subtitle: `Module · ${item.group}`, target: item.id });
      }
    }
    if (q) {
      data.complaints
        .filter((c) => `${c.complaintNumber} ${c.customerName} ${c.bankName} ${c.category}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((c) =>
          results.push({ id: c.id, title: `${c.complaintNumber} — ${c.customerName}`, subtitle: `Banking · ${c.bankName} · ${c.status}`, target: 'banking' })
        );
      data.tasks
        .filter((t) => t.title.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((t) => results.push({ id: t.id, title: t.title, subtitle: `Task · ${t.department} · ${t.status}`, target: 'dashboard' }));
      data.students
        .filter((s) => `${s.name} ${s.rollNo} ${s.className}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((s) => results.push({ id: s.id, title: `${s.name} (${s.rollNo})`, subtitle: `Education · ${s.className}`, target: 'education' }));
      data.employees
        .filter((e) => `${e.name} ${e.roleTitle} ${e.department}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((e) => results.push({ id: e.id, title: e.name, subtitle: `Corporate · ${e.roleTitle}`, target: 'corporate' }));
      data.documents
        .filter((d) => `${d.title} ${d.fileName}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((d) => results.push({ id: d.id, title: d.title, subtitle: `Document · ${d.folder}`, target: 'documents' }));
      data.clerkRecords
        .filter((r) => `${r.diaryNo} ${r.applicantName} ${r.subject} ${r.type}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((r) => results.push({ id: r.id, title: `${r.diaryNo} — ${r.subject}`, subtitle: `Clerk · ${r.applicantName} · ${r.status}`, target: 'clerk' }));
      data.shopProducts
        .filter((p) => `${p.sku} ${p.name} ${p.category}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((p) => results.push({ id: p.id, title: `${p.name} (${p.sku})`, subtitle: `Shop · Stock ${p.stock} · Price ${p.salePrice}`, target: 'shop' }));
      data.shopSales
        .filter((s) => `${s.receiptNo} ${s.customerName}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((s) => results.push({ id: s.id, title: `${s.receiptNo} — ${s.customerName}`, subtitle: `POS Sale · Total ${s.total}`, target: 'shop' }));
      data.properties
        .filter((p) => `${p.code} ${p.title} ${p.location} ${p.sellerName} ${p.buyerName}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((p) => results.push({ id: p.id, title: `${p.code} — ${p.title}`, subtitle: `Real Estate · ${p.location} · ${p.status}`, target: 'realestate' }));
      data.revenueRecords
        .filter((r) => `${r.refNo} ${r.ownerName} ${r.location} ${r.recordType}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((r) => results.push({ id: r.id, title: `${r.refNo} — ${r.ownerName}`, subtitle: `Revenue · ${r.recordType} · ${r.status}`, target: 'revenue' }));
      data.auditFindings
        .filter((a) => `${a.auditRef} ${a.title} ${a.department} ${a.category}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((a) => results.push({ id: a.id, title: `${a.auditRef} — ${a.title}`, subtitle: `Audit · ${a.severity} · ${a.status}`, target: 'audit' }));
    }
    return results.slice(0, 16);
  }, [cmdQuery, visibleNav, data]);

  const navigate = (m: NavModuleId) => {
    setActiveModule(m);
    setMobileMenuOpen(false);
    setCommandOpen(false);
    setCmdQuery('');
  };

  const groups: NavEntry['group'][] = ['Workspace', 'Departments', 'Intelligence', 'System'];

  const syncLabel =
    syncStatus === 'synced'
      ? 'Cloud Synced'
      : syncStatus === 'syncing'
      ? 'Syncing'
      : syncStatus === 'offline'
      ? 'Offline Mode'
      : syncStatus === 'error'
      ? 'Local Cache'
      : 'Local Mode';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          {!collapsed && (
            <button
              onClick={() => navigate('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <img src="./icon.svg" alt="" className="w-7 h-7 rounded-md shrink-0" />
              <span className="font-display font-bold text-[15px] tracking-tight truncate text-slate-900 dark:text-slate-100">
                {settings.workspaceName}
              </span>
            </button>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer mx-auto"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
          {groups.map((grp) => {
            const items = visibleNav.filter((i) => i.group === grp);
            if (!items.length) return null;
            return (
              <div key={grp}>
                {!collapsed && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {grp}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigate(item.id)}
                        title={collapsed ? item.label : undefined}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition cursor-pointer whitespace-nowrap ${
                          active
                            ? 'accent-soft-bg accent-text'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                        } ${collapsed ? 'justify-center' : ''}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          {!collapsed ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {!settings.hideProfileImage && user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayIdentity}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full accent-soft-bg accent-text flex items-center justify-center text-xs font-semibold shrink-0">
                    {displayIdentity.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate text-slate-900 dark:text-slate-100">
                    {displayIdentity}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {pendingSyncCount > 0 ? `${pendingSyncCount} queued offline` : syncLabel}
                    {lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                  </div>
                </div>
              </div>
              {user ? (
                <button
                  onClick={signOut}
                  className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              ) : (
                <button
                  onClick={signIn}
                  className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg accent-bg text-white transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={user ? signOut : signIn}
              title={user ? 'Sign Out' : 'Sign in with Google'}
              className="w-full flex items-center justify-center p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {user ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="no-print h-16 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 truncate max-w-[180px]">
                {settings.workspaceName}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
                {activeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setCommandOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search workspace...</span>
              <span className="hidden sm:inline font-mono text-[10px] text-slate-400">Ctrl+K</span>
            </button>

            {!isInstalled && (isInstallable || isIOS) && (
              <button
                onClick={() => (isInstallable ? install() : setIosGuideOpen(true))}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}

            <button
              onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              aria-label="Toggle light and dark theme"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Offline Notice */}
        {!isOnline && (
          <div className="no-print px-4 lg:px-6 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline mode active — local drafts and cached records remain available. Cloud AI requires an internet connection.</span>
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-[280px] max-w-[85vw] bg-white dark:bg-[#0F172A] h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <img src="./icon.svg" alt="" className="w-7 h-7 rounded-md shrink-0" />
                <span className="font-display font-bold text-sm truncate">{settings.workspaceName}</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {groups.map((grp) => {
                const items = visibleNav.filter((i) => i.group === grp);
                if (!items.length) return null;
                return (
                  <div key={grp}>
                    <div className="px-2.5 mb-1 text-[11px] font-medium text-slate-400">{grp}</div>
                    <div className="space-y-0.5">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const active = activeModule === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => navigate(item.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                              active ? 'accent-soft-bg accent-text' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              {user ? (
                <button onClick={signOut} className="w-full py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                  Sign Out ({displayIdentity})
                </button>
              ) : (
                <button onClick={signIn} className="w-full py-2 text-xs font-medium rounded-lg accent-bg text-white cursor-pointer">
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 z-30">
        {(
          [
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'banking', label: 'Banking', icon: Landmark },
            { id: 'ai-studio', label: 'Studio', icon: Sparkles },
            { id: 'assistant', label: 'Assistant', icon: MessageSquareText },
            { id: 'documents', label: 'Docs', icon: FolderOpen },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Notification Drawer */}
      {notifOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-950/30" onClick={() => setNotifOpen(false)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-[#0F172A] h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display font-semibold text-sm">Notifications</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="flex items-center gap-1 text-xs accent-text hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
                <button onClick={() => setNotifOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {data.notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No notifications yet. Updates for tasks, complaints, and workflows appear here.
                </div>
              ) : (
                data.notifications.map((n) => (
                  <div key={n.id} className={`p-4 ${n.read ? 'opacity-70' : 'bg-slate-50/70 dark:bg-slate-800/30'}`}>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{n.category}</span>
                      <span className="tabular-nums">{new Date(n.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{n.title}</div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Universal Command Bar (Ctrl+K) */}
      {commandOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setCommandOpen(false)} />
          <div className="relative w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search complaints, clerk diary, shop stock, properties, revenue, audit, or jump to module..."
                className="flex-1 bg-transparent text-sm outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              <button onClick={() => setCommandOpen(false)} className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer">
                Esc
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {searchResults.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">No matching modules or records found.</div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    onClick={() => navigate(res.target)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{res.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{res.subtitle}</div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 ml-3">Open</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* iOS Install Guide */}
      {iosGuideOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display text-base font-semibold">Install on iPhone or iPad</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari.<br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              onClick={() => setIosGuideOpen(false)}
              className="mt-5 w-full py-2 text-sm font-medium rounded-lg accent-bg text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg border transition ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-700 dark:border-slate-300'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
