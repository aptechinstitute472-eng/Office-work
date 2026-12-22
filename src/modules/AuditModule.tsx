import React, { useMemo, useState } from 'react';
import { Plus, FileDown, Trash2, Sparkles, Loader2, Printer } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { AuditFinding } from '../types';

const CATEGORIES: AuditFinding['category'][] = ['Financial', 'Compliance', 'Inventory', 'Documentation', 'IT / Access'];
const SEVERITIES: AuditFinding['severity'][] = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES: AuditFinding['status'][] = ['Open', 'Under Verification', 'Action Taken', 'Closed'];

export const AuditModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, showToast } = useWorkspace();
  const [form, setForm] = useState({
    department: '',
    title: '',
    category: 'Financial' as AuditFinding['category'],
    severity: 'Medium' as AuditFinding['severity'],
    financialImpact: '0',
    description: '',
    recommendation: '',
  });
  const [rawAuditInput, setRawAuditInput] = useState('');
  const [language, setLanguage] = useState('English');
  const [aiReport, setAiReport] = useState('');
  const [busy, setBusy] = useState(false);

  const summary = useMemo(() => {
    const open = data.auditFindings.filter((f) => f.status !== 'Closed').length;
    const critical = data.auditFindings.filter((f) => (f.severity === 'High' || f.severity === 'Critical') && f.status !== 'Closed').length;
    const exposure = data.auditFindings.filter((f) => f.status !== 'Closed').reduce((s, f) => s + f.financialImpact, 0);
    return { total: data.auditFindings.length, open, critical, exposure };
  }, [data.auditFindings]);

  const addFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.department.trim()) return;
    const now = new Date().toISOString();
    const rec: AuditFinding = {
      id: makeId('af'),
      ownerId: settings.ownerId,
      auditRef: `AUD-${new Date().getFullYear()}-${String(data.auditFindings.length + 1).padStart(2, '0')}`,
      department: form.department.trim(),
      title: form.title.trim(),
      category: form.category,
      severity: form.severity,
      financialImpact: Number(form.financialImpact) || 0,
      description: form.description.trim(),
      recommendation: form.recommendation.trim(),
      status: 'Open',
      date: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('auditFindings', rec);
    await logAudit('Logged audit finding', 'Audit & Compliance', `${rec.auditRef} — ${rec.severity}`);
    setForm({ department: '', title: '', category: 'Financial', severity: 'Medium', financialImpact: '0', description: '', recommendation: '' });
    showToast(`Audit finding ${rec.auditRef} saved.`, 'success');
  };

  const runMagicAuditor = async () => {
    setBusy(true);
    try {
      const contextFindings = data.auditFindings
        .map((f) => `${f.auditRef} [${f.severity}/${f.status}] ${f.department}: ${f.title} (Impact: ${f.financialImpact})`)
        .join('\n');
      const res = await generateOfficeDocument({
        docType: 'Executive Audit Observation & Compliance Management Letter',
        title: 'Internal Audit Review Report',
        organization: settings.organizationName,
        language,
        details: `Recorded Findings:\n${contextFindings || 'None yet'}\n\nRaw Ledger / Inspection Notes Provided:\n${rawAuditInput || 'Review the recorded findings above'}\n\nIdentify risk patterns, missing supporting documents, potential control gaps, prioritized corrective actions, and sign-off checklist. Do not fabricate financial numbers.`,
      });
      setAiReport(res.content);
      showToast('AI Audit report generated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Audit analysis failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Audit, Compliance & Inspection</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Audit findings register, financial impact tracking, control checklists, and AI-assisted audit observation letters.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('audit-findings.csv', data.auditFindings as unknown as Record<string, unknown>[])}
          disabled={!data.auditFindings.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Findings</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{summary.total}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Open Items</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{summary.open}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">High / Critical</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{summary.critical}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Open Financial Impact</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{summary.exposure.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={addFinding} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display font-semibold text-sm">Log Audit Finding</h2>
          <input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Audited Department / Branch *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Observation Title *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-2">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AuditFinding['category'] })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as AuditFinding['severity'] })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <input type="number" value={form.financialImpact} onChange={(e) => setForm({ ...form, financialImpact: e.target.value })} placeholder="Estimated Financial Impact" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Details & evidence missing..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea rows={2} value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} placeholder="Corrective recommendation..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Save Finding
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.auditFindings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No audit findings logged yet.</div>
            ) : (
              data.auditFindings.map((f) => (
                <div key={f.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm">{f.title} <span className="font-mono text-xs text-slate-400">{f.auditRef}</span></div>
                    <div className="text-xs text-slate-500 tabular-nums">{f.department} · {f.category} · {f.severity} · Impact {f.financialImpact.toLocaleString()}</div>
                    {f.recommendation && <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Fix: {f.recommendation}</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select value={f.status} onChange={(e) => upsertItem('auditFindings', { ...f, status: e.target.value as AuditFinding['status'] })} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button onClick={() => removeItem('auditFindings', f.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-semibold text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 accent-text" /> AI Audit Analyzer & Management Letter
              </div>
              <div className="flex items-center gap-2">
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option>English</option><option>Urdu</option><option>Roman Urdu</option>
                </select>
                <button onClick={runMagicAuditor} disabled={busy} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate Audit Report
                </button>
              </div>
            </div>
            <textarea rows={3} value={rawAuditInput} onChange={(e) => setRawAuditInput(e.target.value)} placeholder="Optionally paste ledger notes, expense rows, or inspection observations for AI anomaly review..." className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            {aiReport && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                <button onClick={() => window.print()} className="text-xs accent-text flex items-center gap-1 hover:underline cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print Report</button>
                <pre className="text-sm font-sans whitespace-pre-wrap leading-relaxed">{aiReport}</pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
