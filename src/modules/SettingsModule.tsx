import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ACCENT_PRESETS } from '../types';

export const SettingsModule: React.FC = () => {
  const { settings, updateSettings, resetSettings, user } = useWorkspace();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Identity & Branding Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Customize your workspace name, display identity, AI brand names, privacy controls, theme, and accent color. Changing display names never alters your account UID or database ownership.
          </p>
        </div>
        <button onClick={resetSettings} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
        </button>
      </div>

      {/* Universal Name Changer */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="font-display font-semibold text-sm">Universal Name & Branding</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Workspace Name</label>
            <input value={settings.workspaceName} onChange={(e) => updateSettings({ workspaceName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Organization / Office Name</label>
            <input value={settings.organizationName} onChange={(e) => updateSettings({ organizationName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Display Name</label>
            <input value={settings.displayName} onChange={(e) => updateSettings({ displayName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Private Nickname (optional)</label>
            <input value={settings.nickname} onChange={(e) => updateSettings({ nickname: e.target.value })} placeholder="Shown if Hide Real Name is enabled" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">AI Studio Display Name</label>
            <input value={settings.studioName} onChange={(e) => updateSettings({ studioName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Personal AI Assistant Name</label>
            <input value={settings.assistantName} onChange={(e) => updateSettings({ assistantName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">City Label (optional dashboard header)</label>
            <input value={settings.weatherCity} onChange={(e) => updateSettings({ weatherCity: e.target.value })} placeholder="e.g. Karachi, PK" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Immutable Account ID</label>
            <input readOnly value={user?.uid || 'local-offline-workspace'} className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-500" />
          </div>
        </div>
      </section>

      {/* Theme & Accent Colors */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="font-display font-semibold text-sm">Appearance & Accent Color</h2>
        <div className="flex items-center gap-2">
          {(['light', 'dark'] as const).map((t) => (
            <button
              key={t}
              onClick={() => updateSettings({ theme: t })}
              className={`px-4 py-2 rounded-lg text-xs font-medium capitalize border cursor-pointer ${
                settings.theme === t ? 'accent-bg text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {t} Mode
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5 pt-2">
          {ACCENT_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => updateSettings({ accentColor: p.id })}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                settings.accentColor === p.id ? 'border-slate-900 dark:border-slate-100' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: p.hex }} />
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Privacy Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <h2 className="font-display font-semibold text-sm">Privacy & Visibility Controls</h2>
        {[
          { key: 'hideRealName' as const, label: 'Hide real name and display nickname / generic owner label' },
          { key: 'hideProfileImage' as const, label: 'Hide Google profile photo across workspace' },
          { key: 'privateWorkspace' as const, label: 'Private workspace isolation enabled' },
          { key: 'notificationsEnabled' as const, label: 'Enable in-app notifications and workflow alerts' },
          { key: 'assistantMemoryEnabled' as const, label: 'Allow personal assistant to keep conversation context' },
        ].map((opt) => (
          <label key={opt.key} className="flex items-center justify-between gap-4 py-1.5 text-sm cursor-pointer">
            <span>{opt.label}</span>
            <input type="checkbox" checked={settings[opt.key]} onChange={(e) => updateSettings({ [opt.key]: e.target.checked })} />
          </label>
        ))}
      </section>
    </div>
  );
};
