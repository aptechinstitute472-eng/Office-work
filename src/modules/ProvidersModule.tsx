import React, { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { type AIStatusResponse, fetchAIStatus, pingAI } from '../lib/aiClient';
import { useWorkspace } from '../context/WorkspaceContext';

export const ProvidersModule: React.FC = () => {
  const { showToast } = useWorkspace();
  const [status, setStatus] = useState<AIStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [pingResult, setPingResult] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchAIStatus();
      setStatus(res);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Unable to check AI providers.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runPing = async () => {
    setTesting(true);
    setPingResult(null);
    try {
      const res = await pingAI();
      setPingResult(`Connected to ${res.model} in ${res.latencyMs} ms (reply: ${res.reply}).`);
      showToast('AI connection test succeeded.', 'success');
    } catch (e) {
      setPingResult(`Connection check failed: ${e instanceof Error ? e.message : 'Error'}`);
      showToast('AI connection test failed.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">AI Provider Hub</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Server-side model availability, free-first configuration status, and live connectivity diagnostics. Secrets are managed safely in Settings &gt; Secrets on the server.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button onClick={runPing} disabled={testing} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Test Live Connection
          </button>
        </div>
      </div>

      {pingResult && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
          {pingResult}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Checking provider status...</div>
      ) : (
        <div className="space-y-4">
          {status?.providers.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-semibold text-base">{p.name}</h2>
                  <div className="text-xs text-slate-500">{p.tier}</div>
                </div>
                <span className={`text-xs font-medium flex items-center gap-1.5 ${p.status === 'connected' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {p.status === 'connected' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  {p.status.replace(/_/g, ' ')}
                </span>
              </div>
              {p.models.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {p.models.map((m) => (
                    <div key={m.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-medium">{m.id}</span>
                        <span className="text-slate-500 ml-2">{m.role}</span>
                      </div>
                      <span className={m.available ? 'text-emerald-600 font-medium' : 'text-slate-400'}>
                        {m.paidOnly ? 'Paid tier required' : m.available ? 'Available' : 'Key needed'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
