import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Sparkles, Loader2, Check, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { makeId } from '../lib/pwa';
import type { EmployeeRecord } from '../types';

export const CorporateModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, showToast } = useWorkspace();
  const [tab, setTab] = useState<'employees' | 'payroll' | 'leave' | 'meetings'>('employees');
  const [empForm, setEmpForm] = useState({ name: '', roleTitle: '', department: 'Administration', email: '', baseSalary: 80000, allowances: 10000, deductions: 3000 });
  const [meetingNotes, setMeetingNotes] = useState('');
  const [meetingSummary, setMeetingSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  const totalPayroll = useMemo(
    () => data.employees.reduce((s, e) => s + (e.baseSalary + e.allowances - e.deductions), 0),
    [data.employees]
  );

  const addEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empForm.name.trim()) return;
    const now = new Date().toISOString();
    const record: EmployeeRecord = {
      id: makeId('emp'),
      ownerId: settings.ownerId,
      empCode: `EMP-${101 + data.employees.length}`,
      name: empForm.name.trim(),
      roleTitle: empForm.roleTitle.trim() || 'Officer',
      department: empForm.department.trim(),
      email: empForm.email.trim(),
      attendanceStatus: 'Present',
      baseSalary: Number(empForm.baseSalary) || 0,
      allowances: Number(empForm.allowances) || 0,
      deductions: Number(empForm.deductions) || 0,
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('employees', record);
    setEmpForm({ name: '', roleTitle: '', department: 'Administration', email: '', baseSalary: 80000, allowances: 10000, deductions: 3000 });
    showToast(`Added ${record.name} to directory.`, 'success');
  };

  const setAttendance = async (e: EmployeeRecord, status: EmployeeRecord['attendanceStatus']) => {
    await upsertItem('employees', { ...e, attendanceStatus: status });
  };

  const updateLeave = async (e: EmployeeRecord, status: 'Approved' | 'Rejected') => {
    if (!e.leaveRequest) return;
    await upsertItem('employees', {
      ...e,
      attendanceStatus: status === 'Approved' ? 'On Leave' : e.attendanceStatus,
      leaveRequest: { ...e.leaveRequest, status },
    });
    showToast(`Leave request ${status.toLowerCase()} for ${e.name}.`, 'success');
  };

  const summarizeMeeting = async () => {
    if (!meetingNotes.trim()) return;
    setSummarizing(true);
    try {
      const res = await generateOfficeDocument({
        docType: 'Executive Meeting Minutes & Action Items',
        title: 'Meeting Minutes Summary',
        organization: settings.organizationName,
        details: `Summarize these raw meeting notes into key decisions, open questions, and assigned action items:\n${meetingNotes}`,
      });
      setMeetingSummary(res.content);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Summarizer failed.', 'error');
    } finally {
      setSummarizing(false);
    }
  };

  const pendingLeaves = data.employees.filter((e) => e.leaveRequest?.status === 'Pending');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Corporate & HR Management</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Employee records, attendance, leave approvals, payroll preparation, and AI meeting minutes summarizer.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Employees</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{data.employees.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Present / Remote</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">
            {data.employees.filter((e) => e.attendanceStatus === 'Present' || e.attendanceStatus === 'Remote').length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Pending Leaves</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{pendingLeaves.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Monthly Net Payroll</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totalPayroll.toLocaleString()}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        {(['employees', 'payroll', 'leave', 'meetings'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition cursor-pointer ${
              tab === t ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t === 'meetings' ? 'Meeting Summarizer' : t}
          </button>
        ))}
      </div>

      {tab === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={addEmployee} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-sm">Add Employee</h2>
            <input required value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} placeholder="Full Name *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={empForm.roleTitle} onChange={(e) => setEmpForm({ ...empForm, roleTitle: e.target.value })} placeholder="Role Title" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} placeholder="Department" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input type="email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} placeholder="Work Email" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={empForm.baseSalary} onChange={(e) => setEmpForm({ ...empForm, baseSalary: Number(e.target.value) })} placeholder="Base" className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 tabular-nums" />
              <input type="number" value={empForm.allowances} onChange={(e) => setEmpForm({ ...empForm, allowances: Number(e.target.value) })} placeholder="Allow." className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 tabular-nums" />
              <input type="number" value={empForm.deductions} onChange={(e) => setEmpForm({ ...empForm, deductions: Number(e.target.value) })} placeholder="Ded." className="px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 tabular-nums" />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Employee
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.employees.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No employees added yet.</div>
            ) : (
              data.employees.map((e) => (
                <div key={e.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{e.name} <span className="font-mono text-xs text-slate-400">{e.empCode}</span></div>
                    <div className="text-xs text-slate-500">{e.roleTitle} · {e.department} · {e.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={e.attendanceStatus} onChange={(ev) => setAttendance(e, ev.target.value as EmployeeRecord['attendanceStatus'])} className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option>Present</option>
                      <option>Remote</option>
                      <option>On Leave</option>
                      <option>Absent</option>
                    </select>
                    <button onClick={() => removeItem('employees', e.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-medium">Employee</th>
                <th className="py-2.5 px-4 font-medium text-right">Base</th>
                <th className="py-2.5 px-4 font-medium text-right">Allowances</th>
                <th className="py-2.5 px-4 font-medium text-right">Deductions</th>
                <th className="py-2.5 px-4 font-medium text-right">Net Pay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {data.employees.map((e) => (
                <tr key={e.id}>
                  <td className="py-3 px-4 font-medium">{e.name}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs">{e.baseSalary.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs">{e.allowances.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-rose-600">-{e.deductions.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold">{(e.baseSalary + e.allowances - e.deductions).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leave' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {data.employees.filter((e) => e.leaveRequest).length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No active leave applications.</div>
          ) : (
            data.employees.filter((e) => e.leaveRequest).map((e) => (
              <div key={e.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">{e.name} · {e.leaveRequest?.dates}</div>
                  <div className="text-xs text-slate-500">{e.leaveRequest?.reason} · Status: {e.leaveRequest?.status}</div>
                </div>
                {e.leaveRequest?.status === 'Pending' && (
                  <div className="flex gap-2">
                    <button onClick={() => updateLeave(e, 'Approved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button onClick={() => updateLeave(e, 'Rejected')} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'meetings' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <textarea rows={6} value={meetingNotes} onChange={(e) => setMeetingNotes(e.target.value)} placeholder="Paste raw meeting notes or discussion points here..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
          <button onClick={summarizeMeeting} disabled={summarizing} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            {summarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generate Meeting Minutes
          </button>
          {meetingSummary && (
            <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-sm font-sans whitespace-pre-wrap leading-relaxed">{meetingSummary}</pre>
          )}
        </div>
      )}
    </div>
  );
};
