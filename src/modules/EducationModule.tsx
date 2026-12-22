import React, { useMemo, useState } from 'react';
import { Plus, FileDown, Printer, Trash2, Sparkles, Loader2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateOfficeDocument } from '../lib/aiClient';
import { exportToCsv, makeId } from '../lib/pwa';
import type { StudentRecord, TeacherRecord } from '../types';

export const EducationModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, showToast, logAudit } = useWorkspace();
  const [tab, setTab] = useState<'students' | 'teachers' | 'attendance' | 'fees' | 'certificates'>('students');
  const [search, setSearch] = useState('');
  const [stuForm, setStuForm] = useState({ rollNo: '', name: '', className: 'Grade 10 - Science', guardianName: '', guardianContact: '', feeAmount: 8000, averageGrade: 'A' });
  const [tchForm, setTchForm] = useState({ name: '', subject: '', department: 'Science', contact: '', schedule: 'Mon–Fri · 08:30–14:00' });
  const [certStudentId, setCertStudentId] = useState('');
  const [certType, setCertType] = useState('Completion Certificate');
  const [aiReport, setAiReport] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.students.filter((s) => !q || `${s.rollNo} ${s.name} ${s.className} ${s.guardianName}`.toLowerCase().includes(q));
  }, [data.students, search]);

  const addStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuForm.name.trim()) return;
    const now = new Date().toISOString();
    const record: StudentRecord = {
      id: makeId('stu'),
      ownerId: settings.ownerId,
      rollNo: stuForm.rollNo.trim() || `STU-${new Date().getFullYear()}-${String(data.students.length + 1).padStart(2, '0')}`,
      name: stuForm.name.trim(),
      className: stuForm.className.trim(),
      guardianName: stuForm.guardianName.trim(),
      guardianContact: stuForm.guardianContact.trim(),
      feeStatus: 'Pending',
      feeAmount: Number(stuForm.feeAmount) || 0,
      feePaid: 0,
      attendanceToday: 'Unmarked',
      attendanceRate: 100,
      averageGrade: stuForm.averageGrade,
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('students', record);
    await logAudit('Registered student', 'Education', `${record.rollNo} ${record.name}`);
    setStuForm({ rollNo: '', name: '', className: stuForm.className, guardianName: '', guardianContact: '', feeAmount: 8000, averageGrade: 'A' });
    showToast(`Registered ${record.name}.`, 'success');
  };

  const addTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tchForm.name.trim()) return;
    const now = new Date().toISOString();
    const record: TeacherRecord = {
      id: makeId('tch'),
      ownerId: settings.ownerId,
      name: tchForm.name.trim(),
      subject: tchForm.subject.trim() || 'General',
      department: tchForm.department.trim(),
      contact: tchForm.contact.trim(),
      schedule: tchForm.schedule.trim(),
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('teachers', record);
    setTchForm({ name: '', subject: '', department: 'Science', contact: '', schedule: 'Mon–Fri · 08:30–14:00' });
    showToast(`Added faculty member ${record.name}.`, 'success');
  };

  const markAttendance = async (s: StudentRecord, status: StudentRecord['attendanceToday']) => {
    const rate = status === 'Present' ? Math.min(100, s.attendanceRate + (s.attendanceRate < 100 ? 1 : 0)) : status === 'Absent' ? Math.max(0, s.attendanceRate - 2) : s.attendanceRate;
    await upsertItem('students', { ...s, attendanceToday: status, attendanceRate: rate });
  };

  const recordFeePayment = async (s: StudentRecord, amount: number) => {
    const paid = Math.min(s.feeAmount, Math.max(0, amount));
    const status: StudentRecord['feeStatus'] = paid >= s.feeAmount ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';
    await upsertItem('students', { ...s, feePaid: paid, feeStatus: status });
    showToast(`Updated fee status for ${s.name}.`, 'success');
  };

  const generateAIReport = async () => {
    const stu = data.students.find((s) => s.id === certStudentId) || data.students[0];
    if (!stu) {
      showToast('Add a student first to generate a report.', 'error');
      return;
    }
    setLoadingAI(true);
    try {
      const res = await generateOfficeDocument({
        docType: certType,
        title: `${certType} — ${stu.name}`,
        organization: settings.organizationName,
        details: `Student: ${stu.name}\nRoll No: ${stu.rollNo}\nClass: ${stu.className}\nGuardian: ${stu.guardianName}\nAttendance Rate: ${stu.attendanceRate}%\nAverage Grade: ${stu.averageGrade}\nFee Status: ${stu.feeStatus} (${stu.feePaid}/${stu.feeAmount})`,
      });
      setAiReport(res.content);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Generation failed.', 'error');
    } finally {
      setLoadingAI(false);
    }
  };

  const totalFeesDue = data.students.reduce((sum, s) => sum + Math.max(0, s.feeAmount - s.feePaid), 0);
  const totalCollected = data.students.reduce((sum, s) => sum + s.feePaid, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Education Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Students, teachers, attendance tracking, fee collection, report cards, and printable certificates.
          </p>
        </div>
        <button
          onClick={() => exportToCsv('students.csv', data.students as unknown as Record<string, unknown>[])}
          disabled={!data.students.length}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer self-start"
        >
          <FileDown className="w-3.5 h-3.5" /> Export Students CSV
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Enrolled Students</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{data.students.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Faculty & Staff</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{data.teachers.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Fees Collected</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totalCollected.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Fees Outstanding</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{totalFeesDue.toLocaleString()}</div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        {(['students', 'teachers', 'attendance', 'fees', 'certificates'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition cursor-pointer ${
              tab === t ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={addStudent} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-sm">Register Student</h2>
            <input value={stuForm.name} onChange={(e) => setStuForm({ ...stuForm, name: e.target.value })} placeholder="Full Name *" required className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <div className="grid grid-cols-2 gap-2.5">
              <input value={stuForm.rollNo} onChange={(e) => setStuForm({ ...stuForm, rollNo: e.target.value })} placeholder="Roll # (auto)" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
              <input value={stuForm.averageGrade} onChange={(e) => setStuForm({ ...stuForm, averageGrade: e.target.value })} placeholder="Grade (e.g. A)" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            </div>
            <input value={stuForm.className} onChange={(e) => setStuForm({ ...stuForm, className: e.target.value })} placeholder="Class / Program" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={stuForm.guardianName} onChange={(e) => setStuForm({ ...stuForm, guardianName: e.target.value })} placeholder="Parent / Guardian Name" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={stuForm.guardianContact} onChange={(e) => setStuForm({ ...stuForm, guardianContact: e.target.value })} placeholder="Guardian Contact" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input type="number" value={stuForm.feeAmount} onChange={(e) => setStuForm({ ...stuForm, feeAmount: Number(e.target.value) })} placeholder="Tuition Fee" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none tabular-nums" />
            <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Student
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-3 border-b border-slate-200 dark:border-slate-800">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students..." className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            </div>
            {filteredStudents.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No student records yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Roll #</th>
                      <th className="py-2.5 px-4 font-medium">Student</th>
                      <th className="py-2.5 px-4 font-medium">Grade</th>
                      <th className="py-2.5 px-4 font-medium">Fee</th>
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums">{s.rollNo}</td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium">{s.name}</div>
                          <div className="text-xs text-slate-500">{s.className} · {s.guardianName}</div>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium">{s.averageGrade}</td>
                        <td className="py-2.5 px-4 text-xs tabular-nums">{s.feeStatus}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button onClick={() => removeItem('students', s.id)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'teachers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={addTeacher} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-sm">Add Teacher / Staff</h2>
            <input value={tchForm.name} onChange={(e) => setTchForm({ ...tchForm, name: e.target.value })} placeholder="Full Name *" required className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={tchForm.subject} onChange={(e) => setTchForm({ ...tchForm, subject: e.target.value })} placeholder="Subject / Role" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={tchForm.department} onChange={(e) => setTchForm({ ...tchForm, department: e.target.value })} placeholder="Department" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={tchForm.contact} onChange={(e) => setTchForm({ ...tchForm, contact: e.target.value })} placeholder="Phone / Email" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <input value={tchForm.schedule} onChange={(e) => setTchForm({ ...tchForm, schedule: e.target.value })} placeholder="Timetable / Schedule" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">Add Faculty</button>
          </form>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {data.teachers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No teachers registered yet.</div>
            ) : (
              data.teachers.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-sm">{t.name}</div>
                    <div className="text-xs text-slate-500">{t.subject} · {t.department} · {t.schedule}</div>
                  </div>
                  <button onClick={() => removeItem('teachers', t.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {data.students.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Register students first to take daily attendance.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.students.map((s) => (
                <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{s.name} <span className="font-mono text-xs text-slate-400">({s.rollNo})</span></div>
                    <div className="text-xs text-slate-500 tabular-nums">{s.className} · Attendance rate {s.attendanceRate}%</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['Present', 'Late', 'Absent'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => markAttendance(s, st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          s.attendanceToday === st
                            ? st === 'Present'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : st === 'Late'
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-rose-600 text-white border-rose-600'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'fees' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          {data.students.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No fee accounts yet. Register students to track fees.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Student</th>
                  <th className="py-2.5 px-4 font-medium text-right">Fee Total</th>
                  <th className="py-2.5 px-4 font-medium text-right">Paid</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-medium">{s.name}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{s.feeAmount.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{s.feePaid.toLocaleString()}</td>
                    <td className="py-3 px-4 text-xs">{s.feeStatus}</td>
                    <td className="py-3 px-4 text-right">
                      {s.feeStatus !== 'Paid' && (
                        <button onClick={() => recordFeePayment(s, s.feeAmount)} className="px-2.5 py-1 rounded-md text-xs accent-soft-bg accent-text font-medium cursor-pointer">
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'certificates' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={certStudentId} onChange={(e) => setCertStudentId(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select student...</option>
              {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.rollNo})</option>)}
            </select>
            <select value={certType} onChange={(e) => setCertType(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option>Completion Certificate</option>
              <option>Student Report Card Summary</option>
              <option>Parent Communication Letter</option>
              <option>Character Certificate</option>
              <option>AI Educational Progress Report</option>
            </select>
            <button onClick={generateAIReport} disabled={loadingAI} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
              {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Draft with AI
            </button>
            {aiReport && (
              <button onClick={() => window.print()} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            )}
          </div>
          {aiReport ? (
            <pre className="p-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-sm font-sans whitespace-pre-wrap leading-relaxed">{aiReport}</pre>
          ) : (
            <p className="text-sm text-slate-500">Select a student and document type to prepare printable certificates, parent notices, or AI academic summaries.</p>
          )}
        </div>
      )}
    </div>
  );
};
