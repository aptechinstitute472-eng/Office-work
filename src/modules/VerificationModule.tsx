import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Sparkles,
  Copy,
  Printer,
  Download,
  Trash2,
  History,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  autoFixFromVerification,
  runNineAIVerification,
  type VerificationResponse,
} from '../lib/aiClient';
import { downloadTextFile, makeId } from '../lib/pwa';
import type { VerificationRecord } from '../types';

const DOMAINS = [
  'General Office',
  'University Clerk',
  'Banking Complaint',
  'Shop / POS Billing',
  'Real Estate Agreement',
  'Revenue / Land Record',
  'Audit Report',
  'Code / Technical',
];

export const VerificationModule: React.FC = () => {
  const { settings, data, upsertItem, removeItem, logAudit, showToast } = useWorkspace();
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState('General Office');
  const [language, setLanguage] = useState('Auto');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [activeResult, setActiveResult] = useState<VerificationRecord | null>(null);
  const [correctedText, setCorrectedText] = useState('');
  const [activeProviders, setActiveProviders] = useState<VerificationResponse['externalProvidersActive'] | null>(null);

  const importOptions = useMemo(() => {
    const items: { key: string; label: string; domain: string; title: string; body: string }[] = [];
    data.clerkRecords.slice(0, 12).forEach((r) => {
      items.push({
        key: `clk-${r.id}`,
        label: `[Clerk] ${r.diaryNo} — ${r.subject}`,
        domain: 'University Clerk',
        title: `${r.diaryNo}: ${r.subject}`,
        body: `Diary No: ${r.diaryNo}\nType: ${r.type}\nApplicant: ${r.applicantName}\nDepartment: ${r.department}\nDate: ${r.date}\nStatus: ${r.status}\n\nDetails:\n${r.details}${r.aiDraft ? `\n\nDraft Letter:\n${r.aiDraft}` : ''}`,
      });
    });
    data.complaints.slice(0, 12).forEach((c) => {
      items.push({
        key: `cmp-${c.id}`,
        label: `[Banking] ${c.complaintNumber} — ${c.customerName}`,
        domain: 'Banking Complaint',
        title: `${c.complaintNumber}: ${c.bankName}`,
        body: `Complaint Ref: ${c.complaintNumber}\nCustomer: ${c.customerName} (${c.customerContact})\nBank: ${c.bankName}\nCategory: ${c.category}\nPriority: ${c.priority} | Status: ${c.status}\nDate: ${c.complaintDate}\n\nDescription:\n${c.description}${c.aiAnalysis?.draftCustomerResponse ? `\n\nDraft Response:\n${c.aiAnalysis.draftCustomerResponse}` : ''}`,
      });
    });
    data.shopSales.slice(0, 8).forEach((s) => {
      items.push({
        key: `sale-${s.id}`,
        label: `[POS Bill] ${s.receiptNo} — ${s.customerName}`,
        domain: 'Shop / POS Billing',
        title: `Receipt ${s.receiptNo}`,
        body: `Receipt: ${s.receiptNo}\nCustomer: ${s.customerName}\nDate: ${s.date}\nPayment: ${s.paymentMethod}\nItems:\n${s.items.map((i) => `- ${i.name}: ${i.qty} x ${i.price} = ${i.qty * i.price}`).join('\n')}\nSubtotal: ${s.subtotal}\nDiscount: ${s.discount}\nTotal: ${s.total}`,
      });
    });
    data.properties.slice(0, 8).forEach((p) => {
      items.push({
        key: `prop-${p.id}`,
        label: `[Real Estate] ${p.code} — ${p.title}`,
        domain: 'Real Estate Agreement',
        title: `${p.code}: ${p.title}`,
        body: `Code: ${p.code}\nProperty: ${p.title} (${p.propertyType})\nArea: ${p.areaSize}\nLocation: ${p.location}\nSeller: ${p.sellerName}\nBuyer: ${p.buyerName}\nDemand: ${p.demandPrice} | Paid/Token: ${p.paidAmount} | Balance: ${p.demandPrice - p.paidAmount}\nCommission: ${p.commissionPct}% (${Math.round((p.demandPrice * p.commissionPct) / 100)})\nNotes: ${p.notes}`,
      });
    });
    data.revenueRecords.slice(0, 8).forEach((r) => {
      items.push({
        key: `rev-${r.id}`,
        label: `[Revenue] ${r.refNo} — ${r.ownerName}`,
        domain: 'Revenue / Land Record',
        title: `${r.refNo}: ${r.recordType}`,
        body: `Ref No: ${r.refNo}\nType: ${r.recordType}\nOwner: ${r.ownerName}\nLocation: ${r.location}\nArea/Unit: ${r.areaOrUnit}\nAssessed: ${r.assessedAmount} | Collected: ${r.collectedAmount} | Pending: ${r.assessedAmount - r.collectedAmount}\nStatus: ${r.status}\nDate: ${r.date}\nNotes: ${r.notes}`,
      });
    });
    data.auditFindings.slice(0, 8).forEach((a) => {
      items.push({
        key: `aud-${a.id}`,
        label: `[Audit] ${a.auditRef} — ${a.title}`,
        domain: 'Audit Report',
        title: `${a.auditRef}: ${a.title}`,
        body: `Audit Ref: ${a.auditRef}\nDepartment: ${a.department}\nCategory: ${a.category} | Severity: ${a.severity}\nFinancial Impact: ${a.financialImpact}\nFinding:\n${a.description}\n\nRecommendation:\n${a.recommendation}`,
      });
    });
    return items;
  }, [data]);

  const handleLoadRecord = (key: string) => {
    const found = importOptions.find((o) => o.key === key);
    if (!found) return;
    setTitle(found.title);
    setDomain(found.domain);
    setContent(found.body);
    showToast('Loaded record for 9-AI verification.', 'info');
  };

  const runVerify = async (overrideContent?: string) => {
    const textToVerify = (overrideContent ?? content).trim();
    if (!textToVerify) {
      showToast('Paste work text or select a workspace record first.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await runNineAIVerification({
        title: title.trim() || `${domain} Check`,
        domain,
        content: textToVerify,
        language,
      });
      setActiveProviders(res.externalProvidersActive);
      const record: VerificationRecord = {
        id: makeId('ver'),
        ownerId: settings.ownerId,
        title: title.trim() || `${domain} Check`,
        domain,
        originalContent: textToVerify,
        overallVerdict: res.overallVerdict,
        averageScore: res.averageScore,
        passCount: res.passCount,
        warnCount: res.warnCount,
        failCount: res.failCount,
        reviewers: res.reviewers,
        createdAt: res.verifiedAt,
        updatedAt: res.verifiedAt,
      };
      setActiveResult(record);
      setCorrectedText('');
      await upsertItem('verifications', record);
      await logAudit('Ran 9-AI verification', 'Verification Center', `${record.title} — ${record.overallVerdict} (${record.averageScore}/100)`);
      showToast(`9-AI check complete: ${record.overallVerdict} (${record.averageScore}/100)`, record.overallVerdict === 'PASS' ? 'success' : 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '9-AI verification failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const runAutoFix = async () => {
    if (!activeResult) return;
    setFixing(true);
    try {
      const findingsSummary = activeResult.reviewers
        .map(
          (r) =>
            `#${r.slot} ${r.name} (${r.verdict}, ${r.score}/100): ${r.summary}\nIssues: ${r.issues.join('; ') || 'None'}\nFixes: ${r.fixes.join('; ') || 'None'}`
        )
        .join('\n\n');
      const res = await autoFixFromVerification({
        content: activeResult.originalContent,
        findingsSummary,
        language,
      });
      setCorrectedText(res.corrected);
      const updated = { ...activeResult, correctedContent: res.corrected };
      setActiveResult(updated);
      await upsertItem('verifications', updated);
      showToast(`Improved draft generated via ${res.model}. You can re-verify now.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Auto-fix failed.', 'error');
    } finally {
      setFixing(false);
    }
  };

  const exportReport = (rec: VerificationRecord) => {
    const lines = [
      `9-AI VERIFICATION REPORT — ${rec.title}`,
      `Domain: ${rec.domain} | Date: ${new Date(rec.createdAt).toLocaleString()}`,
      `Overall Verdict: ${rec.overallVerdict} | Average Score: ${rec.averageScore}/100`,
      `Pass: ${rec.passCount} | Warnings: ${rec.warnCount} | Fail: ${rec.failCount}`,
      ``,
      `=== 9 REVIEWER VERDICTS ===`,
      ...rec.reviewers.map(
        (r) =>
          `\n#${r.slot} ${r.name} [${r.verdict} · ${r.score}/100]\nProvider: ${r.actualProvider} (${r.actualModel})${r.fallbackNote ? ` — ${r.fallbackNote}` : ''}\nSummary: ${r.summary}\nIssues: ${r.issues.join(' | ') || 'None'}\nFixes: ${r.fixes.join(' | ') || 'None'}`
      ),
      rec.correctedContent ? `\n\n=== AUTO-CORRECTED VERSION ===\n${rec.correctedContent}` : '',
    ];
    downloadTextFile(`verify-report-${rec.id}.txt`, lines.join('\n'), 'text/plain');
  };

  const verdictColor = (v: 'PASS' | 'WARNING' | 'FAIL') =>
    v === 'PASS'
      ? 'text-emerald-700 dark:text-emerald-400'
      : v === 'FAIL'
      ? 'text-rose-700 dark:text-rose-400'
      : 'text-amber-700 dark:text-amber-400';

  const VerdictIcon = ({ v, className }: { v: 'PASS' | 'WARNING' | 'FAIL'; className?: string }) => {
    if (v === 'PASS') return <CheckCircle2 className={className || 'w-4 h-4 text-emerald-600'} />;
    if (v === 'FAIL') return <XCircle className={className || 'w-4 h-4 text-rose-600'} />;
    return <AlertTriangle className={className || 'w-4 h-4 text-amber-600'} />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">9-AI Verification Center</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Apna kaam finalize karne se pehle 9 alag AI auditors se cross-check aur verify karwayein — galti pakrein, math check karein, aur 1 click mein fix karein.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {data.verifications.length} saved report(s)
        </div>
      </div>

      {/* Input Workbench */}
      <section className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-500 mb-1">Load Saved Record (Optional)</label>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleLoadRecord(e.target.value);
                e.target.value = '';
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">-- Select from Clerk, Banking, Shop, Property, Revenue, Audit --</option>
              {importOptions.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-500 mb-1">Work Type / Department</label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {DOMAINS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-500 mb-1">Report Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option>Auto</option>
              <option>English</option>
              <option>Roman Urdu</option>
              <option>Urdu</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-500 mb-1">Report Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. NOC Draft #12"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <textarea
          rows={7}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Yahan apna letter, complaint response, POS bill, real estate agreement, revenue record, audit report, ya code paste karein..."
          className="w-full p-3.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 outline-none font-mono"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            OpenAI ChatGPT (<code className="font-mono">OPENAI_API_KEY</code>), Claude, Groq, DeepSeek &amp; OpenRouter work automatically when set on server Secrets; otherwise Gemini runs all 9 independent audit roles transparently.
          </div>
          <button
            onClick={() => runVerify()}
            disabled={busy || !content.trim()}
            className="px-5 py-2.5 rounded-lg accent-bg text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer shrink-0"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {busy ? 'Running 9 AI Auditors...' : 'Check & Verify with 9 AI'}
          </button>
        </div>
      </section>

      {/* Active 9-AI Verification Result */}
      {activeResult && (
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <VerdictIcon v={activeResult.overallVerdict} className="w-7 h-7 shrink-0 mt-0.5" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold">{activeResult.title}</h2>
                  <span className={`font-display text-sm font-bold ${verdictColor(activeResult.overallVerdict)}`}>
                    {activeResult.overallVerdict}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Score: <strong className="text-slate-900 dark:text-slate-100">{activeResult.averageScore}/100</strong> ·{' '}
                  {activeResult.passCount} Pass · {activeResult.warnCount} Warning · {activeResult.failCount} Fail ·{' '}
                  {new Date(activeResult.createdAt).toLocaleString()}
                </div>
                {activeProviders && (
                  <div className="mt-1 text-[11px] text-slate-500">
                    Active Server Engines:{' '}
                    {Object.entries(activeProviders)
                      .filter(([, on]) => on)
                      .map(([k]) => (k === 'openai' ? 'ChatGPT (OpenAI)' : k.toUpperCase()))
                      .join(', ') || 'None'}
                  </div>
                )}
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2 shrink-0">
              <button
                onClick={runAutoFix}
                disabled={fixing}
                className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {fixing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Auto-Fix with All 9 Reviews
              </button>
              <button
                onClick={() => exportReport(activeResult)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <button
                onClick={() => window.print()}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          {/* 3x3 Grid of All 9 Independent Reviewers */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeResult.reviewers.map((rev) => (
              <article
                key={rev.slot}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-slate-400">Reviewer #{rev.slot} of 9</div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {rev.name}
                    </h3>
                    <div className="text-[11px] text-slate-500 mt-0.5">{rev.focus}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-xs font-bold ${verdictColor(rev.verdict)}`}>{rev.verdict}</div>
                    <div className="font-mono text-base font-bold tabular-nums">{rev.score}</div>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
                  Engine: <span className="font-medium text-slate-700 dark:text-slate-200">{rev.actualProvider}</span>{' '}
                  <span className="font-mono">({rev.actualModel})</span>
                  {rev.fallbackNote && (
                    <div className="text-amber-600 dark:text-amber-400 mt-0.5">{rev.fallbackNote}</div>
                  )}
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{rev.summary}</p>

                {rev.issues.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Issues Found</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {rev.issues.map((it, idx) => (
                        <li key={idx}>{it}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {rev.fixes.length > 0 && (
                  <div className="space-y-1 mt-auto">
                    <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Suggested Fixes</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {rev.fixes.map((fx, idx) => (
                        <li key={idx}>{fx}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>

          {/* Auto-Corrected Draft */}
          {(correctedText || activeResult.correctedContent) && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-sm text-emerald-700 dark:text-emerald-400">
                  Corrected Final Version (Based on All 9 Audits)
                </h3>
                <div className="no-print flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      const val = correctedText || activeResult.correctedContent || '';
                      navigator.clipboard.writeText(val);
                      showToast('Corrected text copied.', 'success');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <button
                    onClick={() => {
                      const val = correctedText || activeResult.correctedContent || '';
                      setContent(val);
                      runVerify(val);
                    }}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Re-Verify Fixed Version
                  </button>
                </div>
              </div>
              <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs whitespace-pre-wrap leading-relaxed font-sans text-slate-800 dark:text-slate-100">
                {correctedText || activeResult.correctedContent}
              </pre>
            </div>
          )}
        </section>
      )}

      {/* Saved Verification History */}
      <section className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 accent-text" />
          <h2 className="font-display font-semibold text-sm">Saved Verification History</h2>
        </div>
        {data.verifications.length === 0 ? (
          <p className="text-xs text-slate-500">No verification reports saved yet. Run your first 9-AI check above.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {data.verifications.slice(0, 20).map((rec) => (
              <div key={rec.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => {
                    setActiveResult(rec);
                    setTitle(rec.title);
                    setDomain(rec.domain);
                    setContent(rec.originalContent);
                    setCorrectedText(rec.correctedContent || '');
                  }}
                  className="text-left min-w-0 flex-1 cursor-pointer hover:underline"
                >
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{rec.title}</div>
                  <div className="text-slate-500 tabular-nums">
                    {rec.domain} · {rec.averageScore}/100 · {rec.passCount} Pass / {rec.warnCount} Warn / {rec.failCount} Fail ·{' '}
                    {new Date(rec.createdAt).toLocaleString()}
                  </div>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`font-bold ${verdictColor(rec.overallVerdict)}`}>{rec.overallVerdict}</span>
                  <button
                    onClick={() => exportReport(rec)}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    title="Export report"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeItem('verifications', rec.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete report"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
