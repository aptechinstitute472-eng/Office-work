import React, { useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, FileDown, Trash2, Eye, ScanText, Loader2, Printer, Layers, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { idbDeleteFileBlob, idbGetFileBlob, idbSaveFileBlob } from '../lib/indexedDb';
import { runOCR } from '../lib/aiClient';
import { makeId } from '../lib/pwa';
import type { DocumentRecord } from '../types';

const TEMPLATES = [
  {
    id: 'tpl-bank-ack',
    title: 'Banking Complaint Acknowledgement Letter',
    folder: 'Banking' as const,
    body: `[ORGANIZATION NAME]\nDate: [DATE]\nRef: [COMPLAINT_NUMBER]\n\nDear [CUSTOMER_NAME],\n\nWe acknowledge receipt of your complaint regarding [CATEGORY] at [BANK_NAME]. Your case has been registered under reference [COMPLAINT_NUMBER] and is currently under review.\n\nOur team will contact you once the verification steps are complete. If additional receipts or screenshots are needed, please quote your reference number.\n\nSincerely,\n[OFFICER_NAME]\n[ORGANIZATION_NAME]`,
  },
  {
    id: 'tpl-school-notice',
    title: 'School Parent Circular / Notice',
    folder: 'Education' as const,
    body: `[INSTITUTE NAME]\nDate: [DATE]\n\nDear Parents / Guardians,\n\nPlease be informed that [EVENT_OR_EXAM_DETAILS]. Students are requested to follow the schedule shared by the class teacher.\n\nFor inquiries, please contact the administration office during working hours.\n\nRegards,\nPrincipal / Administration`,
  },
  {
    id: 'tpl-corp-minutes',
    title: 'Corporate Meeting Minutes Template',
    folder: 'Corporate' as const,
    body: `Meeting Title: [TITLE]\nDate: [DATE]\nAttendees: [NAMES]\n\n1. Agenda Overview\n- [POINT 1]\n\n2. Key Decisions\n- [DECISION 1]\n\n3. Action Items\n- [TASK] — Owner: [NAME] — Due: [DATE]`,
  },
  {
    id: 'tpl-personal-app',
    title: 'Official Application Letter',
    folder: 'Personal' as const,
    body: `To,\nThe Manager / Director,\n[ORGANIZATION]\n\nDate: [DATE]\nSubject: [SUBJECT]\n\nRespected Sir / Madam,\n\nWith due respect, I am writing to request [DETAILS]. I would be grateful for your kind consideration and approval.\n\nSincerely,\n[YOUR NAME]\n[CONTACT]`,
  },
];

export const DocumentsModule: React.FC = () => {
  const { data, upsertItem, removeItem, settings, showToast, logAudit } = useWorkspace();
  const [tab, setTab] = useState<'files' | 'pdf-tools' | 'templates'>('files');
  const [folder, setFolder] = useState<'All' | DocumentRecord['folder']>('All');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ rec: DocumentRecord; url?: string; text?: string } | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [splitRange, setSplitRange] = useState('1');
  const [activeTemplate, setActiveTemplate] = useState<string>('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.documents.filter((d) => {
      if (folder !== 'All' && d.folder !== folder) return false;
      return !q || `${d.title} ${d.fileName} ${d.folder}`.toLowerCase().includes(q);
    });
  }, [data.documents, folder, search]);

  const handleUpload = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const id = makeId('doc');
      await idbSaveFileBlob(id, file);
      let textPreview = '';
      if (file.type.startsWith('text/') || file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
        textPreview = (await file.text()).slice(0, 1500);
      }
      const now = new Date().toISOString();
      const rec: DocumentRecord = {
        id,
        ownerId: settings.ownerId,
        title: file.name.replace(/\.[^/.]+$/, ''),
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        folder: folder === 'All' ? 'Personal' : folder,
        tags: [],
        hasLocalBlob: true,
        contentPreview: textPreview,
        createdAt: now,
        updatedAt: now,
      };
      await upsertItem('documents', rec);
      await logAudit('Uploaded document', 'Documents', file.name);
    }
    showToast('Files saved to local IndexedDB & metadata synced.', 'success');
  };

  const openPreview = async (rec: DocumentRecord) => {
    const blob = await idbGetFileBlob(rec.id);
    if (!blob) {
      setPreviewDoc({ rec, text: rec.extractedText || rec.contentPreview || 'Binary file is stored only on the original device that uploaded it.' });
      return;
    }
    const url = URL.createObjectURL(blob);
    const text = rec.mimeType.startsWith('text/') || rec.fileName.endsWith('.csv') ? await blob.text() : rec.extractedText;
    setPreviewDoc({ rec, url, text });
  };

  const downloadDoc = async (rec: DocumentRecord) => {
    const blob = await idbGetFileBlob(rec.id);
    if (!blob) {
      showToast('File binary is not available on this device.', 'error');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runDocOCR = async (rec: DocumentRecord) => {
    const blob = await idbGetFileBlob(rec.id);
    if (!blob) {
      showToast('Original file blob not found locally.', 'error');
      return;
    }
    setOcrLoading(true);
    try {
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
      const base64 = btoa(bin);
      const res = await runOCR({ base64Data: base64, mimeType: rec.mimeType || 'image/png' });
      const updated = { ...rec, extractedText: res.text };
      await upsertItem('documents', updated);
      setPreviewDoc((p) => (p ? { ...p, rec: updated, text: res.text } : null));
      showToast('OCR text extracted successfully.', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'OCR extraction failed.', 'error');
    } finally {
      setOcrLoading(false);
    }
  };

  const mergePDFs = async (files: FileList | null) => {
    if (!files || files.length < 2) {
      showToast('Select at least 2 PDF files to merge.', 'error');
      return;
    }
    setPdfBusy(true);
    try {
      const merged = await PDFDocument.create();
      for (const file of Array.from(files)) {
        const bytes = await file.arrayBuffer();
        const src = await PDFDocument.load(bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const out = await merged.save();
      const blob = new Blob([new Uint8Array(out)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `merged-${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDFs merged and downloaded.', 'success');
    } catch {
      showToast('Could not merge PDFs. Ensure all files are valid unlocked PDFs.', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  const extractPages = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    setPdfBusy(true);
    try {
      const bytes = await files[0].arrayBuffer();
      const src = await PDFDocument.load(bytes);
      const total = src.getPageCount();
      const indices: number[] = [];
      for (const part of splitRange.split(',')) {
        const trimmed = part.trim();
        if (trimmed.includes('-')) {
          const [a, b] = trimmed.split('-').map((n) => parseInt(n, 10));
          for (let p = a; p <= b; p++) if (p >= 1 && p <= total) indices.push(p - 1);
        } else {
          const p = parseInt(trimmed, 10);
          if (p >= 1 && p <= total) indices.push(p - 1);
        }
      }
      if (!indices.length) throw new Error('No valid pages in range.');
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, Array.from(new Set(indices)));
      copied.forEach((p) => outDoc.addPage(p));
      const out = await outDoc.save();
      const blob = new Blob([new Uint8Array(out)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `extracted-${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Extracted ${copied.length} page(s).`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Page extraction failed.', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  const imagesToPdf = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setPdfBusy(true);
    try {
      const pdf = await PDFDocument.create();
      for (const file of Array.from(files)) {
        const bytes = await file.arrayBuffer();
        const img = file.type.includes('png') ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const page = pdf.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const out = await pdf.save();
      const blob = new Blob([new Uint8Array(out)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `images-${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Converted images to PDF and downloaded.', 'success');
    } catch {
      showToast('Use PNG or JPEG images for PDF conversion.', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Universal Document Centre</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Offline-capable file vault, PDF merger & splitter, Images-to-PDF, AI OCR extraction, and official templates.
          </p>
        </div>
        <label className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer self-start">
          <Upload className="w-3.5 h-3.5" />
          Upload Files
          <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx,.pptx" className="hidden" onChange={(e) => handleUpload(e.target.files)} />
        </label>
      </div>

      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        {([
          { id: 'files', label: 'File Vault' },
          { id: 'pdf-tools', label: 'PDF Toolkit' },
          { id: 'templates', label: 'Office Templates' },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${tab === t.id ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'files' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents..." className="flex-1 min-w-[200px] px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none" />
            <select value={folder} onChange={(e) => setFolder(e.target.value as 'All' | DocumentRecord['folder'])} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="All">All Folders</option>
              <option>Banking</option>
              <option>Education</option>
              <option>Corporate</option>
              <option>Finance</option>
              <option>Templates</option>
              <option>Personal</option>
            </select>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No files uploaded yet. Click Upload Files to store PDFs, images, text, or Office documents locally in IndexedDB.
              </div>
            ) : (
              filtered.map((d) => (
                <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{d.title}</div>
                    <div className="text-xs text-slate-500 tabular-nums">{d.fileName} · {d.folder} · {(d.sizeBytes / 1024).toFixed(1)} KB</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => openPreview(d)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    <button onClick={() => downloadDoc(d)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <FileDown className="w-3.5 h-3.5" /> Download
                    </button>
                    <button
                      onClick={async () => {
                        await idbDeleteFileBlob(d.id);
                        await removeItem('documents', d.id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'pdf-tools' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <Layers className="w-5 h-5 accent-text" />
            <h3 className="font-display font-semibold text-sm">Merge Multiple PDFs</h3>
            <p className="text-xs text-slate-500">Combine two or more PDF files directly in your browser without uploading to external servers.</p>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer">
              {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Select PDFs to Merge
              <input type="file" multiple accept="application/pdf" className="hidden" onChange={(e) => mergePDFs(e.target.files)} />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <Layers className="w-5 h-5 accent-text" />
            <h3 className="font-display font-semibold text-sm">Split / Extract PDF Pages</h3>
            <p className="text-xs text-slate-500">Enter page numbers or ranges (e.g. 1, 3-5) and select a PDF file.</p>
            <input value={splitRange} onChange={(e) => setSplitRange(e.target.value)} placeholder="1, 2-4" className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              Select PDF & Extract
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => extractPages(e.target.files)} />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <Layers className="w-5 h-5 accent-text" />
            <h3 className="font-display font-semibold text-sm">Images to PDF</h3>
            <p className="text-xs text-slate-500">Convert PNG or JPG receipts and scanned pages into a single multi-page PDF.</p>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              Select Images
              <input type="file" multiple accept="image/png,image/jpeg" className="hidden" onChange={(e) => imagesToPdf(e.target.files)} />
            </label>
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => setActiveTemplate(tpl.body)}
                className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
              >
                <div className="text-sm font-medium">{tpl.title}</div>
                <div className="text-xs text-slate-500 mt-0.5">{tpl.folder} template</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Editable Document Composer</span>
              <button onClick={() => window.print()} disabled={!activeTemplate} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            </div>
            <textarea
              rows={14}
              value={activeTemplate}
              onChange={(e) => setActiveTemplate(e.target.value)}
              placeholder="Choose a template on the left or start writing an official letter..."
              className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-sm outline-none leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* Preview & OCR Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{previewDoc.rec.fileName}</div>
              </div>
              <div className="flex items-center gap-2">
                {(previewDoc.rec.mimeType.startsWith('image/') || previewDoc.rec.mimeType === 'application/pdf') && (
                  <button
                    onClick={() => runDocOCR(previewDoc.rec)}
                    disabled={ocrLoading}
                    className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {ocrLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
                    Extract OCR Text
                  </button>
                )}
                <button
                  onClick={() => {
                    if (previewDoc.url) URL.revokeObjectURL(previewDoc.url);
                    setPreviewDoc(null);
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {previewDoc.url && previewDoc.rec.mimeType.startsWith('image/') && (
                <img src={previewDoc.url} alt={previewDoc.rec.title} className="max-h-[420px] mx-auto rounded-lg border border-slate-200 dark:border-slate-800" />
              )}
              {previewDoc.url && previewDoc.rec.mimeType === 'application/pdf' && (
                <iframe src={previewDoc.url} title={previewDoc.rec.title} className="w-full h-[460px] rounded-lg border border-slate-200 dark:border-slate-800" />
              )}
              {previewDoc.text && (
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1.5">Extracted / Text Content</div>
                  <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs whitespace-pre-wrap font-mono leading-relaxed">{previewDoc.text}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
