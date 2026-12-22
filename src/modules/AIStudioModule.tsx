import React, { useMemo, useRef, useState } from 'react';
import {
  Send,
  Loader2,
  Download,
  Copy,
  Plus,
  Trash2,
  Volume2,
  Upload,
  Printer,
  Play,
  Bot,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  type AppBlueprintResult,
  generateOfficeDocument,
  runCodeStudio,
  sendAIChat,
  synthesizeSpeech,
  transcribeAudio,
} from '../lib/aiClient';
import { downloadTextFile, makeId } from '../lib/pwa';
import type { AIAgent, ChatMessage } from '../types';

type StudioTab =
  | 'chat'
  | 'design'
  | 'video'
  | 'audio'
  | 'code'
  | 'app-builder'
  | 'office'
  | 'database'
  | 'agents'
  | 'prompt-lab';

const PROMPT_TEMPLATES = [
  { title: 'Executive Email Reply', body: 'Write a concise, polite executive email replying to [TOPIC], confirming next steps and asking for confirmation on [DATE].' },
  { title: 'Banking Escalation Summary', body: 'Summarize the following banking complaint chronologically without inventing bank policies. List missing evidence and next steps.' },
  { title: 'School Fee Reminder (Polite)', body: 'Draft a respectful fee reminder message for parents in both English and Roman Urdu with clear due date placeholders.' },
  { title: 'Monthly Report Outline', body: 'Create a structured monthly operations report outline with executive summary, key metrics, highlights, risks, and next month plan.' },
];

