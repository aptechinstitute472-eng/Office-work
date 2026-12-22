import React, { useState } from 'react';
import { Plus, ThumbsUp, Trash2, FlaskConical } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { makeId } from '../lib/pwa';
import type { LabIdea } from '../types';

const EXPERIMENTAL_PLUGINS = [
  { name: 'Document-to-Workflow Converter', status: 'Experimental', desc: 'Parse SOP documents into trigger-condition-action workflow steps.' },
  { name: 'Multi-Agent Case Review Room', status: 'Prototype', desc: 'Combine Banking Complaint Agent and Office Manager Agent for second opinions.' },
  { name: 'Natural Language Spreadsheet Helper', status: 'Concept', desc: 'Convert plain-English rules into CSV/Excel formulas and clean tables.' },
  { name: 'Smart Cross-Department Router', status: 'Concept', desc: 'Automatically propose which department should handle an incoming request.' },
];

export const InnovationLabModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, showToast } = useWorkspace();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState('AI Productivity');
  const [stage, setStage] = useState<LabIdea['stage']>('Concept');

  const addIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const idea: LabIdea = {
      id: makeId('lab'),
      ownerId: settings.ownerId,
      title: title.trim(),
      summary: summary.trim(),
      category,
      stage,
      votes: 1,
      experimental: true,
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('labIdeas', idea);
    setTitle('');
    setSummary('');
    showToast('Experimental idea saved to Innovation Lab.', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
          <FlaskConical className="w-5 h-5 accent-text" />
          aryan Innovation Lab
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Experimental concepts, prototype modules, and future office inventions. Items here are explicitly experimental until fully validated.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {EXPERIMENTAL_PLUGINS.map((p) => (
          <div key={p.name} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
            <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">{p.status} · Plugin Roadmap</div>
            <div className="font-display font-semibold text-sm">{p.name}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{p.desc}</p>
          </div>
        ))}
      </div>

      <form onSubmit={addIdea} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-display font-semibold text-sm">Log Experimental Idea or Feature Request</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Invention / Tool Name *" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <select value={stage} onChange={(e) => setStage(e.target.value as LabIdea['stage'])} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option>Concept</option><option>Prototype</option><option>Testing</option><option>Ready</option>
          </select>
        </div>
        <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Describe the workflow problem this invention solves..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
        <button type="submit" className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add to Lab
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.labIdeas.map((idea) => (
          <div key={idea.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">{idea.category} · {idea.stage} · Experimental</div>
              <div className="font-display font-semibold text-sm mt-0.5">{idea.title}</div>
              {idea.summary && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{idea.summary}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => upsertItem('labIdeas', { ...idea, votes: idea.votes + 1 })} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1 tabular-nums cursor-pointer">
                <ThumbsUp className="w-3 h-3" /> {idea.votes}
              </button>
              <button onClick={() => removeItem('labIdeas', idea.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
