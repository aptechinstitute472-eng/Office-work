import React, { useMemo, useState } from 'react';
import { Plus, ShoppingCart, Printer, FileDown, Trash2, Sparkles, Loader2, Minus } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { ShopProduct, ShopSale, ShopSaleItem } from '../types';

export const ShopModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, logAudit, showToast } = useWorkspace();
  const [tab, setTab] = useState<'pos' | 'inventory' | 'sales'>('pos');
  const [cart, setCart] = useState<ShopSaleItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<ShopSale['paymentMethod']>('Cash');
  const [receipt, setReceipt] = useState<ShopSale | null>(null);
  const [aiMessage, setAiMessage] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [prodForm, setProdForm] = useState({
    sku: '',
    name: '',
    category: 'General',
    costPrice: '',
    salePrice: '',
    stock: '10',
    minStock: '5',
    unit: 'Pcs',
  });

  const lowStock = useMemo(() => data.shopProducts.filter((p) => p.stock <= p.minStock), [data.shopProducts]);
  const totalSales = useMemo(() => data.shopSales.reduce((s, x) => s + x.total, 0), [data.shopSales]);
  const totalProfit = useMemo(() => data.shopSales.reduce((s, x) => s + x.profit, 0), [data.shopSales]);

  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);
  const total = Math.max(0, subtotal - (Number(discount) || 0));

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.salePrice) return;
    const now = new Date().toISOString();
    const product: ShopProduct = {
      id: makeId('prd'),
      ownerId: settings.ownerId,
      sku: prodForm.sku.trim() || `SKU-${String(data.shopProducts.length + 101)}`,
      name: prodForm.name.trim(),
      category: prodForm.category.trim() || 'General',
      costPrice: Number(prodForm.costPrice) || 0,
      salePrice: Number(prodForm.salePrice) || 0,
      stock: Number(prodForm.stock) || 0,
      minStock: Number(prodForm.minStock) || 5,
      unit: prodForm.unit.trim() || 'Pcs',
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('shopProducts', product);
    setProdForm({ sku: '', name: '', category: prodForm.category, costPrice: '', salePrice: '', stock: '10', minStock: '5', unit: 'Pcs' });
    showToast(`Added ${product.name} to inventory.`, 'success');
  };

  const addToCart = (p: ShopProduct) => {
    if (p.stock <= 0) {
      showToast(`${p.name} is out of stock.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        if (existing.qty >= p.stock) return prev;
        return prev.map((i) => (i.productId === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId: p.id, name: p.name, qty: 1, price: p.salePrice, costPrice: p.costPrice }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    const product = data.shopProducts.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const next = i.qty + delta;
          if (product && next > product.stock) return i;
          return { ...i, qty: next };
        })
        .filter((i) => i.qty > 0)
    );
  };

  const checkout = async () => {
    if (!cart.length) return;
    const now = new Date().toISOString();
    const cost = cart.reduce((s, i) => s + i.costPrice * i.qty, 0);
    const sale: ShopSale = {
      id: makeId('sale'),
      ownerId: settings.ownerId,
      receiptNo: `RCP-${new Date().getFullYear()}-${String(data.shopSales.length + 1).padStart(4, '0')}`,
      customerName: customerName.trim() || 'Walk-in Customer',
      items: cart,
      subtotal,
      discount: Number(discount) || 0,
      total,
      profit: total - cost,
      paymentMethod,
      date: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('shopSales', sale);
    // Deduct sold stock
    for (const item of cart) {
      const prod = data.shopProducts.find((p) => p.id === item.productId);
      if (prod) {
        await upsertItem('shopProducts', { ...prod, stock: Math.max(0, prod.stock - item.qty) });
      }
    }
    await logAudit('Completed POS sale', 'Shop & Retail', `${sale.receiptNo} — Total ${sale.total}`);
    setReceipt(sale);
    setCart([]);
    setDiscount(0);
    setCustomerName('Walk-in Customer');
    showToast(`Receipt ${sale.receiptNo} created and stock updated.`, 'success');
  };

  const generateBusinessSummary = async () => {
    setAiBusy(true);
    try {
      const res = await generateOfficeDocument({
        docType: 'Retail Shop Daily Briefing & Reorder Plan',
        title: 'Shop Performance & Restock Advice',
        organization: settings.organizationName,
        language: 'English',
        details: `Products Count: ${data.shopProducts.length}\nLow Stock Items: ${lowStock.map((p) => `${p.name} (${p.stock} left, min ${p.minStock})`).join(', ') || 'None'}\nTotal Sales Recorded: ${data.shopSales.length}\nGross Revenue: ${totalSales}\nEstimated Gross Profit: ${totalProfit}\nWrite a short practical summary and restock checklist.`,
      });
      setAiMessage(res.content);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI summary failed.', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Shop, Retail & POS System</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Fast billing counter, automatic stock deduction, low-stock alerts, profit tracker, and printable receipts.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('shop-sales.csv', data.shopSales as unknown as Record<string, unknown>[])}
          disabled={!data.shopSales.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export Sales CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Inventory Items</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{data.shopProducts.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Low Stock Alerts</div>
          <div className={`mt-1 font-display text-2xl font-bold tabular-nums ${lowStock.length ? 'text-amber-600' : ''}`}>{lowStock.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Total Sales</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totalSales.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Gross Profit</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{totalProfit.toLocaleString()}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        {([
          { id: 'pos', label: 'POS Billing Counter' },
          { id: 'inventory', label: 'Inventory & Stock' },
          { id: 'sales', label: 'Sales Ledger & AI' },
        ] as const).map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${tab === t.id ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {data.shopProducts.length === 0 ? (
              <div className="sm:col-span-2 xl:col-span-3 p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500">
                No products in stock yet. Switch to Inventory & Stock to add products.
              </div>
            ) : (
              data.shopProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 transition cursor-pointer"
                >
                  <div className="text-[11px] font-mono text-slate-400">{p.sku} · {p.category}</div>
                  <div className="font-medium text-sm mt-1 truncate">{p.name}</div>
                  <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold">{p.salePrice.toLocaleString()}</span>
                    <span className={p.stock <= p.minStock ? 'text-amber-600 font-medium' : 'text-slate-500'}>
                      {p.stock} {p.unit}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display font-semibold text-sm flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 accent-text" /> Current Bill
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer Name" className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as ShopSale['paymentMethod'])} className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option>Cash</option>
                <option>Card</option>
                <option>Bank Transfer</option>
                <option>Credit / Udhaar</option>
              </select>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">Click products to add them to the bill.</div>
              ) : (
                cart.map((item) => (
                  <div key={item.productId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{item.name}</div>
                      <div className="text-slate-500 tabular-nums">{item.price.toLocaleString()} × {item.qty}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateCartQty(item.productId, -1)} className="p-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <button onClick={() => updateCartQty(item.productId, 1)} className="p-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                    <div className="font-mono font-semibold tabular-nums w-16 text-right">{(item.price * item.qty).toLocaleString()}</div>
                  </div>
                ))
              )}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="font-mono tabular-nums">{subtotal.toLocaleString()}</span></div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Discount</span>
                <input type="number" min="0" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-24 px-2 py-1 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="flex justify-between text-base font-display font-bold tabular-nums pt-1">
                <span>Total</span>
                <span>{total.toLocaleString()}</span>
              </div>
            </div>
            <button onClick={checkout} disabled={!cart.length} className="w-full py-2.5 rounded-lg accent-bg text-white text-xs font-medium disabled:opacity-40 cursor-pointer">
              Complete Sale & Print Receipt
            </button>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={addProduct} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-sm">Add Product</h2>
            <input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="Product Name *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <input value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} placeholder="SKU (auto)" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })} placeholder="Category" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="number" required value={prodForm.costPrice} onChange={(e) => setProdForm({ ...prodForm, costPrice: e.target.value })} placeholder="Cost Price" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
              <input type="number" required value={prodForm.salePrice} onChange={(e) => setProdForm({ ...prodForm, salePrice: e.target.value })} placeholder="Sale Price *" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
              <input type="number" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} placeholder="Stock Qty" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
              <input type="number" value={prodForm.minStock} onChange={(e) => setProdForm({ ...prodForm, minStock: e.target.value })} placeholder="Alert Level" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">Save Product</button>
          </form>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">SKU</th>
                  <th className="py-2.5 px-4 font-medium">Product</th>
                  <th className="py-2.5 px-4 font-medium text-right">Sale</th>
                  <th className="py-2.5 px-4 font-medium text-right">Stock</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {data.shopProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-mono text-xs">{p.sku}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.category} · Cost {p.costPrice.toLocaleString()}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs">{p.salePrice.toLocaleString()}</td>
                    <td className={`py-2.5 px-4 text-right font-mono text-xs ${p.stock <= p.minStock ? 'text-amber-600 font-semibold' : ''}`}>{p.stock} {p.unit}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button onClick={() => removeItem('shopProducts', p.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'sales' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">Recent Sales Receipts</span>
            <button onClick={generateBusinessSummary} disabled={aiBusy} className="px-3.5 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
              {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              AI Restock & Profit Summary
            </button>
          </div>
          {aiMessage && (
            <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-sans whitespace-pre-wrap leading-relaxed">{aiMessage}</pre>
          )}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.shopSales.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No sales completed yet.</div>
            ) : (
              data.shopSales.map((s) => (
                <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-medium">{s.receiptNo} — {s.customerName}</div>
                    <div className="text-xs text-slate-500 tabular-nums">{s.date} · {s.paymentMethod} · {s.items.length} item(s) · Profit {s.profit.toLocaleString()}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold tabular-nums">{s.total.toLocaleString()}</span>
                    <button onClick={() => setReceipt(s)} className="text-xs accent-text hover:underline cursor-pointer">Receipt</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
              <div className="font-display font-bold text-base">{settings.organizationName}</div>
              <div className="text-xs text-slate-500 font-mono">{receipt.receiptNo} · {receipt.date}</div>
              <div className="text-xs text-slate-500">{receipt.customerName} · {receipt.paymentMethod}</div>
            </div>
            <div className="space-y-1.5 text-xs">
              {receipt.items.map((i) => (
                <div key={i.productId} className="flex justify-between tabular-nums">
                  <span>{i.name} ×{i.qty}</span>
                  <span className="font-mono">{(i.price * i.qty).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-dashed border-slate-300 dark:border-slate-700 space-y-1 text-xs tabular-nums">
              <div className="flex justify-between"><span>Discount</span><span className="font-mono">-{receipt.discount.toLocaleString()}</span></div>
              <div className="flex justify-between text-base font-bold"><span>Total Paid</span><span className="font-mono">{receipt.total.toLocaleString()}</span></div>
            </div>
            <div className="no-print flex gap-2 justify-end pt-2">
              <button onClick={() => setReceipt(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">Close</button>
              <button onClick={() => window.print()} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs flex items-center gap-1 cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
