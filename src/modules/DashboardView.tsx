import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  ArrowUpRight,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  EyeOff,
  Trash2,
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
  Database,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { makeId } from '../lib/pwa';
import type { DashboardWidgetConfig, TaskItem, WidgetId } from '../types';

export const DashboardView: React.FC = () => {
  const { settings, updateSettings, data, upsertItem, removeItem, setActiveModule, loadSampleData, logAudit, user } = useWorkspace();
  const [now, setNow] = useState(new Date());
  const [customizing, setCustomizing] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDept, setNewTaskDept] = useState('General');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskItem['priority']>('Medium');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const greetingName = settings.hideRealName
    ? settings.nickname || 'Owner'
    : settings.displayName || user?.displayName?.split(' ')[0] || 'Owner';

  const pendingComplaints = useMemo(
    () => data.complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status)),
    [data.complaints]
  );
  const openTasks = useMemo(() => data.tasks.filter((t) => t.status !== 'Completed'), [data.tasks]);
  const completedTasks = useMemo(() => data.tasks.filter((t) => t.status === 'Completed'), [data.tasks]);
  const totalIncome = useMemo(
    () => data.transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0),
    [data.transactions]
  );
  const totalExpense = useMemo(
    () => data.transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0),
    [data.transactions]
  );

  const complaintBreakdown = useMemo(() => {
    const stages = ['New', 'Under Review', 'In Progress', 'Pending', 'Escalated', 'Resolved'];
    return stages.map((st) => ({
      label: st,
      count: data.complaints.filter((c) => c.status === st).length,
    }));
  }, [data.complaints]);
  const maxStage = Math.max(1, ...complaintBreakdown.map((s) => s.count));

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const item: TaskItem = {
      id: makeId('tsk'),
      ownerId: settings.ownerId,
      title: newTaskTitle.trim(),
      department: newTaskDept,
      priority: newTaskPriority,
      status: 'Todo',
      dueDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await upsertItem('tasks', item);
    await logAudit('Created task', 'Dashboard', item.title);
    setNewTaskTitle('');
  };

  const toggleTask = async (t: TaskItem) => {
    const nextStatus: TaskItem['status'] = t.status === 'Completed' ? 'Todo' : 'Completed';
    await upsertItem('tasks', { ...t, status: nextStatus });
  };

  const moveWidget = (index: number, dir: -1 | 1) => {
    const list = [...settings.widgets];
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    updateSettings({ widgets: list });
  };

  const toggleWidget = (id: WidgetId) => {
    updateSettings({
      widgets: settings.widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)),
    });
  };

  const toggleWidgetSpan = (id: WidgetId) => {
    updateSettings({
      widgets: settings.widgets.map((w) => (w.id === id ? { ...w, span: w.span === 2 ? 1 : 2 } : w)),
    });
  };

  const isEmptyWorkspace =
    data.complaints.length === 0 &&
    data.tasks.length === 0 &&
    data.students.length === 0 &&
    data.employees.length === 0 &&
    data.transactions.length === 0 &&
    data.clerkRecords.length === 0 &&
    data.shopProducts.length === 0 &&
    data.shopSales.length === 0 &&
    data.properties.length === 0 &&
    data.revenueRecords.length === 0 &&
    data.auditFindings.length === 0 &&
    data.verifications.length === 0;

  const renderWidget = (w: DashboardWidgetConfig) => {
    const colSpan = w.span === 2 ? 'lg:col-span-2' : 'lg:col-span-1';

    if (w.id === 'kpis') {
      const kpis = [
        { label: "Open Tasks", value: openTasks.length, sub: `${completedTasks.length} completed`, onClick: () => setActiveModule('dashboard') },
        { label: "Pending Complaints", value: pendingComplaints.length, sub: `${data.complaints.length} total cases`, onClick: () => setActiveModule('banking') },
        { label: "Saved Documents", value: data.documents.length, sub: "Local & cloud metadata", onClick: () => setActiveModule('documents') },
        { label: "Net Cashflow", value: (totalIncome - totalExpense).toLocaleString(), sub: `${totalIncome.toLocaleString()} in · ${totalExpense.toLocaleString()} out`, onClick: () => setActiveModule('finance') },
      ];
      return (
        <div key={w.id} className={`${colSpan} grid grid-cols-2 xl:grid-cols-4 gap-4`}>
          {kpis.map((k) => (
            <button
              key={k.label}
              onClick={k.onClick}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{k.label}</div>
              <div className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {k.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">{k.sub}</div>
            </button>
          ))}
        </div>
      );
    }

    if (w.id === 'tasks') {
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-semibold text-[15px]">Today's Tasks</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {completedTasks.length}/{data.tasks.length} done
            </span>
          </div>
          <form onSubmit={addTask} className="flex flex-wrap gap-2 mb-4">
            <input
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add an office task..."
              className="flex-1 min-w-[160px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none focus:border-blue-500"
            />
            <select
              value={newTaskDept}
              onChange={(e) => setNewTaskDept(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none"
            >
              <option>General</option>
              <option>Banking</option>
              <option>Education</option>
              <option>University Clerk</option>
              <option>Corporate</option>
              <option>Finance</option>
              <option>Shop & POS</option>
              <option>Real Estate</option>
              <option>Revenue</option>
              <option>Audit</option>
            </select>
            <select
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as TaskItem['priority'])}
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none"
            >
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Urgent</option>
            </select>
            <button type="submit" className="px-3.5 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 overflow-y-auto max-h-72">
            {data.tasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">No tasks added yet. Add your first task above.</div>
            ) : (
              data.tasks.slice(0, 8).map((t) => (
                <div key={t.id} className="py-2.5 flex items-start gap-2.5 group">
                  <button onClick={() => toggleTask(t)} className="mt-0.5 text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0">
                    {t.status === 'Completed' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm ${t.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {t.department} · {t.priority} · Due {t.dueDate}
                    </div>
                  </div>
                  <button
                    onClick={() => removeItem('tasks', t.id)}
                    aria-label="Delete task"
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      );
    }

    if (w.id === 'complaints') {
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-semibold text-[15px]">Pending Banking Complaints</h2>
            <button onClick={() => setActiveModule('banking')} className="text-xs accent-text hover:underline flex items-center gap-0.5 cursor-pointer">
              Open Office <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 overflow-y-auto max-h-72">
            {pendingComplaints.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No pending complaints. Register a case in the Digital Banking Office.
              </div>
            ) : (
              pendingComplaints.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveModule('banking')}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1 rounded transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.complaintNumber} — {c.customerName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {c.bankName} · {c.category} · {c.priority}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0">{c.status}</span>
                </button>
              ))
            )}
          </div>
        </section>
      );
    }

    if (w.id === 'analytics') {
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display font-semibold text-[15px]">Productivity & Complaint Pipeline</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Live counts computed directly from your workspace records.</p>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {data.clerkRecords.length} clerk · {data.shopProducts.length} products · {data.properties.length} properties · {data.revenueRecords.length} revenue · {data.auditFindings.length} audits
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-end">
            {complaintBreakdown.map((item) => {
              const pct = Math.round((item.count / maxStage) * 100);
              return (
                <div key={item.label} className="space-y-2">
                  <div className="h-28 flex items-end">
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-md h-full flex items-end overflow-hidden">
                      <div
                        className="w-full accent-bg rounded-t-md transition-[height] duration-300"
                        style={{ height: item.count > 0 ? `${Math.max(12, pct)}%` : '3px', opacity: item.count > 0 ? 1 : 0.25 }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold tabular-nums">{item.count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (w.id === 'shortcuts') {
      const shortcuts = [
        { label: 'Banking Office', id: 'banking' as const, icon: Landmark, desc: 'Complaints & AI letters', deptKey: 'banking' as const },
        { label: 'Education', id: 'education' as const, icon: GraduationCap, desc: 'Students, fees & exams', deptKey: 'education' as const },
        { label: 'University Clerk', id: 'clerk' as const, icon: ClipboardList, desc: 'Diary, NOC & office orders', deptKey: 'clerk' as const },
        { label: 'Shop & POS', id: 'shop' as const, icon: Store, desc: 'Fast billing & inventory', deptKey: 'shop' as const },
        { label: 'Real Estate', id: 'realestate' as const, icon: Home, desc: 'Plots, deals & commission', deptKey: 'realestate' as const },
        { label: 'Revenue & Land', id: 'revenue' as const, icon: FileSpreadsheet, desc: 'Mutation, fard & tax', deptKey: 'revenue' as const },
        { label: 'Audit & Compliance', id: 'audit' as const, icon: ClipboardCheck, desc: 'Findings & AI audit letters', deptKey: 'audit' as const },
        { label: 'Corporate & HR', id: 'corporate' as const, icon: Building2, desc: 'Staff, leave & payroll', deptKey: 'corporate' as const },
        { label: 'Finance', id: 'finance' as const, icon: Wallet, desc: 'Ledger & invoices', deptKey: 'finance' as const },
        { label: 'Documents', id: 'documents' as const, icon: FolderOpen, desc: 'PDF tools & templates', deptKey: 'documents' as const },
        { label: settings.studioName, id: 'ai-studio' as const, icon: Sparkles, desc: 'Studio & App Builder' },
        { label: settings.assistantName, id: 'assistant' as const, icon: MessageSquareText, desc: 'Personal office companion' },
        { label: '9-AI Verifier', id: 'verify' as const, icon: ScanSearch, desc: 'Multi-AI double-check' },
      ].filter((s) => !s.deptKey || settings.activeDepartments[s.deptKey]);
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5`}>
          <h2 className="font-display font-semibold text-[15px] mb-4">Department Shortcuts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shortcuts.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveModule(s.id)}
                  className="p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-3 text-left transition cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg accent-soft-bg accent-text flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{s.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{s.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (w.id === 'documents') {
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-[15px]">Recent Documents</h2>
            <button onClick={() => setActiveModule('documents')} className="text-xs accent-text hover:underline cursor-pointer">
              View All
            </button>
          </div>
          {data.documents.length === 0 ? (
            <div className="py-6 text-sm text-slate-500">No documents uploaded yet. Open Document Centre to upload, merge PDFs, or use templates.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.documents.slice(0, 5).map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{d.title}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {d.folder} · {(d.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 shrink-0 tabular-nums">{new Date(d.createdAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (w.id === 'reminders') {
      const dueSoon = data.tasks.filter((t) => t.status !== 'Completed').slice(0, 5);
      return (
        <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5`}>
          <h2 className="font-display font-semibold text-[15px] mb-4">Upcoming Reminders</h2>
          {dueSoon.length === 0 ? (
            <div className="py-6 text-sm text-slate-500">All clear — no open task reminders.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dueSoon.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-sm truncate">{t.title}</span>
                  <span className="text-xs text-slate-500 tabular-nums shrink-0">{t.dueDate}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    return (
      <section key={w.id} className={`${colSpan} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5`}>
        <h2 className="font-display font-semibold text-[15px] mb-4">Recent Activity</h2>
        {data.auditLogs.length === 0 ? (
          <div className="py-6 text-sm text-slate-500">Activity across complaints, tasks, documents, and AI actions will be logged here.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.auditLogs.slice(0, 6).map((a) => (
              <div key={a.id} className="py-2.5">
                <div className="text-sm text-slate-900 dark:text-slate-100">{a.action}</div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {a.module} · {a.detail} · {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-white">
        <img
          src="./src/assets/images/workspace_backdrop_1797894471897.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-900/45" />
        <div className="relative p-6 lg:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs text-slate-300 tabular-nums">
              {now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} ·{' '}
              {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {settings.weatherCity ? ` · ${settings.weatherCity}` : ''}
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
              Welcome back, {greetingName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              {settings.workspaceName} — One Workspace. Every Office. Infinite Possibilities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActiveModule('banking')}
              className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium transition cursor-pointer whitespace-nowrap"
            >
              New Complaint
            </button>
            <button
              onClick={() => setActiveModule('assistant')}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-medium transition cursor-pointer whitespace-nowrap"
            >
              Open {settings.assistantName}
            </button>
            <button
              onClick={() => setCustomizing((c) => !c)}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize
            </button>
          </div>
        </div>
      </section>

      {/* Optional Sample Data Notice for First-Time Users */}
      {isEmptyWorkspace && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 accent-text shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Your workspace is clean and ready</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Start adding real records inside any department, or load editable sample records to test analytics, AI drafting, and reports.
              </p>
            </div>
          </div>
          <button
            onClick={loadSampleData}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            Load Sample Data
          </button>
        </div>
      )}

      {/* Widget Customizer Panel */}
      {customizing && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold text-sm">Customize Dashboard Widgets</h2>
            <button onClick={() => setCustomizing(false)} className="text-xs accent-text hover:underline cursor-pointer">
              Done
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {settings.widgets.map((w, idx) => (
              <div key={w.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium truncate">{w.label}</span>
                  <button onClick={() => toggleWidget(w.id)} className="text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer" title="Toggle visibility">
                    <EyeOff className={`w-3.5 h-3.5 ${w.visible ? 'opacity-40' : 'text-rose-500'}`} />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button onClick={() => moveWidget(idx, -1)} className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Move up">
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button onClick={() => moveWidget(idx, 1)} className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Move down">
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button onClick={() => toggleWidgetSpan(w.id)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    {w.span === 2 ? 'Wide' : 'Compact'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Widget Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {settings.widgets.filter((w) => w.visible).map((w) => renderWidget(w))}
      </div>
    </div>
  );
};
