import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Sparkles,
  FileDown,
  Printer,
  Trash2,
  Paperclip,
  Loader2,
  ShieldAlert,
  FileText,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { analyzeBankingComplaint, generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '../types';

const STATUSES: ComplaintStatus[] = [
  'New',
  'Under Review',
  'In Progress',
  'Pending',
  'Escalated',
  'Resolved',
  'Closed',
  'Rejected',
];

const PRIORITIES: ComplaintPriority[] = ['Low', 'Medium', 'High', 'Critical'];

const CATEGORIES = [
  'ATM / Card Deduction',
  'Mobile Banking Transfer',
  'Unauthorized Transaction',
  'Account Blocking / KYC',
  'Cheque / Clearing Delay',
  'POS / Merchant Dispute',
  'Service Charges Inquiry',
  'Customer Service Delay',
  'Other Banking Matter',
];

export const BankingModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, pushNotification, showToast } = useWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | ComplaintPriority>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [docType, setDocType] = useState('Complaint Acknowledgement');
  const [generatingDoc, setGeneratingDoc] = useState(false);
  const [generatedDoc, setGeneratedDoc] = useState('');
  const [language, setLanguage] = useState('English');

  const [form, setForm] = useState({
    customerName: '',
    customerContact: '',
    accountRef: '',
    bankName: '',
    category: CATEGORIES[0],
    description: '',
    complaintDate: new Date().toISOString().slice(0, 10),
    priority: 'Medium' as ComplaintPriority,
    department: 'Digital Banking Operations',
    attachments: [] as string[],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.complaints.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (!q) return true;
      return `${c.complaintNumber} ${c.customerName} ${c.bankName} ${c.category} ${c.description}`.toLowerCase().includes(q);
    });
  }, [data.complaints, search, statusFilter, priorityFilter]);

  const selected = data.complaints.find((c) => c.id === selectedId) || null;

  const nextComplaintNo = () => {
    const year = new Date().getFullYear();
    const seq = String(data.complaints.length + 1001).padStart(4, '0');
    return `CMP-${year}-${seq}`;
  };

  const createComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.bankName.trim() || !form.description.trim()) {
      showToast('Please enter customer name, bank name, and complaint description.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const comp: Complaint = {
      id: makeId('cmp'),
      ownerId: settings.ownerId,
      complaintNumber: nextComplaintNo(),
      customerName: form.customerName.trim(),
      customerContact: form.customerContact.trim(),
      accountRef: form.accountRef.trim(),
      bankName: form.bankName.trim(),
      category: form.category,
      description: form.description.trim(),
      complaintDate: form.complaintDate,
      priority: form.priority,
      status: 'New',
      department: form.department.trim() || 'Digital Banking Operations',
      attachments: form.attachments,
      notes: [],
      history: [{ at: now, action: 'Complaint registered', by: settings.hideRealName ? settings.nickname || 'Officer' : settings.displayName }],
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('complaints', comp);
    await logAudit('Registered complaint', 'Banking Office', `${comp.complaintNumber} (${comp.bankName})`);
    await pushNotification('New complaint registered', `${comp.complaintNumber} — ${comp.customerName} (${comp.priority})`, 'Complaint');
    setShowNew(false);
    setSelectedId(comp.id);
    setForm({
      customerName: '',
      customerContact: '',
      accountRef: '',
      bankName: '',
      category: CATEGORIES[0],
      description: '',
      complaintDate: new Date().toISOString().slice(0, 10),
      priority: 'Medium',
      department: 'Digital Banking Operations',
      attachments: [],
    });
    showToast(`Complaint ${comp.complaintNumber} registered.`, 'success');
  };

  const updateStatus = async (c: Complaint, status: ComplaintStatus) => {
    const actor = settings.hideRealName ? settings.nickname || 'Officer' : settings.displayName;
    const next: Complaint = {
      ...c,
      status,
      history: [{ at: new Date().toISOString(), action: `Status changed to ${status}`, by: actor }, ...c.history],
    };
    await upsertItem('complaints', next);
    await logAudit('Updated complaint status', 'Banking Office', `${c.complaintNumber} → ${status}`);
  };

  const addNote = async (c: Complaint) => {
    if (!noteText.trim()) return;
    const author = settings.hideRealName ? settings.nickname || 'Officer' : settings.displayName;
    const next: Complaint = {
      ...c,
      notes: [{ id: makeId('note'), text: noteText.trim(), author, createdAt: new Date().toISOString() }, ...c.notes],
      history: [{ at: new Date().toISOString(), action: 'Added internal note', by: author }, ...c.history],
    };
    await upsertItem('complaints', next);
    setNoteText('');
  };

  const runAIAnalysis = async (c: Complaint) => {
    setAnalyzing(true);
    try {
      const res = await analyzeBankingComplaint({
        complaintNumber: c.complaintNumber,
        bankName: c.bankName,
        customerName: c.customerName,
        description: c.description,
        attachments: c.attachments,
        language,
      });
      await upsertItem('complaints', {
        ...c,
        aiAnalysis: { ...res.analysis, analyzedAt: new Date().toISOString() },
        history: [
          { at: new Date().toISOString(), action: `AI analysis completed (${res.analysis.suggestedPriority} priority suggested)`, by: settings.studioName },
          ...c.history,
        ],
      });
      await pushNotification('AI complaint analysis ready', `${c.complaintNumber} analyzed by ${settings.studioName}.`, 'AI');
      showToast('AI analysis completed.', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'AI analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateLetter = async (c: Complaint) => {
    setGeneratingDoc(true);
    try {
      const res = await generateOfficeDocument({
        docType: `Banking ${docType}`,
        title: `${docType} — ${c.complaintNumber}`,
        organization: settings.organizationName,
        language,
        details: `Complaint Number: ${c.complaintNumber}\nCustomer: ${c.customerName} (${c.customerContact})\nBank: ${c.bankName}\nCategory: ${c.category}\nPriority: ${c.priority}\nStatus: ${c.status}\nDate: ${c.complaintDate}\nDescription: ${c.description}\nMissing documents noted: ${c.aiAnalysis?.missingDocuments.join(', ') || 'None recorded'}`,
      });
      setGeneratedDoc(res.content);
      showToast(`${docType} drafted.`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Document drafting failed.', 'error');
    } finally {
      setGeneratingDoc(false);
    }
  };

  const handleAttachmentSelect = (files: FileList | null) => {
    if (!files) return;
    const names = Array.from(files).map((f) => f.name);
    setForm((p) => ({ ...p, attachments: [...p.attachments, ...names].slice(0, 10) }));
  };

  const summary = useMemo(() => {
    const overdue = data.complaints.filter((c) => {
      if (['Resolved', 'Closed', 'Rejected'].includes(c.status)) return false;
      const ageDays = (Date.now() - new Date(c.complaintDate).getTime()) / 86400000;
      return ageDays > 7;
    }).length;
    return {
      total: data.complaints.length,
      active: data.complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length,
      escalated: data.complaints.filter((c) => c.status === 'Escalated').length,
      overdue,
    };
  }, [data.complaints]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Digital Banking Office</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Complaint registration, status tracking, AI triage, missing document checks, and official correspondence drafting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportToCsv('banking-complaints.csv', data.complaints as unknown as Record<string, unknown>[])}
            disabled={!data.complaints.length}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => setShowNew(true)}
            className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Complaint
          </button>
        </div>
      </div>

      {/* Compliance Notice */}
      <div className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          Compliance notice: This module manages complaint documentation and drafts only. It never accesses bank accounts, executes financial transactions, or fabricates official bank policies or rulings.
        </span>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Cases', value: summary.total },
          { label: 'Active Cases', value: summary.active },
          { label: 'Escalated', value: summary.escalated },
          { label: 'Overdue (>7 days)', value: summary.overdue },
        ].map((m) => (
          <div key={m.label} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="text-xs text-slate-500">{m.label}</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by complaint #, customer, bank, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | ComplaintStatus)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'All' | ComplaintPriority)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {/* List & Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`${selected ? 'lg:col-span-5' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden`}>
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-500">No complaints match your current view.</p>
              <button onClick={() => setShowNew(true)} className="mt-3 px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">
                Register First Complaint
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Reference</th>
                    <th className="py-2.5 px-4 font-medium">Customer / Bank</th>
                    <th className="py-2.5 px-4 font-medium">Priority</th>
                    <th className="py-2.5 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => {
                        setSelectedId(c.id);
                        setGeneratedDoc('');
                      }}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition ${
                        selectedId === c.id ? 'bg-slate-50 dark:bg-slate-800/70' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">{c.complaintNumber}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{c.customerName}</div>
                        <div className="text-xs text-slate-500">{c.bankName} · {c.category}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">{c.priority}</td>
                      <td className="py-3 px-4 text-xs text-right whitespace-nowrap font-medium">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detail Drawer */}
        {selected && (
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="font-mono text-xs text-slate-500 tabular-nums">{selected.complaintNumber} · {selected.complaintDate}</div>
                <h2 className="font-display text-lg font-bold mt-0.5">{selected.customerName}</h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  {selected.bankName} · {selected.category} · {selected.department}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={selected.status}
                  onChange={(e) => updateStatus(selected, e.target.value as ComplaintStatus)}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    await removeItem('complaints', selected.id);
                    setSelectedId(null);
                  }}
                  title="Delete complaint"
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button onClick={() => setSelectedId(null)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">Complaint Description</div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">{selected.description}</p>
              <div className="mt-2 text-xs text-slate-500">
                Contact: {selected.customerContact || 'Not provided'} · Account Ref: {selected.accountRef || 'N/A'} · Attachments: {selected.attachments.length ? selected.attachments.join(', ') : 'None'}
              </div>
            </div>

            {/* AI Intelligence Toolbar */}
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 accent-text" />
                  Complaint Intelligence ({settings.studioName})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <option>English</option>
                    <option>Urdu</option>
                    <option>Roman Urdu</option>
                  </select>
                  <button
                    onClick={() => runAIAnalysis(selected)}
                    disabled={analyzing}
                    className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {analyzing ? 'Analyzing...' : 'Analyze Case'}
                  </button>
                </div>
              </div>

              {selected.aiAnalysis && (
                <div className="space-y-3 text-xs pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-semibold">Detected Category:</span> {selected.aiAnalysis.detectedCategory} ·{' '}
                    <span className="font-semibold">Suggested Priority:</span> {selected.aiAnalysis.suggestedPriority}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selected.aiAnalysis.executiveSummary}</p>
                  {selected.aiAnalysis.missingDocuments.length > 0 && (
                    <div>
                      <div className="font-semibold text-amber-700 dark:text-amber-400">Missing Documents Check:</div>
                      <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                        {selected.aiAnalysis.missingDocuments.map((d, i) => <li key={i}>{d}</li>)}
                      </ul>
                    </div>
                  )}
                  <div>
                    <div className="font-semibold">Suggested Next Actions:</div>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {selected.aiAnalysis.nextActions.map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                  <div className="text-[11px] text-slate-500 italic">{selected.aiAnalysis.complianceNote}</div>
                </div>
              )}

              {/* Letter Generator */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <option>Complaint Acknowledgement</option>
                  <option>Customer Response</option>
                  <option>Escalation Letter</option>
                  <option>Follow-up Letter</option>
                  <option>Case Summary</option>
                  <option>Management Report</option>
                </select>
                <button
                  onClick={() => handleGenerateLetter(selected)}
                  disabled={generatingDoc}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium flex items-center gap-1.5 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  {generatingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                  Draft Letter
                </button>
              </div>
              {generatedDoc && (
                <div className="mt-2 p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold">{docType} Draft</span>
                    <button onClick={() => window.print()} className="text-xs flex items-center gap-1 accent-text hover:underline cursor-pointer">
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                  </div>
                  <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed text-slate-800 dark:text-slate-200">{generatedDoc}</pre>
                </div>
              )}
            </div>

            {/* Internal Notes */}
            <div>
              <div className="text-xs font-semibold mb-2">Internal Notes</div>
              <div className="flex gap-2 mb-3">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an officer note..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none"
                />
                <button onClick={() => addNote(selected)} className="px-3 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">
                  Save
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {selected.notes.length === 0 ? (
                  <p className="text-xs text-slate-400">No internal notes recorded.</p>
                ) : (
                  selected.notes.map((n) => (
                    <div key={n.id} className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-slate-800 dark:text-slate-200">{n.text}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{n.author} · {new Date(n.createdAt).toLocaleString()}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Case History */}
            <div>
              <div className="text-xs font-semibold mb-2">Audit History</div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto text-xs">
                {selected.history.map((h, i) => (
                  <div key={i} className="py-1.5 flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                    <span>{h.action}</span>
                    <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">{h.by} · {new Date(h.at).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Register Complaint Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <form onSubmit={createComplaint} className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Register Banking Complaint</h2>
              <button type="button" onClick={() => setShowNew(false)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Customer Name *</label>
                <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Customer Phone / Email</label>
                <input value={form.customerContact} onChange={(e) => setForm({ ...form, customerContact: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Bank / Institution Name *</label>
                <input required value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Masked Ref / Case Ticket</label>
                <input value={form.accountRef} onChange={(e) => setForm({ ...form, accountRef: e.target.value })} placeholder="Do not enter PINs or passwords" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Priority</label>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as ComplaintPriority })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none">
                  {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Complaint Date</label>
                <input type="date" value={form.complaintDate} onChange={(e) => setForm({ ...form, complaintDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Responsible Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Description *</label>
              <textarea required rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the complaint timeline, transaction reference, and desired resolution..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            </div>
            <div className="flex items-center gap-3 text-xs">
              <label className="px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                <Paperclip className="w-3.5 h-3.5" />
                Attach Filenames / Receipts
                <input type="file" multiple className="hidden" onChange={(e) => handleAttachmentSelect(e.target.files)} />
              </label>
              <span className="text-slate-500 truncate">{form.attachments.length ? form.attachments.join(', ') : 'No attachments yet'}</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">
                Register Complaint
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
