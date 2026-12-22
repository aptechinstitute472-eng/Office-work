import React, { useState } from 'react';
import { Plus, Play, Trash2, ArrowRight } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { makeId } from '../lib/pwa';
import type { WorkflowRecord, WorkflowStep } from '../types';

export const WorkflowsModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, pushNotification, showToast } = useWorkspace();
  const [name, setName] = useState('');
  const [schedule, setSchedule] = useState('Manual / On Event');
  const [trigger, setTrigger] = useState('New banking complaint created');
  const [condition, setCondition] = useState('Priority is High or Critical');
  const [action, setAction] = useState('Draft acknowledgement & notify officer');
  const [approval, setApproval] = useState('Manager approval required');

  const createWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const steps: WorkflowStep[] = [
      { id: makeId('s'), type: 'trigger', label: `Trigger: ${trigger}`, config: trigger },
      { id: makeId('s'), type: 'condition', label: `Condition: ${condition}`, config: condition },
      { id: makeId('s'), type: 'action', label: `Action: ${action}`, config: action },
      { id: makeId('s'), type: 'approval', label: `Approval: ${approval}`, config: approval },
    ];
    const wf: WorkflowRecord = {
      id: makeId('wf'),
      ownerId: settings.ownerId,
      name: name.trim(),
      description: `${trigger} → ${action}`,
      enabled: true,
      schedule,
      steps,
      executions: [],
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('workflows', wf);
    setName('');
    showToast('Workflow created.', 'success');
  };

  const runTest = async (wf: WorkflowRecord) => {
    const status = wf.steps.some((s) => s.type === 'approval') ? 'Awaiting Approval' : 'Succeeded';
    const next: WorkflowRecord = {
      ...wf,
      executions: [
        { at: new Date().toISOString(), status, summary: `Test run completed (${wf.steps.length} steps evaluated).` },
        ...wf.executions.slice(0, 14),
      ],
    };
    await upsertItem('workflows', next);
    await pushNotification('Workflow executed', `${wf.name} — ${status}`, 'Approval');
    showToast(`Test run: ${status}`, 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Automation Builder</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Build trigger-condition-action workflows with manual approval gates and execution logs.
        </p>
      </div>

      <form onSubmit={createWorkflow} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Workflow Name *" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="Schedule / Trigger Frequency" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">1. Trigger</label>
            <input value={trigger} onChange={(e) => setTrigger(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">2. Condition</label>
            <input value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">3. Action</label>
            <input value={action} onChange={(e) => setAction(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">4. Approval Step</label>
            <input value={approval} onChange={(e) => setApproval(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Save Workflow
        </button>
      </form>

      <div className="space-y-4">
        {data.workflows.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            No workflows created yet. Define your first automation above.
          </div>
        ) : (
          data.workflows.map((wf) => (
            <div key={wf.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display font-semibold text-base">{wf.name}</div>
                  <div className="text-xs text-slate-500">{wf.schedule} · {wf.enabled ? 'Enabled' : 'Paused'} · {wf.executions.length} run(s)</div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => upsertItem('workflows', { ...wf, enabled: !wf.enabled })} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                    {wf.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button onClick={() => runTest(wf)} className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                    <Play className="w-3.5 h-3.5" /> Test Run
                  </button>
                  <button onClick={() => removeItem('workflows', wf.id)} className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {wf.steps.map((s, idx) => (
                  <React.Fragment key={s.id}>
                    <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                      {s.label}
                    </div>
                    {idx < wf.steps.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  </React.Fragment>
                ))}
              </div>
              {wf.executions.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-500">
                  {wf.executions.slice(0, 3).map((ex, i) => (
                    <div key={i} className="tabular-nums">{new Date(ex.at).toLocaleString()} · {ex.status} — {ex.summary}</div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
