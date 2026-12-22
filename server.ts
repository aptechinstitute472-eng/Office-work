import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Module-scope Gemini clients (never expose API key to browser)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const hasEnvKey = (name: string) => Boolean(process.env[name] && process.env[name]!.trim().length > 0);
const hasGeminiKey = () => hasEnvKey('GEMINI_API_KEY');

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 22000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAICompatible(opts: {
  url: string;
  apiKey: string;
  model: string;
  system: string;
  user: string;
  jsonMode?: boolean;
  extraHeaders?: Record<string, string>;
}): Promise<string> {
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: [
      { role: 'system', content: opts.system },
      { role: 'user', content: opts.user },
    ],
    temperature: 0.2,
  };
  if (opts.jsonMode) {
    body.response_format = { type: 'json_object' };
  }
  const res = await fetchWithTimeout(opts.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
      ...(opts.extraHeaders || {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content?.trim() || '';
}

async function callAnthropic(opts: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
}): Promise<string> {
  const res = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': opts.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 900,
      system: opts.system,
      messages: [{ role: 'user', content: opts.user }],
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const json = (await res.json()) as { content?: Array<{ text?: string }> };
  return json.content?.[0]?.text?.trim() || '';
}

function parseReviewerJson(raw: string): {
  verdict: 'PASS' | 'WARNING' | 'FAIL';
  score: number;
  summary: string;
  issues: string[];
  fixes: string[];
} {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(match ? match[0] : cleaned) as Record<string, unknown>;
  const vRaw = String(parsed.verdict || 'WARNING').toUpperCase();
  const verdict: 'PASS' | 'WARNING' | 'FAIL' = vRaw === 'PASS' ? 'PASS' : vRaw === 'FAIL' ? 'FAIL' : 'WARNING';
  const scoreNum = Number(parsed.score);
  const score = Number.isFinite(scoreNum) ? Math.max(0, Math.min(100, Math.round(scoreNum))) : verdict === 'PASS' ? 90 : verdict === 'FAIL' ? 40 : 70;
  const toArr = (x: unknown) =>
    Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string').slice(0, 8) : [];
  return {
    verdict,
    score,
    summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 600) : 'Verification completed.',
    issues: toArr(parsed.issues),
    fixes: toArr(parsed.fixes),
  };
}