export const AIStudioModule: React.FC = () => {
  const { settings, data, allAgents, upsertItem, removeItem, showToast } = useWorkspace();
  const [tab, setTab] = useState<StudioTab>('chat');

  // Chat state
  const [chatLang, setChatLang] = useState('Auto');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);

  // Design SVG Studio
  const [designTitle, setDesignTitle] = useState(settings.workspaceName);
  const [designSub, setDesignSub] = useState('One Workspace. Every Office. Infinite Possibilities.');
  const [designFormat, setDesignFormat] = useState<'poster' | 'card' | 'logo'>('card');
  const [designBg, setDesignBg] = useState('#0F172A');
  const [designAccent, setDesignAccent] = useState('#3B82F6');
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Video & Storyboard
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoOutput, setVideoOutput] = useState('');
  const [videoBusy, setVideoBusy] = useState(false);

  // Audio Studio
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>('Kore');
  const [ttsAudioUrl, setTtsAudioUrl] = useState('');
  const [ttsBusy, setTtsBusy] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [transcribeBusy, setTranscribeBusy] = useState(false);

  // Code Studio
  const [codeLang, setCodeLang] = useState('TypeScript');
  const [codeMode, setCodeMode] = useState<'generate' | 'explain' | 'debug' | 'refactor' | 'review'>('generate');
  const [codePrompt, setCodePrompt] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeOutput, setCodeOutput] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);

  // App Builder
  const [appPrompt, setAppPrompt] = useState('');
  const [appBlueprint, setAppBlueprint] = useState<AppBlueprintResult | null>(null);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [appBusy, setAppBusy] = useState(false);

  // Office Studio
  const [officeType, setOfficeType] = useState('Official Letter');
  const [officeTitle, setOfficeTitle] = useState('');
  const [officeDetails, setOfficeDetails] = useState('');
  const [officeLang, setOfficeLang] = useState('English');
  const [officeOutput, setOfficeOutput] = useState('');
  const [officeBusy, setOfficeBusy] = useState(false);

  // Database Studio
  const [dbPrompt, setDbPrompt] = useState('');
  const [dbOutput, setDbOutput] = useState('');
  const [dbBusy, setDbBusy] = useState(false);

  // Agents Builder
  const [agentForm, setAgentForm] = useState({ name: '', role: '', description: '', instructions: '', permissionLevel: 'Draft & Suggest' as AIAgent['permissionLevel'] });

  // Prompt Lab
  const [promptTest, setPromptTest] = useState('');
  const [promptRes, setPromptRes] = useState('');
  const [promptBusy, setPromptBusy] = useState(false);

  const selectedAgent = useMemo(() => allAgents.find((a) => a.id === selectedAgentId), [allAgents, selectedAgentId]);

  const sendChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim() || chatBusy) return;
    const userMsg: ChatMessage = { id: makeId('msg'), role: 'user', content: chatInput.trim(), at: new Date().toISOString() };
    const nextHist = [...chatMessages, userMsg];
    setChatMessages(nextHist);
    setChatInput('');
    setChatBusy(true);
    try {
      const res = await sendAIChat({
        messages: nextHist.map((m) => ({ role: m.role, content: m.content })),
        prompt: userMsg.content,
        language: chatLang,
        systemInstruction: selectedAgent
          ? `${selectedAgent.instructions} (Agent: ${selectedAgent.name})`
          : `You are ${settings.studioName}, a creative and analytical AI workspace engine inside ${settings.workspaceName}. Support English, Urdu, and Roman Urdu fluently.`,
      });
      const botMsg: ChatMessage = { id: makeId('msg'), role: 'assistant', content: res.text, at: new Date().toISOString() };
      const finalHist = [...nextHist, botMsg];
      setChatMessages(finalHist);
      await upsertItem('aiConversations', {
        id: makeId('conv'),
        ownerId: settings.ownerId,
        title: userMsg.content.slice(0, 48),
        source: selectedAgent ? 'agent' : 'studio',
        agentId: selectedAgent?.id,
        language: chatLang,
        messages: finalHist,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI request failed.', 'error');
    } finally {
      setChatBusy(false);
    }
  };

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    downloadTextFile(`${designFormat}-design.svg`, xml, 'image/svg+xml;charset=utf-8');
  };

  const downloadPng = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${designFormat}-design.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleTTS = async () => {
    if (!ttsText.trim()) return;
    setTtsBusy(true);
    try {
      const res = await synthesizeSpeech({ text: ttsText.trim(), voice: ttsVoice });
      setTtsAudioUrl(`data:${res.mimeType};base64,${res.audioBase64}`);
      showToast('Speech generated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Speech synthesis failed.', 'error');
    } finally {
      setTtsBusy(false);
    }
  };

  const handleTranscribeFile = async (file: File | undefined) => {
    if (!file) return;
    setTranscribeBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
      const res = await transcribeAudio({ audioBase64: btoa(bin), mimeType: file.type || 'audio/mp3' });
      setTranscript(res.transcript);
      showToast('Transcription completed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Transcription failed.', 'error');
    } finally {
      setTranscribeBusy(false);
    }
  };

  const handleCodeRun = async () => {
    setCodeBusy(true);
    try {
      const res = await runCodeStudio({ mode: codeMode, language: codeLang, prompt: codePrompt, code: codeInput });
      setCodeOutput(res.output || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Code Studio request failed.', 'error');
    } finally {
      setCodeBusy(false);
    }
  };

  const handleAppBuild = async () => {
    if (!appPrompt.trim()) return;
    setAppBusy(true);
    try {
      const res = await runCodeStudio({ mode: 'app-builder', language: 'TypeScript', prompt: appPrompt.trim() });
      if (res.blueprint) {
        setAppBlueprint(res.blueprint);
        setActiveFileIdx(0);
        showToast('Application blueprint generated.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'App builder failed.', 'error');
    } finally {
      setAppBusy(false);
    }
  };

  const createAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentForm.name.trim() || !agentForm.instructions.trim()) return;
    const now = new Date().toISOString();
    const agent: AIAgent = {
      id: makeId('agt'),
      ownerId: settings.ownerId,
      name: agentForm.name.trim(),
      role: agentForm.role.trim() || 'Custom Specialist',
      description: agentForm.description.trim() || agentForm.role.trim(),
      instructions: agentForm.instructions.trim(),
      allowedTools: ['Chat', 'Draft'],
      permissionLevel: agentForm.permissionLevel,
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('aiAgents', agent);
    setAgentForm({ name: '', role: '', description: '', instructions: '', permissionLevel: 'Draft & Suggest' });
    showToast(`Agent "${agent.name}" saved.`, 'success');
  };

  const tabs: { id: StudioTab; label: string }[] = [
    { id: 'chat', label: 'Chat & Research' },
    { id: 'design', label: 'Design & Image' },
    { id: 'video', label: 'Video & Scripts' },
    { id: 'audio', label: 'Audio & Voice' },
    { id: 'code', label: 'Code Studio' },
    { id: 'app-builder', label: 'App Builder' },
    { id: 'office', label: 'Office Gen' },
    { id: 'database', label: 'Database Studio' },
    { id: 'agents', label: 'AI Agents' },
    { id: 'prompt-lab', label: 'Prompt Lab' },
  ];

  const dims = designFormat === 'logo' ? { w: 320, h: 320 } : designFormat === 'card' ? { w: 520, h: 290 } : { w: 360, h: 460 };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <img
            src="./src/assets/images/aryan_ai_emblem_1797894473571.jpg"
            alt={settings.studioName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight">{settings.studioName} Studio</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Universal AI creation suite — chat, design, audio, code, app architecture, office docs, SQL, and custom agents.
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Tab Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
              tab === t.id
                ? 'accent-bg text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* CHAT & RESEARCH */}
      {tab === 'chat' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[500px]">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Default {settings.studioName}</option>
                {allAgents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <select value={chatLang} onChange={(e) => setChatLang(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="Auto">Auto (EN / Urdu / Roman Urdu)</option>
                <option value="English">English</option>
                <option value="Urdu">Urdu (اردو)</option>
                <option value="Roman Urdu">Roman Urdu</option>
              </select>
            </div>
            <button onClick={() => setChatMessages([])} className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer">
              Clear Thread
            </button>
          </div>
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
            {chatMessages.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Start a conversation with {selectedAgent?.name || settings.studioName}</p>
                <p className="text-xs text-slate-500">Ask in English, Urdu, or Roman Urdu — research, summarize, translate, or draft office content.</p>
              </div>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user' ? 'accent-bg text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {chatBusy && <div className="text-xs text-slate-500 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking...</div>}
          </div>
          <form onSubmit={sendChat} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask anything in English, Urdu, or Roman Urdu..." className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 outline-none" />
            <button type="submit" disabled={chatBusy} className="px-4 py-2.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      {/* DESIGN & IMAGE STUDIO */}
      {tab === 'design' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
            <h2 className="font-display font-semibold text-sm">Brand & Vector Designer</h2>
            <p className="text-xs text-slate-500">Create crisp logos, business cards, and posters offline with instant SVG/PNG export. Note: generative raster AI image models require a paid-tier Gemini API key.</p>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Format</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['card', 'logo', 'poster'] as const).map((f) => (
                  <button key={f} onClick={() => setDesignFormat(f)} className={`py-1.5 rounded text-xs capitalize cursor-pointer ${designFormat === f ? 'bg-white dark:bg-slate-900 shadow-xs font-medium' : 'text-slate-500'}`}>{f}</button>
                ))}
              </div>
            </div>
            <input value={designTitle} onChange={(e) => setDesignTitle(e.target.value)} placeholder="Title / Brand Name" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={designSub} onChange={(e) => setDesignSub(e.target.value)} placeholder="Tagline / Subtitle" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-between p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Background <input type="color" value={designBg} onChange={(e) => setDesignBg(e.target.value)} className="w-6 h-6 cursor-pointer" />
              </label>
              <label className="flex items-center justify-between p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Accent <input type="color" value={designAccent} onChange={(e) => setDesignAccent(e.target.value)} className="w-6 h-6 cursor-pointer" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button onClick={downloadSvg} className="py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> SVG</button>
              <button onClick={downloadPng} className="py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> PNG</button>
            </div>
          </div>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-8 flex items-center justify-center min-h-[380px]">
            <svg ref={svgRef} width={dims.w} height={dims.h} viewBox={`0 0 ${dims.w} ${dims.h}`} xmlns="http://www.w3.org/2000/svg" className="rounded-xl shadow-xl max-w-full h-auto">
              <rect width={dims.w} height={dims.h} fill={designBg} />
              <circle cx={dims.w * 0.85} cy={dims.h * 0.18} r={dims.w * 0.25} fill={designAccent} opacity="0.22" />
              <rect x="32" y={designFormat === 'poster' ? 60 : 36} width="44" height="6" rx="3" fill={designAccent} />
              <text x="32" y={designFormat === 'logo' ? dims.h / 2 + 8 : dims.h * 0.48} fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif" fontSize={designFormat === 'logo' ? 30 : 28} fontWeight="700">
                {designTitle.slice(0, 24)}
              </text>
              {designFormat !== 'logo' && (
                <text x="32" y={dims.h * 0.6} fill="#CBD5E1" fontFamily="DM Sans, sans-serif" fontSize="14">
                  {designSub.slice(0, 52)}
                </text>
              )}
              <text x="32" y={dims.h - 28} fill="#94A3B8" fontFamily="DM Sans, sans-serif" fontSize="11">
                {settings.organizationName}
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* VIDEO & STORYBOARD */}
      {tab === 'video' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg p-3">
            Direct video file rendering requires an external paid-tier video generation provider (e.g. Gemini Omni Flash). Here you can generate full scripts, shot-by-shot storyboards, voiceover cues, and captions ready for production.
          </div>
          <textarea rows={4} value={videoPrompt} onChange={(e) => setVideoPrompt(e.target.value)} placeholder="Describe your video concept, platform (YouTube / Reels / TikTok), duration, and audience..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
          <button
            onClick={async () => {
              if (!videoPrompt.trim()) return;
              setVideoBusy(true);
              try {
                const res = await generateOfficeDocument({
                  docType: 'Video Script, Storyboard & Captions',
                  title: 'Production Storyboard',
                  organization: settings.workspaceName,
                  details: videoPrompt,
                });
                setVideoOutput(res.content);
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Storyboard failed.', 'error');
              } finally {
                setVideoBusy(false);
              }
            }}
            disabled={videoBusy}
            className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {videoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Generate Script & Storyboard
          </button>
          {videoOutput && <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-sm whitespace-pre-wrap font-sans">{videoOutput}</pre>}
        </div>
      )}

      {/* AUDIO & VOICE STUDIO */}
      {tab === 'audio' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display font-semibold text-sm flex items-center gap-2"><Volume2 className="w-4 h-4 accent-text" /> Text-to-Speech (WAV Audio)</h2>
            <textarea rows={5} value={ttsText} onChange={(e) => setTtsText(e.target.value)} placeholder="Enter announcement, script, or note to synthesize into natural speech..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none" />
            <div className="flex flex-wrap gap-2 items-center">
              <select value={ttsVoice} onChange={(e) => setTtsVoice(e.target.value as typeof ttsVoice)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="Kore">Kore (Clear)</option>
                <option value="Puck">Puck (Bright)</option>
                <option value="Charon">Charon (Calm)</option>
                <option value="Fenrir">Fenrir (Deep)</option>
                <option value="Zephyr">Zephyr (Warm)</option>
              </select>
              <button onClick={handleTTS} disabled={ttsBusy} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                {ttsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                Generate Voiceover
              </button>
            </div>
            {ttsAudioUrl && (
              <div className="space-y-2 pt-2">
                <audio controls src={ttsAudioUrl} className="w-full" />
                <a href={ttsAudioUrl} download="aryan-studio-voiceover.wav" className="text-xs accent-text hover:underline inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> Download WAV
                </a>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display font-semibold text-sm">Speech-to-Text Transcription</h2>
            <p className="text-xs text-slate-500">Upload an MP3, WAV, WebM, or OGG voice note to transcribe into text (English, Urdu, or Roman Urdu).</p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              {transcribeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {transcribeBusy ? 'Transcribing...' : 'Upload Audio File'}
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleTranscribeFile(e.target.files?.[0])} />
            </label>
            {transcript && (
              <textarea rows={6} readOnly value={transcript} className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            )}
          </div>
        </div>
      )}

      {/* CODE STUDIO */}
      {tab === 'code' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <select value={codeLang} onChange={(e) => setCodeLang(e.target.value)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {['TypeScript', 'JavaScript', 'React', 'Python', 'Node.js', 'HTML', 'CSS', 'SQL', 'JSON', 'PHP'].map((l) => <option key={l}>{l}</option>)}
            </select>
            <select value={codeMode} onChange={(e) => setCodeMode(e.target.value as typeof codeMode)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="generate">Generate</option>
              <option value="explain">Explain</option>
              <option value="debug">Debug</option>
              <option value="refactor">Refactor</option>
              <option value="review">Code Review</option>
            </select>
            <button onClick={handleCodeRun} disabled={codeBusy} className="px-4 py-1.5 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
              {codeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Run {codeMode}
            </button>
          </div>
          <input value={codePrompt} onChange={(e) => setCodePrompt(e.target.value)} placeholder="Describe what to build, debug, or refactor..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea rows={5} value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="Optional existing code snippet..." className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          {codeOutput && (
            <div className="space-y-2">
              <div className="flex justify-end gap-2">
                <button onClick={() => { navigator.clipboard.writeText(codeOutput); showToast('Copied output.', 'success'); }} className="text-xs flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"><Copy className="w-3.5 h-3.5" /> Copy</button>
                <button onClick={() => downloadTextFile(`code-output.txt`, codeOutput)} className="text-xs flex items-center gap-1 accent-text cursor-pointer"><Download className="w-3.5 h-3.5" /> Export</button>
              </div>
              <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap">{codeOutput}</pre>
            </div>
          )}
        </div>
      )}

      {/* APP & WEBSITE BUILDER */}
      {tab === 'app-builder' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <p className="text-xs text-slate-500">Describe an application in natural language. {settings.studioName} generates a starter architecture, database schema, integrations list, and downloadable starter code files (not compiled or deployed automatically).</p>
          <textarea rows={3} value={appPrompt} onChange={(e) => setAppPrompt(e.target.value)} placeholder="Example: Create a school management web application with student attendance, fee tracking, and report cards." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button onClick={handleAppBuild} disabled={appBusy} className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            {appBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Generate App Blueprint & Starter Files
          </button>
          {appBlueprint && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base">{appBlueprint.appName}</h3>
                  <p className="text-xs text-slate-500">{appBlueprint.summary}</p>
                </div>
                <button
                  onClick={() => downloadTextFile(`${appBlueprint.appName.toLowerCase().replace(/\s+/g, '-')}-blueprint.json`, JSON.stringify(appBlueprint, null, 2), 'application/json')}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Project JSON
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 space-y-1">
                  {appBlueprint.files.map((f, i) => (
                    <button key={f.path} onClick={() => setActiveFileIdx(i)} className={`w-full text-left px-3 py-2 rounded-lg font-mono text-xs truncate cursor-pointer ${activeFileIdx === i ? 'accent-soft-bg accent-text' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                      {f.path}
                    </button>
                  ))}
                </div>
                <div className="lg:col-span-8">
                  <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 whitespace-pre-wrap">
                    {appBlueprint.files[activeFileIdx]?.content}
                  </pre>
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <div className="font-semibold mb-1">Database Schema</div>
                <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap">{appBlueprint.databaseSchema}</pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* OFFICE GENERATION STUDIO */}
      {tab === 'office' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={officeType} onChange={(e) => setOfficeType(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {['Official Letter', 'Business Proposal', 'CV / Resume', 'Application Letter', 'Management Report', 'Invoice Copy', 'Certificate', 'Presentation Slide Outline', 'Meeting Report'].map((d) => <option key={d}>{d}</option>)}
            </select>
            <input value={officeTitle} onChange={(e) => setOfficeTitle(e.target.value)} placeholder="Document Title" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <select value={officeLang} onChange={(e) => setOfficeLang(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option>English</option><option>Urdu</option><option>Roman Urdu</option>
            </select>
          </div>
          <textarea rows={4} value={officeDetails} onChange={(e) => setOfficeDetails(e.target.value)} placeholder="Provide key details, recipient, facts, and tone..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setOfficeBusy(true);
                try {
                  const res = await generateOfficeDocument({ docType: officeType, title: officeTitle, details: officeDetails, organization: settings.organizationName, language: officeLang });
                  setOfficeOutput(res.content);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Generation failed.', 'error');
                } finally {
                  setOfficeBusy(false);
                }
              }}
              disabled={officeBusy}
              className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {officeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Generate Document
            </button>
            {officeOutput && (
              <>
                <button onClick={() => window.print()} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs flex items-center gap-1 cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print / PDF</button>
                <button onClick={() => downloadTextFile(`${officeType.toLowerCase().replace(/\s+/g, '-')}.txt`, officeOutput)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs flex items-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> Download</button>
              </>
            )}
          </div>
          {officeOutput && <pre className="p-5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-sm whitespace-pre-wrap font-sans leading-relaxed">{officeOutput}</pre>}
        </div>
      )}

      {/* DATABASE STUDIO */}
      {tab === 'database' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <textarea rows={3} value={dbPrompt} onChange={(e) => setDbPrompt(e.target.value)} placeholder="Describe your database tables, relationships, or SQL query..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button
            onClick={async () => {
              if (!dbPrompt.trim()) return;
              setDbBusy(true);
              try {
                const res = await runCodeStudio({ mode: 'sql', language: 'SQL', prompt: dbPrompt });
                setDbOutput(res.output || '');
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'SQL generation failed.', 'error');
              } finally {
                setDbBusy(false);
              }
            }}
            disabled={dbBusy}
            className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer"
          >
            {dbBusy ? 'Generating...' : 'Generate SQL Schema & Queries'}
          </button>
          {dbOutput && <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap">{dbOutput}</pre>}
        </div>
      )}

      {/* AI AGENTS BUILDER */}
      {tab === 'agents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={createAgent} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-sm">Create Custom Agent</h2>
            <input required value={agentForm.name} onChange={(e) => setAgentForm({ ...agentForm, name: e.target.value })} placeholder="Agent Name *" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={agentForm.role} onChange={(e) => setAgentForm({ ...agentForm, role: e.target.value })} placeholder="Specialization / Role" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <select value={agentForm.permissionLevel} onChange={(e) => setAgentForm({ ...agentForm, permissionLevel: e.target.value as AIAgent['permissionLevel'] })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option>Read Only</option>
              <option>Draft & Suggest</option>
              <option>Workspace Actions (Confirm)</option>
            </select>
            <textarea required rows={4} value={agentForm.instructions} onChange={(e) => setAgentForm({ ...agentForm, instructions: e.target.value })} placeholder="System instructions & constraints *" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <button type="submit" className="w-full py-2 rounded-lg accent-bg text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Save Agent</button>
          </form>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {allAgents.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display font-semibold text-sm flex items-center gap-1.5"><Bot className="w-4 h-4 accent-text" />{a.name}</div>
                    {!a.isSystem && (
                      <button onClick={() => removeItem('aiAgents', a.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{a.role} · {a.permissionLevel}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">{a.description}</p>
                </div>
                <button
                  onClick={() => {
                    setSelectedAgentId(a.id);
                    setTab('chat');
                  }}
                  className="text-xs accent-text font-medium hover:underline self-start cursor-pointer"
                >
                  Open in Chat
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROMPT LAB */}
      {tab === 'prompt-lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2">
            {PROMPT_TEMPLATES.map((p) => (
              <button key={p.title} onClick={() => setPromptTest(p.body)} className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer">
                <div className="text-sm font-medium">{p.title}</div>
                <div className="text-xs text-slate-500 mt-1 line-clamp-2">{p.body}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <textarea rows={5} value={promptTest} onChange={(e) => setPromptTest(e.target.value)} placeholder="Write or refine a prompt to test..." className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  setPromptBusy(true);
                  try {
                    const res = await sendAIChat({ prompt: promptTest });
                    setPromptRes(res.text);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Prompt test failed.', 'error');
                  } finally {
                    setPromptBusy(false);
                  }
                }}
                disabled={promptBusy}
                className="px-4 py-2 rounded-lg accent-bg text-white text-xs font-medium cursor-pointer"
              >
                {promptBusy ? 'Running...' : 'Test Prompt'}
              </button>
              <button
                onClick={async () => {
                  setPromptBusy(true);
                  try {
                    const res = await sendAIChat({ prompt: `Improve this prompt for clarity, structure, and precision. Return only the improved prompt:\n\n${promptTest}` });
                    setPromptTest(res.text);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Improve failed.', 'error');
                  } finally {
                    setPromptBusy(false);
                  }
                }}
                disabled={promptBusy}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Improve Prompt
              </button>
            </div>
            {promptRes && <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-sm whitespace-pre-wrap font-sans">{promptRes}</pre>}
          </div>
        </div>
      )}
    </div>
  );
};
