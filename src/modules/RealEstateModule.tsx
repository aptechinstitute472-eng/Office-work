import React, { useMemo, useState } from 'react';
import { Plus, FileDown, Printer, Trash2, Sparkles, Loader2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { PropertyRecord } from '../types';

const PROP_TYPES: PropertyRecord['propertyType'][] = ['Plot', 'House', 'Flat', 'Commercial Shop', 'Agricultural Land'];
const STATUSES: PropertyRecord['status'][] = ['Available', 'Booked', 'Sold', 'Rented'];

export const RealEstateModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, showToast } = useWorkspace();
  const [form, setForm] = useState({
    title: '',
    propertyType: 'Plot' as PropertyRecord['propertyType'],
    areaSize: '',
    location: '',
    sellerName: '',
    buyerName: '',
    demandPrice: '',
    paidAmount: '0',
    commissionPct: '2',
    status: 'Available' as PropertyRecord['status'],
    notes: '',
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aiDoc, setAiDoc] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [docMode, setDocMode] = useState('Property Sale / Token Agreement Draft');
  const [language, setLanguage] = useState('English');

  const totals = useMemo(() => {
    const portfolio = data.properties.reduce((s, p) => s + p.demandPrice, 0);
    const collected = data.properties.reduce((s, p) => s + p.paidAmount, 0);
    const commission = data.properties.reduce((s, p) => s + (p.demandPrice * p.commissionPct) / 100, 0);
    return { portfolio, collected, commission };
  }, [data.properties]);

  const selected = data.properties.find((p) => p.id === selectedId) || null;

  const addProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.location.trim()) return;
    const now = new Date().toISOString();
    const rec: PropertyRecord = {
      id: makeId('prop'),
      ownerId: settings.ownerId,
      code: `RE-${new Date().getFullYear()}-${String(data.properties.length + 1).padStart(2, '0')}`,
      title: form.title.trim(),
      propertyType: form.propertyType,
      areaSize: form.areaSize.trim() || 'N/A',
      location: form.location.trim(),
      sellerName: form.sellerName.trim(),
      buyerName: form.buyerName.trim(),
      demandPrice: Number(form.demandPrice) || 0,
      paidAmount: Number(form.paidAmount) || 0,
      commissionPct: Number(form.commissionPct) || 0,
      status: form.status,
      notes: form.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('properties', rec);
    await logAudit('Added property', 'Real Estate', `${rec.code} ${rec.title}`);
    setForm({ ...form, title: '', areaSize: '', location: '', sellerName: '', buyerName: '', demandPrice: '', paidAmount: '0', notes: '' });
    setSelectedId(rec.id);
    showToast(`Added ${rec.title}.`, 'success');
  };

  const draftDoc = async (p: PropertyRecord) => {
    setAiBusy(true);
    try {
      const balance = Math.max(0, p.demandPrice - p.paidAmount);
      const commission = (p.demandPrice * p.commissionPct) / 100;
      const res = await generateOfficeDocument({
        docType: docMode,
        title: `${docMode} — ${p.code}`,
        organization: settings.organizationName,
        language,
        details: `Property Code: ${p.code}\nTitle: ${p.title}\nType: ${p.propertyType}\nArea: ${p.areaSize}\nLocation: ${p.location}\nSeller/Owner: ${p.sellerName || '[Seller Name]'}\nBuyer/Client: ${p.buyerName || '[Buyer Name]'}\nTotal Price: ${p.demandPrice.toLocaleString()}\nToken/Paid: ${p.paidAmount.toLocaleString()}\nRemaining Balance: ${balance.toLocaleString()}\nAgent Commission (${p.commissionPct}%): ${commission.toLocaleString()}\nNotes: ${p.notes}\nAdd legal review disclaimer and signature placeholders.`,
      });
      setAiDoc(res.content);
      showToast('Draft prepared.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Drafting failed.', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Real Estate & Property Office</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Property inventory, token & installment balances, commission calculation, and AI agreement/listing drafts.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('properties.csv', data.properties as unknown as Record<string, unknown>[])}
          disabled={!data.properties.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Portfolio Value</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totals.portfolio.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Token / Installments Paid</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{totals.collected.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Projected Commission</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totals.commission.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={addProperty} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display font-semibold text-sm">Add Property / Deal</h2>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Property Title *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-2">
            <select value={form.propertyType} onChange={(e) => setForm({ ...form, propertyType: e.target.value as PropertyRecord['propertyType'] })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {PROP_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input value={form.areaSize} onChange={(e) => setForm({ ...form, areaSize: e.target.value })} placeholder="Area (e.g. 5 Marla)" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location / Sector / Society *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.sellerName} onChange={(e) => setForm({ ...form, sellerName: e.target.value })} placeholder="Seller / Owner" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={form.buyerName} onChange={(e) => setForm({ ...form, buyerName: e.target.value })} placeholder="Buyer / Client" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="number" value={form.demandPrice} onChange={(e) => setForm({ ...form, demandPrice: e.target.value })} placeholder="Total Price" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <input type="number" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} placeholder="Token / Paid" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <input type="number" step="0.1" value={form.commissionPct} onChange={(e) => setForm({ ...form, commissionPct: e.target.value })} placeholder="Comm. %" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PropertyRecord['status'] })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Installment plan or registry notes..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Save Property
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.properties.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No properties added yet.</div>
            ) : (
              data.properties.map((p) => {
                const balance = Math.max(0, p.demandPrice - p.paidAmount);
                return (
                  <div
                    key={p.id}
                    onClick={() => { setSelectedId(p.id); setAiDoc(''); }}
                    className={`p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${selectedId === p.id ? 'bg-slate-50 dark:bg-slate-800/60' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-sm">{p.title}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {p.code} · {p.propertyType} · {p.areaSize} · {p.location} · Balance {balance.toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <select value={p.status} onChange={(e) => upsertItem('properties', { ...p, status: e.target.value as PropertyRecord['status'] })} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <button onClick={() => removeItem('properties', p.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selected && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base">{selected.title}</h3>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Price {selected.demandPrice.toLocaleString()} · Paid {selected.paidAmount.toLocaleString()} · Commission {((selected.demandPrice * selected.commissionPct) / 100).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={docMode} onChange={(e) => setDocMode(e.target.value)} className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option>Property Sale / Token Agreement Draft</option>
                    <option>Token Receipt & Payment Schedule</option>
                    <option>Installment Reminder Notice</option>
                    <option>Marketing Listing Copy</option>
                  </select>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option>English</option><option>Urdu</option><option>Roman Urdu</option>
                  </select>
                  <button onClick={() => draftDoc(selected)} disabled={aiBusy} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                    {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    AI Draft
                  </button>
                </div>
              </div>
              {aiDoc && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                  <button onClick={() => window.print()} className="text-xs accent-text flex items-center gap-1 hover:underline cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print</button>
                  <pre className="text-sm font-sans whitespace-pre-wrap leading-relaxed">{aiDoc}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