function formatAiError(error: unknown): { status: number; message: string; code: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (!hasGeminiKey()) {
    return {
      status: 503,
      code: 'KEY_MISSING',
      message: 'Server AI key is not configured. Open Settings > Secrets to set GEMINI_API_KEY.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('403')) {
    return {
      status: 403,
      code: 'KEY_INVALID',
      message: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Rate limit or quota reached for the Gemini API key. Wait briefly or upgrade in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Requested AI model endpoint was not found: ${raw.slice(0, 240)}`,
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: raw.slice(0, 320) || 'AI request failed.',
  };
}

function asCleanString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health & AI Provider Status
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const configured = hasGeminiKey();
    res.json({
      configured,
      providers: [
        {
          id: 'gemini',
          name: 'Google Gemini (Server-Side)',
          status: configured ? 'connected' : 'not_configured',
          tier: 'Free-first',
          models: [
            { id: 'gemini-helium', role: 'Chat, Analysis, Code, Documents & Assistant', available: configured },
            { id: 'gemini-3.8-flash-lite-tts', role: 'Text-to-Speech (WAV Audio)', available: configured },
            { id: 'gemini-3.5-transcribe', role: 'Audio Transcription (Speech-to-Text)', available: configured },
            { id: 'gemini-3.1-flash-lite-image', role: 'Image Generation (Requires Paid Tier Key)', available: false, paidOnly: true },
            { id: 'gemini-omni-1.2-flash', role: 'Video Generation (Requires Paid Tier Key)', available: false, paidOnly: true },
          ],
        },
        {
          id: 'openai',
          name: 'OpenAI ChatGPT (Server-Side)',
          status: hasEnvKey('OPENAI_API_KEY') ? 'connected' : 'key_not_set',
          tier: 'Optional External (OPENAI_API_KEY)',
          models: [
            { id: 'gpt-4o-mini', role: '9-AI Verifier Slots #2 & #9 (ChatGPT Cross-Check)', available: hasEnvKey('OPENAI_API_KEY') },
          ],
        },
        {
          id: 'anthropic',
          name: 'Anthropic Claude (Server-Side)',
          status: hasEnvKey('ANTHROPIC_API_KEY') ? 'connected' : 'key_not_set',
          tier: 'Optional External (ANTHROPIC_API_KEY)',
          models: [
            { id: 'claude-3-5-haiku-latest', role: '9-AI Verifier Slot #4 (Compliance Audit)', available: hasEnvKey('ANTHROPIC_API_KEY') },
          ],
        },
        {
          id: 'groq',
          name: 'Groq / Llama 3.3 (Server-Side)',
          status: hasEnvKey('GROQ_API_KEY') ? 'connected' : 'key_not_set',
          tier: 'Optional External (GROQ_API_KEY)',
          models: [
            { id: 'llama-3.3-70b-versatile', role: '9-AI Verifier Slot #3 (Math & Numbers)', available: hasEnvKey('GROQ_API_KEY') },
          ],
        },
        {
          id: 'deepseek',
          name: 'DeepSeek (Server-Side)',
          status: hasEnvKey('DEEPSEEK_API_KEY') ? 'connected' : 'key_not_set',
          tier: 'Optional External (DEEPSEEK_API_KEY)',
          models: [
            { id: 'deepseek-chat', role: '9-AI Verifier Slot #5 (Language & Tone)', available: hasEnvKey('DEEPSEEK_API_KEY') },
          ],
        },
        {
          id: 'openrouter',
          name: 'OpenRouter Multi-Model (Server-Side)',
          status: hasEnvKey('OPENROUTER_API_KEY') ? 'connected' : 'key_not_set',
          tier: 'Optional External (OPENROUTER_API_KEY)',
          models: [
            { id: 'meta-llama/llama-3.3-70b-instruct', role: '9-AI Verifier Slot #6 (Completeness)', available: hasEnvKey('OPENROUTER_API_KEY') },
          ],
        },
        {
          id: 'local-runtime',
          name: 'Local AI Runtime (Ollama / LM Studio)',
          status: 'local_only',
          tier: 'Offline / Desktop',
          models: [],
        },
      ],
      checkedAt: new Date().toISOString(),
    });
  });

  // Live ping test for Gemini connectivity
  app.post('/api/ai/ping', async (_req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      res.status(503).json({ ok: false, message: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
      return;
    }
    const t0 = Date.now();
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: 'Reply with exactly: OK',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      res.json({
        ok: true,
        model: 'gemini-helium',
        latencyMs: Date.now() - t0,
        reply: interaction.output_text ?? 'OK',
      });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json({ ok: false, code: err.code, message: err.message });
    }
  });

  // Multi-turn Chat (aryan.ai Studio & aryan Assistant & Custom Agents)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
      const prompt = asCleanString(req.body?.prompt, 12000);
      const systemInstruction = asCleanString(req.body?.systemInstruction, 4000) ||
        'You are a helpful, accurate, professional office AI assistant inside Areeshaa\'S WorKspacE. Support English, Urdu, and Roman Urdu naturally according to the user\'s language.';
      const language = asCleanString(req.body?.language, 40);
      const contextSummary = asCleanString(req.body?.contextSummary, 4000);
      const thinkingLevelRaw = asCleanString(req.body?.thinkingLevel, 16);
      const thinkingLevel = ['minimal', 'low', 'medium', 'high'].includes(thinkingLevelRaw)
        ? (thinkingLevelRaw as 'minimal' | 'low' | 'medium' | 'high')
        : 'low';

      const transcriptParts: string[] = [];
      for (const m of messages) {
        if (m && typeof m === 'object' && typeof m.content === 'string') {
          const roleLabel = m.role === 'assistant' ? 'Assistant' : 'User';
          transcriptParts.push(`${roleLabel}: ${m.content.slice(0, 4000)}`);
        }
      }
      if (prompt) {
        transcriptParts.push(`User: ${prompt}`);
      }
      if (transcriptParts.length === 0) {
        res.status(400).json({ message: 'Message prompt is required.' });
        return;
      }

      const fullSystem = [
        systemInstruction,
        language && language !== 'Auto' ? `Respond primarily in ${language}.` : '',
        contextSummary ? `Authorized workspace context (use only facts present here, never fabricate numbers):\n${contextSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: transcriptParts.join('\n\n'),
        system_instruction: fullSystem,
        generation_config: { thinking_level: thinkingLevel },
        store: false,
      });

      res.json({
        text: interaction.output_text ?? '',
        model: 'gemini-helium',
      });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Banking Complaint Intelligence (Structured JSON analysis)
  app.post('/api/ai/banking-analyze', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const complaintNumber = asCleanString(req.body?.complaintNumber, 60);
      const bankName = asCleanString(req.body?.bankName, 140);
      const customerName = asCleanString(req.body?.customerName, 140);
      const description = asCleanString(req.body?.description, 8000);
      const attachments = Array.isArray(req.body?.attachments)
        ? req.body.attachments.filter((a: unknown) => typeof a === 'string').slice(0, 10)
        : [];
      const language = asCleanString(req.body?.language, 40) || 'English';

      if (!description) {
        res.status(400).json({ message: 'Complaint description is required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Analyze this digital banking complaint thoroughly without fabricating bank policies, official results, or account balances.\nComplaint Ref: ${complaintNumber}\nBank: ${bankName}\nCustomer: ${customerName}\nUploaded Attachments: ${attachments.length ? attachments.join(', ') : 'None'}\nDescription:\n${description}`,
        system_instruction:
          `You are a banking complaint analysis specialist assisting an office manager. Respond in ${language}. Never fabricate official bank rulings, policies, or legal outcomes. Flag missing documentation clearly and draft polite, neutral, professional correspondence templates with clear placeholders where bank-specific details belong.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedCategory: { type: 'string' },
              suggestedPriority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
              keyFacts: { type: 'array', items: { type: 'string' } },
              missingDocuments: { type: 'array', items: { type: 'string' } },
              nextActions: { type: 'array', items: { type: 'string' } },
              executiveSummary: { type: 'string' },
              draftCustomerResponse: { type: 'string' },
              draftEscalationLetter: { type: 'string' },
              complianceNote: { type: 'string' },
            },
            required: [
              'detectedCategory',
              'suggestedPriority',
              'keyFacts',
              'missingDocuments',
              'nextActions',
              'executiveSummary',
              'draftCustomerResponse',
              'draftEscalationLetter',
              'complianceNote',
            ],
          },
        },
        store: false,
      });

      const raw = interaction.output_text?.trim() || '{}';
      const analysis = JSON.parse(raw);
      res.json({ analysis, model: 'gemini-helium' });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Document & Office Content Generator
  app.post('/api/ai/generate-doc', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const docType = asCleanString(req.body?.docType, 100);
      const title = asCleanString(req.body?.title, 200);
      const details = asCleanString(req.body?.details, 8000);
      const organization = asCleanString(req.body?.organization, 140);
      const language = asCleanString(req.body?.language, 40) || 'English';

      if (!docType || !details) {
        res.status(400).json({ message: 'Document type and details are required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Create a complete, polished, ready-to-use ${docType}.\nTitle: ${title || docType}\nOrganization: ${organization || '[Organization Name]'}\nDetails / Requirements:\n${details}`,
        system_instruction: `You are an executive document writer inside Areeshaa'S WorKspacE. Write in ${language}. Use clean formatting with clear headings, formal structure, date/reference placeholders like [DATE] or [REF_NO] where unknown, and zero fabricated facts.`,
        store: false,
      });

      res.json({ content: interaction.output_text ?? '', model: 'gemini-helium' });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Code Studio & Natural Language App/Website Builder
  app.post('/api/ai/code', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const mode = asCleanString(req.body?.mode, 40) || 'generate';
      const language = asCleanString(req.body?.language, 40) || 'TypeScript';
      const prompt = asCleanString(req.body?.prompt, 10000);
      const code = asCleanString(req.body?.code, 15000);

      if (!prompt && !code) {
        res.status(400).json({ message: 'Prompt or code input is required.' });
        return;
      }

      if (mode === 'app-builder') {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: `Design and scaffold a starter application for this request:\n${prompt}`,
          system_instruction:
            'You are a senior software architect. Return valid JSON matching the requested schema with clear architecture notes, SQL/database schema, required integrations, realistic folder tree, and clean starter code files.',
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                appName: { type: 'string' },
                summary: { type: 'string' },
                architecture: { type: 'string' },
                databaseSchema: { type: 'string' },
                requiredIntegrations: { type: 'array', items: { type: 'string' } },
                validationNotes: { type: 'array', items: { type: 'string' } },
                files: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      path: { type: 'string' },
                      language: { type: 'string' },
                      content: { type: 'string' },
                    },
                    required: ['path', 'language', 'content'],
                  },
                },
              },
              required: ['appName', 'summary', 'architecture', 'databaseSchema', 'requiredIntegrations', 'validationNotes', 'files'],
            },
          },
          store: false,
        });
        const blueprint = JSON.parse(interaction.output_text?.trim() || '{}');
        res.json({ blueprint, model: 'gemini-helium' });
        return;
      }

      const taskInstructions: Record<string, string> = {
        generate: `Generate clean, production-ready ${language} code for the request. Return code inside a single markdown code block followed by brief usage notes.`,
        explain: `Explain this ${language} code clearly step-by-step, highlighting architecture, edge cases, and readability.`,
        debug: `Inspect this ${language} code for bugs, security risks, and logic flaws. Provide the corrected code and a short list of fixes.`,
        refactor: `Refactor this ${language} code to be cleaner, more modular, and type-safe while preserving behavior.`,
        review: `Conduct a thorough code review of this ${language} code covering correctness, security, performance, and maintainability.`,
        sql: `Generate well-structured SQL schema, indexes, and example queries. Explain table relationships clearly.`,
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `${prompt ? `Request: ${prompt}\n\n` : ''}${code ? `Code:\n\`\`\`${language.toLowerCase()}\n${code}\n\`\`\`` : ''}`,
        system_instruction: taskInstructions[mode] || taskInstructions.generate,
        store: false,
      });

      res.json({ output: interaction.output_text ?? '', model: 'gemini-helium' });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // OCR / Image Text Extraction
  app.post('/api/ai/ocr', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const base64Data = asCleanString(req.body?.base64Data, 10_000_000);
      const mimeType = asCleanString(req.body?.mimeType, 80);
      const instruction = asCleanString(req.body?.instruction, 500) ||
        'Extract all readable text accurately from this document image, preserving structure and headings.';

      if (!base64Data || !['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(mimeType)) {
        res.status(400).json({ message: 'Valid image or PDF base64 payload and MIME type are required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: mimeType === 'application/pdf' ? 'document' : 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          { type: 'text', text: instruction },
        ],
        store: false,
      });

      res.json({ text: interaction.output_text ?? '', model: 'gemini-helium' });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Audio Studio: Text-to-Speech (Gemini 3.8 Flash Lite TTS on v1beta)
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const text = asCleanString(req.body?.text, 3000);
      const voiceRaw = asCleanString(req.body?.voice, 32);
      const voice = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(voiceRaw) ? voiceRaw : 'Kore';
      const style = asCleanString(req.body?.style, 160) || 'Clear, warm, professional office presenter';

      if (!text) {
        res.status(400).json({ message: 'Text is required for speech synthesis.' });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [{ type: 'speech_metadata', style }],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'en-US', voice }],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ message: 'No audio was returned by the speech service.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Audio Studio: Speech-to-Text Transcription (Gemini 3.5 Transcribe on v1beta)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    if (!hasGeminiKey()) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const base64Audio = asCleanString(req.body?.audioBase64, 12_000_000);
      const mimeType = asCleanString(req.body?.mimeType, 64) || 'audio/webm';
      const allowed = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/m4a', 'audio/mp4'];
      const normalizedMime = allowed.includes(mimeType) ? mimeType : 'audio/webm';

      if (!base64Audio) {
        res.status(400).json({ message: 'Audio payload is required.' });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          { type: 'audio', data: base64Audio, mime_type: normalizedMime },
          { type: 'text', text: 'Transcribe this audio accurately. Preserve Urdu, Roman Urdu, or English words faithfully.' },
        ],
        store: false,
      });

      res.json({
        transcript: interaction.output_text ?? '',
        model: 'gemini-3.5-transcribe',
      });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // 9-AI Multi-Reviewer Verification Center (Real External Keys when set + Gemini independent auditors)
  app.post('/api/ai/verify-9', async (req: Request, res: Response) => {
    const hasAnyKey = hasGeminiKey() || hasEnvKey('OPENAI_API_KEY');
    if (!hasAnyKey) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const content = asCleanString(req.body?.content, 16000);
      const contextTitle = asCleanString(req.body?.title, 200) || 'Office Work Review';
      const domain = asCleanString(req.body?.domain, 80) || 'General Office';
      const language = asCleanString(req.body?.language, 40) || 'Auto';

      if (!content) {
        res.status(400).json({ message: 'Content to verify is required.' });
        return;
      }

      const langDirective =
        language && language !== 'Auto'
          ? `Write summary, issues, and fixes in ${language}.`
          : 'Match the language of the input (English, Urdu, or Roman Urdu).';

      const jsonRules =
        `Respond with ONLY valid JSON matching: {"verdict":"PASS"|"WARNING"|"FAIL","score":0-100,"summary":"1-2 sentences","issues":["specific flaw or gap"],"fixes":["exact fix"]}. ${langDirective} Be strict and honest; never invent facts not present in the submitted work.`;

      const reviewers: Array<{
        slot: number;
        name: string;
        focus: string;
        preferredProvider: 'gemini' | 'openai' | 'groq' | 'anthropic' | 'deepseek' | 'openrouter';
        systemPrompt: string;
      }> = [
        {
          slot: 1,
          name: 'Fact & Accuracy Auditor',
          focus: 'Factual consistency, contradictions, dates, references, names',
          preferredProvider: 'gemini',
          systemPrompt: `You are Auditor #1 (Fact & Accuracy). Check the submitted ${domain} work for internal contradictions, dubious claims, inconsistent dates/names/reference numbers, or unsupported statements. ${jsonRules}`,
        },
        {
          slot: 2,
          name: 'ChatGPT Cross-Verifier',
          focus: 'Independent reasoning, hidden flaws, alternative interpretation',
          preferredProvider: 'openai',
          systemPrompt: `You are Auditor #2 (Independent ChatGPT Cross-Verifier). Double-check this ${domain} work from a fresh perspective looking for logical errors, mistakes, or overlooked edge cases. ${jsonRules}`,
        },
        {
          slot: 3,
          name: 'Math & Billing Auditor',
          focus: 'Totals, arithmetic, taxes, discounts, commissions, quantities',
          preferredProvider: 'groq',
          systemPrompt: `You are Auditor #3 (Math, Totals & Calculations). Re-calculate every number, sum, percentage, balance, tax, fee, or commission in this ${domain} work. If no numbers exist, verify numeric consistency and mark PASS only if clean. ${jsonRules}`,
        },
        {
          slot: 4,
          name: 'Legal & Compliance Checker',
          focus: 'Policy compliance, disclaimers, banking/revenue/property risks',
          preferredProvider: 'anthropic',
          systemPrompt: `You are Auditor #4 (Legal, Policy & Compliance). Identify risky commitments, missing disclaimers, non-compliant phrasing, or legal exposure relevant to ${domain}. Note clearly that you assist review and are not licensed counsel. ${jsonRules}`,
        },
        {
          slot: 5,
          name: 'Language & Official Tone Reviewer',
          focus: 'Grammar, spelling, clarity, polite official wording',
          preferredProvider: 'deepseek',
          systemPrompt: `You are Auditor #5 (Language, Grammar & Tone). Inspect spelling, grammar, sentence clarity, professionalism, and respectfulness (English, Urdu, or Roman Urdu). ${jsonRules}`,
        },
        {
          slot: 6,
          name: 'Completeness & Missing Info Guard',
          focus: 'Missing signatures, dates, CNIC/account refs, required attachments',
          preferredProvider: 'openrouter',
          systemPrompt: `You are Auditor #6 (Completeness & Missing Fields). Check whether any essential office field is missing (reference number, date, sender/recipient, signature block, attachments, payment terms, deadline). ${jsonRules}`,
        },
        {
          slot: 7,
          name: 'Security & Privacy Guard',
          focus: 'Secrets, passwords, exposed PII, suspicious fraud/scam cues',
          preferredProvider: 'gemini',
          systemPrompt: `You are Auditor #7 (Security & Privacy). Scan for accidental exposure of passwords, API keys, bank PINs, full sensitive IDs, phishing wording, or unsafe instructions. ${jsonRules}`,
        },
        {
          slot: 8,
          name: 'Practical Usability Reviewer',
          focus: 'Structure, readability, actionability for clerk/client/manager',
          preferredProvider: 'gemini',
          systemPrompt: `You are Auditor #8 (Practical Usability). Evaluate whether a busy clerk, customer, manager, or student can immediately read, understand, print, and act on this ${domain} work without confusion. ${jsonRules}`,
        },
        {
          slot: 9,
          name: 'Chief Consensus Verifier',
          focus: 'Overall readiness sign-off before sending or publishing',
          preferredProvider: 'openai',
          systemPrompt: `You are Auditor #9 (Chief Consensus & Final Sign-Off). Act as the final senior office director deciding whether this ${domain} work is safe to send, print, or finalize as-is. Be decisive. ${jsonRules}`,
        },
      ];

      const userPrompt = `Document / Work Title: ${contextTitle}\nDepartment / Domain: ${domain}\n\n--- SUBMITTED WORK ---\n${content}`;

      const runOne = async (rev: (typeof reviewers)[number]) => {
        const t0 = Date.now();
        let rawText = '';
        let actualProvider = 'Google Gemini';
        let actualModel = 'gemini-helium';
        let usedFallback = false;
        let fallbackNote = '';

        const tryGemini = async () => {
          const interaction = await ai.interactions.create({
            model: 'gemini-helium',
            input: userPrompt,
            system_instruction: rev.systemPrompt,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  verdict: { type: 'string', enum: ['PASS', 'WARNING', 'FAIL'] },
                  score: { type: 'number' },
                  summary: { type: 'string' },
                  issues: { type: 'array', items: { type: 'string' } },
                  fixes: { type: 'array', items: { type: 'string' } },
                },
                required: ['verdict', 'score', 'summary', 'issues', 'fixes'],
              },
            },
            store: false,
          });
          return interaction.output_text || '{}';
        };

        try {
          if (rev.preferredProvider === 'openai' && hasEnvKey('OPENAI_API_KEY')) {
            rawText = await callOpenAICompatible({
              url: 'https://api.openai.com/v1/chat/completions',
              apiKey: process.env.OPENAI_API_KEY!.trim(),
              model: 'gpt-4o-mini',
              system: rev.systemPrompt,
              user: userPrompt,
              jsonMode: true,
            });
            actualProvider = 'OpenAI ChatGPT';
            actualModel = 'gpt-4o-mini';
          } else if (rev.preferredProvider === 'groq' && hasEnvKey('GROQ_API_KEY')) {
            rawText = await callOpenAICompatible({
              url: 'https://api.groq.com/openai/v1/chat/completions',
              apiKey: process.env.GROQ_API_KEY!.trim(),
              model: 'llama-3.3-70b-versatile',
              system: rev.systemPrompt,
              user: userPrompt,
              jsonMode: true,
            });
            actualProvider = 'Groq Llama';
            actualModel = 'llama-3.3-70b-versatile';
          } else if (rev.preferredProvider === 'anthropic' && hasEnvKey('ANTHROPIC_API_KEY')) {
            rawText = await callAnthropic({
              apiKey: process.env.ANTHROPIC_API_KEY!.trim(),
              model: 'claude-3-5-haiku-latest',
              system: rev.systemPrompt,
              user: userPrompt,
            });
            actualProvider = 'Anthropic Claude';
            actualModel = 'claude-3-5-haiku-latest';
          } else if (rev.preferredProvider === 'deepseek' && hasEnvKey('DEEPSEEK_API_KEY')) {
            rawText = await callOpenAICompatible({
              url: 'https://api.deepseek.com/chat/completions',
              apiKey: process.env.DEEPSEEK_API_KEY!.trim(),
              model: 'deepseek-chat',
              system: rev.systemPrompt,
              user: userPrompt,
              jsonMode: true,
            });
            actualProvider = 'DeepSeek';
            actualModel = 'deepseek-chat';
          } else if (rev.preferredProvider === 'openrouter' && hasEnvKey('OPENROUTER_API_KEY')) {
            rawText = await callOpenAICompatible({
              url: 'https://openrouter.ai/api/v1/chat/completions',
              apiKey: process.env.OPENROUTER_API_KEY!.trim(),
              model: 'meta-llama/llama-3.3-70b-instruct',
              system: rev.systemPrompt,
              user: userPrompt,
            });
            actualProvider = 'OpenRouter';
            actualModel = 'llama-3.3-70b-instruct';
          } else {
            if (rev.preferredProvider !== 'gemini') {
              usedFallback = true;
              const envMap: Record<string, string> = {
                openai: 'OPENAI_API_KEY',
                groq: 'GROQ_API_KEY',
                anthropic: 'ANTHROPIC_API_KEY',
                deepseek: 'DEEPSEEK_API_KEY',
                openrouter: 'OPENROUTER_API_KEY',
              };
              fallbackNote = `${envMap[rev.preferredProvider]} not set on server — ran via Gemini`;
            }
            rawText = await tryGemini();
          }

          const parsed = parseReviewerJson(rawText);
          return {
            slot: rev.slot,
            name: rev.name,
            focus: rev.focus,
            actualProvider,
            actualModel,
            usedFallback,
            fallbackNote,
            latencyMs: Date.now() - t0,
            ...parsed,
          };
        } catch (err) {
          // If an optional external provider failed, fall back cleanly to Gemini if configured
          if (actualProvider !== 'Google Gemini' && hasGeminiKey()) {
            try {
              const fbRaw = await tryGemini();
              const parsed = parseReviewerJson(fbRaw);
              return {
                slot: rev.slot,
                name: rev.name,
                focus: rev.focus,
                actualProvider: 'Google Gemini',
                actualModel: 'gemini-helium',
                usedFallback: true,
                fallbackNote: `${actualProvider} error (${err instanceof Error ? err.message.slice(0, 70) : 'failed'}) — used Gemini`,
                latencyMs: Date.now() - t0,
                ...parsed,
              };
            } catch {
              // fall through to error object
            }
          }
          return {
            slot: rev.slot,
            name: rev.name,
            focus: rev.focus,
            actualProvider,
            actualModel,
            usedFallback,
            fallbackNote,
            latencyMs: Date.now() - t0,
            verdict: 'WARNING' as const,
            score: 0,
            summary: `Reviewer could not complete: ${err instanceof Error ? err.message.slice(0, 140) : 'error'}`,
            issues: ['Automated check could not finish for this reviewer slot.'],
            fixes: ['Retry verification or check server provider quota.'],
          };
        }
      };

      // Run in batches of 3 to avoid overwhelming rate limits while staying fast
      const results = [];
      for (let i = 0; i < reviewers.length; i += 3) {
        const batch = await Promise.all(reviewers.slice(i, i + 3).map(runOne));
        results.push(...batch);
      }

      const validScores = results.filter((r) => r.score > 0).map((r) => r.score);
      const averageScore = validScores.length
        ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
        : 0;
      const passCount = results.filter((r) => r.verdict === 'PASS').length;
      const warnCount = results.filter((r) => r.verdict === 'WARNING').length;
      const failCount = results.filter((r) => r.verdict === 'FAIL').length;
      const overallVerdict = failCount >= 2 ? 'FAIL' : failCount === 1 || warnCount >= 4 || averageScore < 75 ? 'WARNING' : 'PASS';
      const externalProvidersActive = {
        gemini: hasGeminiKey(),
        openai: hasEnvKey('OPENAI_API_KEY'),
        anthropic: hasEnvKey('ANTHROPIC_API_KEY'),
        groq: hasEnvKey('GROQ_API_KEY'),
        deepseek: hasEnvKey('DEEPSEEK_API_KEY'),
        openrouter: hasEnvKey('OPENROUTER_API_KEY'),
      };

      res.json({
        overallVerdict,
        averageScore,
        passCount,
        warnCount,
        failCount,
        reviewers: results,
        externalProvidersActive,
        verifiedAt: new Date().toISOString(),
      });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Auto-Fix Work Based on All 9 AI Critiques
  app.post('/api/ai/verify-fix', async (req: Request, res: Response) => {
    if (!hasGeminiKey() && !hasEnvKey('OPENAI_API_KEY')) {
      const err = formatAiError(new Error('missing key'));
      res.status(err.status).json(err);
      return;
    }
    try {
      const original = asCleanString(req.body?.content, 16000);
      const findings = asCleanString(req.body?.findingsSummary, 10000);
      const language = asCleanString(req.body?.language, 40) || 'Auto';
      if (!original) {
        res.status(400).json({ message: 'Original content is required.' });
        return;
      }

      const system = `You are a senior office editor. Revise the submitted work so EVERY valid issue raised by the 9 AI reviewers is cleanly fixed while preserving authentic facts. Use clear placeholders like [DATE] or [SIGNATURE] for any missing facts — never fabricate values. ${
        language && language !== 'Auto' ? `Write in ${language}.` : 'Keep the same language as the original.'
      } Output ONLY the improved final document.`;
      const user = `--- ORIGINAL WORK ---\n${original}\n\n--- 9-AI REVIEWER FINDINGS ---\n${findings}`;

      if (hasGeminiKey()) {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: user,
          system_instruction: system,
          store: false,
        });
        res.json({ corrected: interaction.output_text ?? '', model: 'gemini-helium' });
        return;
      }

      const corrected = await callOpenAICompatible({
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: process.env.OPENAI_API_KEY!.trim(),
        model: 'gpt-4o-mini',
        system,
        user,
      });
      res.json({ corrected, model: 'gpt-4o-mini' });
    } catch (error) {
      const err = formatAiError(error);
      res.status(err.status).json(err);
    }
  });

  // Mount Vite middleware in development, static dist in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Areeshaa'S WorKspacE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
