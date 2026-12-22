import React, { useMemo, useState } from 'react';
import { Plus, Sparkles, Printer, FileDown, Trash2, Loader2, Search, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { ClerkRecord } from '../types';

const TYPES: ClerkRecord['type'][] = [
  'Incoming Letter',
  'Outgoing Dispatch',
  'Bonafide / NOC',
  'Transcript Request',
  'Office Order / Memo',
  'Fee Challan',
];

const STATUSES: ClerkRecord['status'][] = ['Received', 'Forwarded', 'Pending', 'Completed'];

export const ClerkModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, showToast } = useWorkspace();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ClerkRecord['type']>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [language, setLanguage] = useState('English');
  const [drafting, setDrafting] = useState(false);

  const [form, setForm] = useState({
    type: TYPES[2],
    applicantName: '',
    department: 'Registrar Office',
    subject: '',
    details: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.clerkRecords.filter((r) => {
      if (typeFilter !== 'All' && r.type !== typeFilter) return false;
      if (!q) return true;
      return `${r.diaryNo} ${r.applicantName} ${r.subject} ${r.department} ${r.type}`.toLowerCase().includes(q);
    });
  }, [data.clerkRecords, search, typeFilter]);

  const selected = data.clerkRecords.find((r) => r.id === selectedId) || null;

  const createEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.applicantName.trim() || !form.subject.trim()) return;
    const now = new Date().toISOString();
    const record: ClerkRecord = {
      id: makeId('clk'),
      ownerId: settings.ownerId,
      diaryNo: `UNI-DR-${new Date().getFullYear()}-${String(data.clerkRecords.length + 101).padStart(3, '0')}`,
      type: form.type,
      applicantName: form.applicantName.trim(),
      department: form.department.trim() || 'Registry Office',
      subject: form.subject.trim(),
      details: form.details.trim(),
      date: form.date,
      status: form.type === 'Incoming Letter' ? 'Received' : 'Pending',
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('clerkRecords', record);
    await logAudit('Logged clerk diary entry', 'University Clerk', `${record.diaryNo} — ${record.subject}`);
    setForm({ ...form, applicantName: '', subject: '', details: '' });
    setSelectedId(record.id);
    showToast(`Diary #${record.diaryNo} registered.`, 'success');
  };

  const draftWithAI = async (rec: ClerkRecord) => {
    setDrafting(true);
    try {
      const res = await generateOfficeDocument({
        docType: `University Official ${rec.type}`,
        title: rec.subject,
        organization: settings.organizationName,
        language,
        details: `Diary/Dispatch Ref: ${rec.diaryNo}\nApplicant / Sender: ${rec.applicantName}\nDepartment: ${rec.department}\nDate: ${rec.date}\nSubject: ${rec.subject}\nDetails:\n${rec.details || rec.subject}\n\nPrepare a crisp, formal, ready-to-print university clerk document with signature/stamp placeholders.`,
      });
      await upsertItem('clerkRecords', { ...rec, aiDraft: res.content });
      showToast('AI draft prepared and saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI drafting failed.', 'error');
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">University Clerk & Registry Desk</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Inward/outward diary register, bonafide/NOC/transcript requests, office orders, and one-click AI official letter drafting.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('clerk-diary-register.csv', data.clerkRecords as unknown as Record<string, unknown>[])}
          disabled={!data.clerkRecords.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export Register CSV
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Diary Entries', value: data.clerkRecords.length },
          { label: 'Pending Action', value: data.clerkRecords.filter((r) => r.status === 'Pending' || r.status === 'Received').length },
          { label: 'Forwarded Files', value: data.clerkRecords.filter((r) => r.status === 'Forwarded').length },
          { label: 'Completed / Issued', value: data.clerkRecords.filter((r) => r.status === 'Completed').length },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="text-xs text-slate-500">{k.label}</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Quick Entry Form */}
        <form onSubmit={createEntry} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display font-semibold text-sm">New Diary / Request Entry</h2>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ClerkRecord['type'] })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input required value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} placeholder="Student / Sender / Office Name *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Department" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
          </div>
          <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="File Subject *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
          <textarea rows={3} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="Request details, roll number, or reference notes..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
          <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Register Entry
          </button>
        </form>

        {/* Register & AI Clerk Desk */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search diary #, student, subject..." className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none" />
            </div>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'All' | ClerkRecord['type'])} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="All">All Types</option>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No clerk diary records yet. Log your first incoming letter, NOC, or office order on the left.</div>
            ) : (
              filtered.map((r) => (
                <div
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${selectedId === r.id ? 'bg-slate-50 dark:bg-slate-800/60' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{r.subject}</div>
                    <div className="text-xs text-slate-500 tabular-nums">{r.diaryNo} · {r.type} · {r.applicantName} · {r.date}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={r.status}
                      onChange={(e) => upsertItem('clerkRecords', { ...r, status: e.target.value as ClerkRecord['status'] })}
                      className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button onClick={() => removeItem('clerkRecords', r.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>

          {selected && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="font-mono text-xs text-slate-500">{selected.diaryNo} · {selected.type}</div>
                  <h3 className="font-display font-bold text-base mt-0.5">{selected.subject}</h3>
                  <div className="text-xs text-slate-500">{selected.applicantName} · {selected.department}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option>English</option>
                    <option>Urdu</option>
                    <option>Roman Urdu</option>
                  </select>
                  <button onClick={() => draftWithAI(selected)} disabled={drafting} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                    {drafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    AI Draft Letter
                  </button>
                  <button onClick={() => setSelectedId(null)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
              </div>
              {selected.details && <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selected.details}</p>}
              {selected.aiDraft && (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Official Printable Draft</span>
                    <button onClick={() => window.print()} className="text-xs accent-text flex items-center gap-1 hover:underline cursor-pointer">
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                  </div>
                  <pre className="text-sm font-sans whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">{selected.aiDraft}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
