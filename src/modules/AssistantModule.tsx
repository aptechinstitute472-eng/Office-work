import React, { useMemo, useState } from 'react';
import { Send, Mic, MicOff, Loader2, Trash2, CheckCircle2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { sendAIChat } from '../lib/aiClient';
import { makeId } from '../lib/pwa';
import type { ChatMessage, TaskItem } from '../types';

const QUICK_COMMANDS = [
  'Find all pending complaints and summarize what needs attention.',
  "Prepare tomorrow's office tasks priority list.",
  'Draft a complaint summary report for this month.',
  'Create a polite follow-up letter template.',
];

export const AssistantModule: React.FC = () => {
  const { settings, updateSettings, data, upsertItem, pushNotification, showToast } = useWorkspace();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState('Auto');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);

  const workspaceSummary = useMemo(() => {
    const pendingComplaints = data.complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status));
    const openTasks = data.tasks.filter((t) => t.status !== 'Completed');
    const income = data.transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
    const expense = data.transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);
    return [
      `Workspace: ${settings.workspaceName}`,
      `Open Tasks (${openTasks.length}): ${openTasks.slice(0, 6).map((t) => `${t.title} [${t.priority}, due ${t.dueDate}]`).join('; ') || 'None'}`,
      `Pending Banking Complaints (${pendingComplaints.length}): ${pendingComplaints.slice(0, 6).map((c) => `${c.complaintNumber} ${c.customerName} (${c.bankName}, ${c.status})`).join('; ') || 'None'}`,
      `Students: ${data.students.length}, Teachers: ${data.teachers.length}, Employees: ${data.employees.length}, Documents: ${data.documents.length}`,
      `University Clerk Records: ${data.clerkRecords.length} (${data.clerkRecords.filter((r) => r.status !== 'Completed').length} pending)`,
      `Shop & POS: ${data.shopProducts.length} products (${data.shopProducts.filter((p) => p.stock <= p.minStock).length} low stock), ${data.shopSales.length} sales`,
      `Real Estate: ${data.properties.length} properties, Revenue Records: ${data.revenueRecords.length}, Audit Findings: ${data.auditFindings.length} (${data.auditFindings.filter((a) => a.status !== 'Closed').length} open)`,
      `Internal Ledger: Income ${income}, Expense ${expense}, Net ${income - expense}`,
    ].join('\n');
  }, [data, settings.workspaceName]);

  const sendPrompt = async (text: string) => {
    if (!text.trim() || busy) return;
    const userMsg: ChatMessage = { id: makeId('msg'), role: 'user', content: text.trim(), at: new Date().toISOString() };
    const nextHist = [...messages, userMsg];
    setMessages(nextHist);
    setInput('');
    setBusy(true);

    try {
      const lower = text.toLowerCase();
      const wantsTask = lower.includes('remind') || lower.includes('add task') || lower.includes('create task');
      const res = await sendAIChat({
        messages: settings.assistantMemoryEnabled ? nextHist.map((m) => ({ role: m.role, content: m.content })) : [{ role: 'user', content: text.trim() }],
        prompt: text.trim(),
        language,
        contextSummary: workspaceSummary,
        systemInstruction: `You are ${settings.assistantName} — Your Intelligent Office Companion inside ${settings.workspaceName}. Help manage tasks, reminders, complaints, emails, meetings, and office planning in English, Urdu, or Roman Urdu. Always ask for confirmation before consequential external actions and never invent data not in context.`,
      });

      const botMsg: ChatMessage = {
        id: makeId('msg'),
        role: 'assistant',
        content: res.text,
        at: new Date().toISOString(),
        proposedAction: wantsTask
          ? {
              type: lower.includes('remind') ? 'create_reminder' : 'create_task',
              title: text.replace(/remind me( about| to)?|add task|create task/gi, '').trim().slice(0, 100) || 'Follow-up Office Task',
              department: 'General',
              priority: 'Medium',
              dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
            }
          : undefined,
      };
      setMessages([...nextHist, botMsg]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Assistant request failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmAction = async (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.proposedAction || target.proposedAction.executed) return;
    const act = target.proposedAction;
    const task: TaskItem = {
      id: makeId('tsk'),
      ownerId: settings.ownerId,
      title: act.title,
      department: act.department || 'General',
      priority: act.priority || 'Medium',
      status: 'Todo',
      dueDate: act.dueDate || new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await upsertItem('tasks', task);
    await pushNotification('Task added by assistant', `${task.title} scheduled for ${task.dueDate}.`, 'Task');
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.proposedAction ? { ...m, proposedAction: { ...m.proposedAction, executed: true } } : m))
    );
    showToast('Confirmed and added to Tasks.', 'success');
  };

  const toggleVoice = () => {
    const win = window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onend: () => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; onend: () => void; start: () => void } };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice dictation is not supported in this browser.', 'error');
      return;
    }
    const recognition = new SR();
    recognition.lang = language === 'Urdu' ? 'ur-PK' : 'en-US';
    setListening(true);
    recognition.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript;
      if (spoken) setInput((p) => (p ? `${p} ${spoken}` : spoken));
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Assistant Identity */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="./src/assets/images/assistant_emblem_1797894474266.jpg"
            alt={settings.assistantName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight">{settings.assistantName}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Your Intelligent Office Companion — English, Urdu & Roman Urdu</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-500 flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.assistantMemoryEnabled}
              onChange={(e) => updateSettings({ assistantMemoryEnabled: e.target.checked })}
            />
            Context memory
          </label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="Auto">Auto</option>
            <option value="English">English</option>
            <option value="Urdu">Urdu</option>
            <option value="Roman Urdu">Roman Urdu</option>
          </select>
          <button onClick={() => setMessages([])} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer" title="Clear conversation">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Chat Viewport */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[460px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
          {messages.length === 0 ? (
            <div className="py-8 space-y-5 text-center">
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">How can I help manage your office today?</p>
                <p className="text-xs text-slate-500 mt-1">Connected to live counts for tasks, complaints, clerk desk, shop POS, real estate, revenue, audit, and ledger.</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    onClick={() => sendPrompt(cmd)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} gap-2`}>
                <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user' ? 'accent-bg text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                }`}>
                  {m.content}
                </div>
                {m.proposedAction && (
                  <div className="max-w-[85%] p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between gap-4 text-xs">
                    <span>Proposed action: Add task "{m.proposedAction.title}" due {m.proposedAction.dueDate}</span>
                    {m.proposedAction.executed ? (
                      <span className="text-emerald-600 font-medium inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Added</span>
                    ) : (
                      <button onClick={() => confirmAction(m.id)} className="px-3 py-1 rounded accent-bg text-white font-medium shrink-0 cursor-pointer">
                        Confirm & Add
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {busy && <div className="text-xs text-slate-500 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Preparing response...</div>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); sendPrompt(input); }} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            title="Voice input"
            className={`p-2.5 rounded-lg border transition cursor-pointer ${listening ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${settings.assistantName} in English, Urdu, or Roman Urdu...`}
            className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none"
          />
          <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
