import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { makeId } from '../lib/pwa';
import type { FeedbackItem } from '../types';

export const AboutModule: React.FC = () => {
  const { settings, upsertItem, showToast } = useWorkspace();
  const [fbType, setFbType] = useState<FeedbackItem['type']>('Feedback');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    await upsertItem('feedback', {
      id: makeId('fb'),
      ownerId: settings.ownerId,
      type: fbType,
      subject: subject.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    });
    setSubject('');
    setMessage('');
    showToast('Feedback saved in your workspace.', 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">About & Developer</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Areeshaa'S WorKspacE — Universal AI-Powered Office Operating System
        </p>
      </div>

      {/* Developer Credits (isolated strictly inside About & Developer) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <div className="font-display text-lg font-bold">Created by Aryan Jan Baloch</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-600 dark:text-slate-300">
          <div>Author & Developer: <span className="font-medium text-slate-900 dark:text-slate-100">Aryan Jan Baloch</span></div>
          <div>Email: <a href="mailto:balocharyanjan@gmail.com" className="accent-text hover:underline">balocharyanjan@gmail.com</a></div>
          <div>Facebook: <span className="font-medium">Aryan Jan Baloch</span></div>
          <div>TikTok: <span className="font-mono text-xs">@pgl.03</span></div>
        </div>
        <p className="pt-2 text-sm italic text-slate-500 dark:text-slate-400">
          "For More Inventions & Collaboration, Contact the Developer."
        </p>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
          Platform: aryan.ai · Personal Intelligence: aryan Assistant · Release: 1.0 Production Foundation
        </div>
      </section>

      {/* Cross-Platform Build & Deployment Documentation */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="font-display font-semibold text-base">Cross-Platform Packaging & Deployment Guide</h2>
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">1. Web & PWA Build</div>
            <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono overflow-x-auto">npm install{'\n'}npm run build{'\n'}npm run start</pre>
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">2. Android APK / Play Bundle (Capacitor)</div>
            <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono overflow-x-auto">npm install @capacitor/core @capacitor/cli @capacitor/android{'\n'}npx cap init "AreeshaaOS" "com.areeshaa.workspace" --web-dir=dist{'\n'}npx cap add android && npx cap sync && npx cap open android</pre>
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">3. Windows 10/11 Desktop Installer (Tauri)</div>
            <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono overflow-x-auto">npm install -D @tauri-apps/cli{'\n'}npx tauri init{'\n'}npm run build && npx tauri build</pre>
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">4. Free Public Publish via GitHub Pages (1-Click Actions)</div>
            <p>Push this repository to GitHub, open <strong>Settings → Pages → Source: GitHub Actions</strong>. The included <code className="font-mono">.github/workflows/deploy-github-pages.yml</code> workflow publishes your live app automatically. See <code className="font-mono">GITHUB_PUBLISH_EASY.md</code> for full instructions including live server-side AI + ChatGPT key setup.</p>
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">5. Security &amp; Data Isolation</div>
            <p>All AI calls route through server-side Express endpoints using server environment secrets. Firestore security rules enforce strict per-owner isolation across every collection, with offline IndexedDB sync queue and rolling recovery snapshots so work is never lost.</p>
          </div>
        </div>
      </section>

      {/* Feedback / Bug Report */}
      <form onSubmit={submitFeedback} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <h2 className="font-display font-semibold text-sm">Feedback, Bug Reports & Feature Requests</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={fbType} onChange={(e) => setFbType(e.target.value as FeedbackItem['type'])} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option>Feedback</option>
            <option>Bug Report</option>
            <option>Feature Request</option>
            <option>Collaboration</option>
          </select>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject *" className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
        </div>
        <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your message..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
        <button type="submit" className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
          <Send className="w-3.5 h-3.5" /> Submit Feedback
        </button>
      </form>
    </div>
  );
};
