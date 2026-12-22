import React, { useMemo, useState } from 'react';
import { Plus, FileDown, Trash2, Printer, ShieldAlert } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { exportToCsv, makeId } from '../lib/pwa';
import type { TransactionRecord } from '../types';

export const FinanceModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, showToast } = useWorkspace();
  const [form, setForm] = useState({
    type: 'Income' as 'Income' | 'Expense',
    category: 'Service Retainer',
    description: '',
    amount: '',
    partyName: '',
    date: new Date().toISOString().slice(0, 10),
    paymentStatus: 'Paid' as TransactionRecord['paymentStatus'],
  });
  const [invoiceTarget, setInvoiceTarget] = useState<TransactionRecord | null>(null);

  const totals = useMemo(() => {
    const income = data.transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
    const expense = data.transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);
    const byCategory = new Map<string, number>();
    data.transactions.filter((t) => t.type === 'Expense').forEach((t) => {
      byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount);
    });
    return { income, expense, net: income - expense, categories: Array.from(byCategory.entries()) };
  }, [data.transactions]);

  const addTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!amt || amt <= 0 || !form.description.trim()) return;
    const now = new Date().toISOString();
    const record: TransactionRecord = {
      id: makeId('tx'),
      ownerId: settings.ownerId,
      reference: `${form.type === 'Income' ? 'INV' : 'EXP'}-${new Date().getFullYear()}-${String(data.transactions.length + 1).padStart(3, '0')}`,
      type: form.type,
      category: form.category.trim() || 'General',
      description: form.description.trim(),
      amount: amt,
      date: form.date,
      paymentStatus: form.paymentStatus,
      partyName: form.partyName.trim() || 'Internal',
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('transactions', record);
    setForm({ ...form, description: '', amount: '', partyName: '' });
    showToast(`${record.reference} saved.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Finance & Accounts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Internal income & expense ledger, payment tracking, expense breakdown, and printable invoices/receipts.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('finance-ledger.csv', data.transactions as unknown as Record<string, unknown>[])}
          disabled={!data.transactions.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
        <span>This module is an internal office ledger and invoicing tool, not a licensed banking, tax, or statutory accounting service.</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Income</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{totals.income.toLocaleString()}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Expenses</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{totals.expense.toLocaleString()}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Net Balance</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totals.net.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={addTx} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display font-semibold text-sm">Record Entry</h2>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['Income', 'Expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm({ ...form, type: t })}
                className={`py-1.5 rounded-md text-xs font-medium cursor-pointer ${form.type === t ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
          <input value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} placeholder="Client / Vendor" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
          <div className="grid grid-cols-2 gap-2">
            <input required type="number" min="1" step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount *" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 tabular-nums outline-none" />
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Category" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as TransactionRecord['paymentStatus'] })} className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none">
              <option>Paid</option>
              <option>Pending</option>
              <option>Overdue</option>
            </select>
          </div>
          <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Save Entry
          </button>

          {totals.categories.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold">Expenses by Category</div>
              {totals.categories.map(([cat, amt]) => {
                const pct = totals.expense > 0 ? Math.round((amt / totals.expense) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400 truncate">{cat}</span>
                      <span className="font-mono tabular-nums">{amt.toLocaleString()} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full accent-bg rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </form>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          {data.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No ledger entries yet.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Ref</th>
                  <th className="py-2.5 px-4 font-medium">Description</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">{t.reference}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{t.description}</div>
                      <div className="text-xs text-slate-500">{t.partyName} · {t.category} · {t.date} · {t.paymentStatus}</div>
                    </td>
                    <td className={`py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold ${t.type === 'Income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {t.type === 'Income' ? '+' : '-'}{t.amount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button onClick={() => setInvoiceTarget(t)} className="text-xs accent-text hover:underline mr-2 cursor-pointer">
                        Receipt
                      </button>
                      <button onClick={() => removeItem('transactions', t.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Printable Invoice / Receipt Modal */}
      {invoiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="font-display font-bold text-lg">{settings.organizationName}</div>
                <div className="text-xs text-slate-500">{invoiceTarget.type === 'Income' ? 'Official Receipt / Invoice' : 'Expense Voucher'}</div>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <div>{invoiceTarget.reference}</div>
                <div className="text-slate-500">{invoiceTarget.date}</div>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Party</span><span className="font-medium">{invoiceTarget.partyName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Category</span><span>{invoiceTarget.category}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Status</span><span>{invoiceTarget.paymentStatus}</span></div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300">{invoiceTarget.description}</div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between font-display font-bold text-lg tabular-nums">
                <span>Total Amount</span>
                <span>{invoiceTarget.amount.toLocaleString()}</span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 pt-2">
              <button onClick={() => setInvoiceTarget(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">Close</button>
              <button onClick={() => window.print()} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
