import React, { useMemo, useState } from 'react';
import { Plus, FileDown, Trash2, Sparkles, Loader2, Printer } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { RevenueRecord } from '../types';

const REC_TYPES: RevenueRecord['recordType'][] = [
  'Mutation / Intiqal',
  'Fard / Copy',
  'Registry',
  'Property Tax',
  'Government Fee / Challan',
  'Fine / Penalty',
];
const STATUSES: RevenueRecord['status'][] = ['Pending', 'Under Verification', 'Verified', 'Paid', 'Disputed'];

export const RevenueModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, showToast } = useWorkspace();
  const [form, setForm] = useState({
    refNo: '',
    recordType: REC_TYPES[0],
    ownerName: '',
    location: '',
    areaOrUnit: '',
    assessedAmount: '',
    collectedAmount: '0',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [language, setLanguage] = useState('English');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);

  const totals = useMemo(() => {
    const assessed = data.revenueRecords.reduce((s, r) => s + r.assessedAmount, 0);
    const collected = data.revenueRecords.reduce((s, r) => s + r.collectedAmount, 0);
    return { assessed, collected, pending: Math.max(0, assessed - collected) };
  }, [data.revenueRecords]);

  const selected = data.revenueRecords.find((r) => r.id === selectedId) || null;

  const addRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.ownerName.trim() || !form.location.trim()) return;
    const now = new Date().toISOString();
    const rec: RevenueRecord = {
      id: makeId('rev'),
      ownerId: settings.ownerId,
      refNo: form.refNo.trim() || `REV-${new Date().getFullYear()}-${String(data.revenueRecords.length + 101)}`,
      recordType: form.recordType,
      ownerName: form.ownerName.trim(),
      location: form.location.trim(),
      areaOrUnit: form.areaOrUnit.trim() || 'N/A',
      assessedAmount: Number(form.assessedAmount) || 0,
      collectedAmount: Number(form.collectedAmount) || 0,
      date: form.date,
      status: Number(form.collectedAmount) >= Number(form.assessedAmount) && Number(form.assessedAmount) > 0 ? 'Paid' : 'Pending',
      notes: form.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('revenueRecords', rec);
    await logAudit('Added revenue record', 'Revenue & Land', `${rec.refNo} — ${rec.recordType}`);
    setForm({ ...form, refNo: '', ownerName: '', location: '', areaOrUnit: '', assessedAmount: '', collectedAmount: '0', notes: '' });
    setSelectedId(rec.id);
    showToast(`Saved ${rec.refNo}.`, 'success');
  };

  const draftMemo = async (r: RevenueRecord) => {
    setBusy(true);
    try {
      const pending = Math.max(0, r.assessedAmount - r.collectedAmount);
      const res = await generateOfficeDocument({
        docType: 'Revenue / Land Record Verification & Recovery Memo',
        title: `${r.recordType} — ${r.refNo}`,
        organization: settings.organizationName,
        language,
        details: `Reference / Khewat / Tax No: ${r.refNo}\nRecord Type: ${r.recordType}\nApplicant / Owner: ${r.ownerName}\nMauza / Location: ${r.location}\nArea / Unit: ${r.areaOrUnit}\nAssessed Amount: ${r.assessedAmount.toLocaleString()}\nCollected Amount: ${r.collectedAmount.toLocaleString()}\nBalance Due: ${pending.toLocaleString()}\nStatus: ${r.status}\nNotes: ${r.notes}\nDraft a neutral official memo or tax reminder with verification placeholders.`,
      });
      setMemo(res.content);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Memo drafting failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Revenue & Land Records Office</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Mutation/Intiqal, Fard, Registry, property tax & challan register, assessment recovery tracking, and AI verification memos.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('revenue-records.csv', data.revenueRecords as unknown as Record<string, unknown>[])}
          disabled={!data.revenueRecords.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Assessed</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totals.assessed.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Collected</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{totals.collected.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Pending Recovery</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{totals.pending.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={addRecord} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display font-semibold text-sm">Log Revenue / Land Record</h2>
          <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value as RevenueRecord['recordType'] })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            {REC_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input value={form.refNo} onChange={(e) => setForm({ ...form, refNo: e.target.value })} placeholder="Khewat / Khata / Tax Ref (auto)" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <input required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} placeholder="Owner / Taxpayer / Applicant *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Mauza / Tehsil / Ward / Market *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.areaOrUnit} onChange={(e) => setForm({ ...form, areaOrUnit: e.target.value })} placeholder="Area / Unit" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="number" value={form.assessedAmount} onChange={(e) => setForm({ ...form, assessedAmount: e.target.value })} placeholder="Assessed Fee" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <input type="number" value={form.collectedAmount} onChange={(e) => setForm({ ...form, collectedAmount: e.target.value })} placeholder="Collected" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
          </div>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Verification or receipt notes..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Save Record
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.revenueRecords.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No revenue or land records logged yet.</div>
            ) : (
              data.revenueRecords.map((r) => (
                <div
                  key={r.id}
                  onClick={() => { setSelectedId(r.id); setMemo(''); }}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${selectedId === r.id ? 'bg-slate-50 dark:bg-slate-800/60' : ''}`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-sm">{r.ownerName} <span className="font-mono text-xs text-slate-400">{r.refNo}</span></div>
                    <div className="text-xs text-slate-500 tabular-nums">{r.recordType} · {r.location} · {r.collectedAmount.toLocaleString()}/{r.assessedAmount.toLocaleString()}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <select value={r.status} onChange={(e) => upsertItem('revenueRecords', { ...r, status: e.target.value as RevenueRecord['status'] })} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button onClick={() => removeItem('revenueRecords', r.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>

          {selected && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold">{selected.recordType} — {selected.refNo}</div>
                <div className="flex items-center gap-2">
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option>English</option><option>Urdu</option><option>Roman Urdu</option>
                  </select>
                  <button onClick={() => draftMemo(selected)} disabled={busy} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    AI Notice / Memo
                  </button>
                </div>
              </div>
              {memo && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                  <button onClick={() => window.print()} className="text-xs accent-text flex items-center gap-1 hover:underline cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print</button>
                  <pre className="text-sm font-sans whitespace-pre-wrap leading-relaxed">{memo}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
