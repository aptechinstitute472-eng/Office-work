import React, { useEffect, useState } from 'react';
import { Download, Upload, Shield, Database } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { idbStorageUsage } from '../lib/indexedDb';
import { downloadTextFile } from '../lib/pwa';
import type { DepartmentKey } from '../types';

const DEPT_LABELS: { key: DepartmentKey; label: string }[] = [
  { key: 'banking', label: 'Digital Banking Office' },
  { key: 'education', label: 'Education Management' },
  { key: 'clerk', label: 'University Clerk Desk' },
  { key: 'corporate', label: 'Corporate & HR' },
  { key: 'finance', label: 'Finance & Accounts' },
  { key: 'shop', label: 'Shop, Retail & POS' },
  { key: 'realestate', label: 'Real Estate & Property' },
  { key: 'revenue', label: 'Revenue & Land Records' },
  { key: 'audit', label: 'Audit & Compliance' },
  { key: 'documents', label: 'Document Centre' },
  { key: 'workflows', label: 'Automation Builder' },
  { key: 'lab', label: 'Innovation Lab' },
];

const ROLES = [
  { role: 'Super Admin', access: 'Full workspace, security rules, provider config, backups, audit logs' },
  { role: 'Workspace Owner', access: 'All active departments, identity/branding, exports, cloud sync' },
  { role: 'Administrator', access: 'User directory, department setup, approvals, reports' },
  { role: 'Manager', access: 'Assign tasks, approve leave & workflows, escalate complaints' },
  { role: 'Employee', access: 'Daily operations, complaint handling, documents, AI tools' },
  { role: 'Viewer', access: 'Read-only access to authorized dashboards and reports' },
];

export const AdminModule: React.FC = () => {
  const {
    user,
    syncStatus,
    settings,
    updateSettings,
    data,
    exportFullBackup,
    importFullBackup,
    refreshCloud,
    pendingSyncCount,
    lastSavedAt,
    localDraftCount,
    autoSnapshots,
    createManualSnapshot,
    restoreAutoSnapshot,
    migrateLocalToCloud,
  } = useWorkspace();
  const [usage, setUsage] = useState({ blobCount: 0, recordKeys: 0 });

  useEffect(() => {
    idbStorageUsage().then(setUsage);
  }, [data.documents.length]);

  const toggleDept = (key: DepartmentKey) => {
    updateSettings({
      activeDepartments: {
        ...settings.activeDepartments,
        [key]: !settings.activeDepartments[key],
      },
    });
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await importFullBackup(text);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Admin Control Centre</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Department activation, backup & restore, storage health, RBAC policy matrix, and audit logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadTextFile(`areeshaa-backup-${new Date().toISOString().slice(0, 10)}.json`, exportFullBackup(), 'application/json')}
            className="px-3.5 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Full Backup
          </button>
          <label className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" /> Restore JSON
            <input type="file" accept="application/json" className="hidden" onChange={(e) => handleImport(e.target.files?.[0])} />
          </label>
        </div>
      </div>

      {/* Health Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Sync Mode</div>
          <div className="mt-1 font-display text-lg font-bold capitalize">{syncStatus}</div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {pendingSyncCount > 0 ? `${pendingSyncCount} change(s) queued` : 'Queue clear'}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Last Auto-Save</div>
          <div className="mt-1 font-display text-sm font-bold tabular-nums">
            {lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Ready'}
          </div>
          <div className="text-[11px] text-slate-400">IndexedDB + Cloud Sync</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">IndexedDB Blobs</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums">{usage.blobCount}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Auto-Recovery Points</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums">{autoSnapshots.length} / 5</div>
        </div>
      </div>

      {/* Data Safety & Auto-Recovery Snapshots */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-semibold text-sm">Data Safety &amp; Auto-Recovery Snapshots</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Har tabdeeli turant browser IndexedDB mein save hoti hai aur Google login par cloud mein sync hoti hai. Offline edits queue mein safe rehti hain.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user && localDraftCount > 0 && (
              <button
                onClick={migrateLocalToCloud}
                className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-medium cursor-pointer"
              >
                Copy {localDraftCount} Local Record(s) to Cloud
              </button>
            )}
            <button
              onClick={() => createManualSnapshot('Manual safety backup')}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Save Recovery Point Now
            </button>
          </div>
        </div>

        {autoSnapshots.length === 0 ? (
          <p className="text-xs text-slate-500">No recovery snapshots created yet. They generate automatically as you work.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {autoSnapshots.map((s) => (
              <div key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{s.label}</span> · <span className="tabular-nums text-slate-500">{s.totalRecords} records</span> ·{' '}
                  <span className="tabular-nums text-slate-400">{new Date(s.savedAt).toLocaleString()}</span>
                </div>
                <button
                  onClick={() => restoreAutoSnapshot(s.id)}
                  className="accent-text hover:underline font-medium cursor-pointer"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modular Department Activation */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-sm">Active Workspace Departments</h2>
          {user && (
            <button onClick={refreshCloud} className="text-xs accent-text hover:underline cursor-pointer">
              Sync Cloud Now
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DEPT_LABELS.map((d) => (
            <label key={d.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer text-xs font-medium">
              <span>{d.label}</span>
              <input type="checkbox" checked={settings.activeDepartments[d.key]} onChange={() => toggleDept(d.key)} />
            </label>
          ))}
        </div>
      </section>

      {/* RBAC Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-display font-semibold text-sm flex items-center gap-2"><Shield className="w-4 h-4 accent-text" /> Role-Based Access Policy</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {ROLES.map((r) => (
            <div key={r.role} className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1">
              <div className="sm:col-span-3 font-semibold">{r.role}</div>
              <div className="sm:col-span-9 text-slate-600 dark:text-slate-400">{r.access}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Logs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-display font-semibold text-sm flex items-center gap-2"><Database className="w-4 h-4 accent-text" /> Activity & Audit Logs</h2>
        {data.auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto text-xs">
            {data.auditLogs.map((a) => (
              <div key={a.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{a.action}</span> · <span className="text-slate-500">{a.module}</span> · <span className="text-slate-600 dark:text-slate-400">{a.detail}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">{a.actor} · {new Date(a.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
