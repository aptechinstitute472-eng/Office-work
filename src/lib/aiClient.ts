async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AIStatusResponse {
  configured: boolean;
  providers: {
    id: string;
    name: string;
    status: string;
    tier: string;
    models: { id: string; role: string; available: boolean; paidOnly?: boolean }[];
  }[];
  checkedAt: string;
}

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) throw new Error('Unable to reach server AI status.');
  return res.json();
}

export async function pingAI(): Promise<{ ok: boolean; latencyMs?: number; model?: string; reply?: string; message?: string }> {
  return postJson('/api/ai/ping', {});
}

export async function sendAIChat(payload: {
  messages?: { role: 'user' | 'assistant'; content: string }[];
  prompt: string;
  systemInstruction?: string;
  language?: string;
  contextSummary?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<{ text: string; model: string }> {
  return postJson('/api/ai/chat', payload);
}

export async function analyzeBankingComplaint(payload: {
  complaintNumber: string;
  bankName: string;
  customerName: string;
  description: string;
  attachments: string[];
  language?: string;
}): Promise<{
  analysis: {
    detectedCategory: string;
    suggestedPriority: 'Low' | 'Medium' | 'High' | 'Critical';
    keyFacts: string[];
    missingDocuments: string[];
    nextActions: string[];
    executiveSummary: string;
    draftCustomerResponse: string;
    draftEscalationLetter: string;
    complianceNote: string;
  };
  model: string;
}> {
  return postJson('/api/ai/banking-analyze', payload);
}

export async function generateOfficeDocument(payload: {
  docType: string;
  title: string;
  details: string;
  organization: string;
  language?: string;
}): Promise<{ content: string; model: string }> {
  return postJson('/api/ai/generate-doc', payload);
}

export interface AppBlueprintResult {
  appName: string;
  summary: string;
  architecture: string;
  databaseSchema: string;
  requiredIntegrations: string[];
  validationNotes: string[];
  files: { path: string; language: string; content: string }[];
}

export async function runCodeStudio(payload: {
  mode: 'generate' | 'explain' | 'debug' | 'refactor' | 'review' | 'sql' | 'app-builder';
  language: string;
  prompt?: string;
  code?: string;
}): Promise<{ output?: string; blueprint?: AppBlueprintResult; model: string }> {
  return postJson('/api/ai/code', payload);
}

export async function runOCR(payload: {
  base64Data: string;
  mimeType: string;
  instruction?: string;
}): Promise<{ text: string; model: string }> {
  return postJson('/api/ai/ocr', payload);
}

export async function synthesizeSpeech(payload: {
  text: string;
  voice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  style?: string;
}): Promise<{ audioBase64: string; mimeType: string; model: string }> {
  return postJson('/api/ai/tts', payload);
}

export async function transcribeAudio(payload: {
  audioBase64: string;
  mimeType: string;
}): Promise<{ transcript: string; model: string }> {
  return postJson('/api/ai/transcribe', payload);
}

export interface VerificationReviewerResult {
  slot: number;
  name: string;
  focus: string;
  actualProvider: string;
  actualModel: string;
  usedFallback: boolean;
  fallbackNote: string;
  latencyMs: number;
  verdict: 'PASS' | 'WARNING' | 'FAIL';
  score: number;
  summary: string;
  issues: string[];
  fixes: string[];
}

export interface VerificationResponse {
  overallVerdict: 'PASS' | 'WARNING' | 'FAIL';
  averageScore: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  reviewers: VerificationReviewerResult[];
  externalProvidersActive: {
    gemini: boolean;
    openai: boolean;
    anthropic: boolean;
    groq: boolean;
    deepseek: boolean;
    openrouter: boolean;
  };
  verifiedAt: string;
}

export async function runNineAIVerification(payload: {
  title: string;
  domain: string;
  content: string;
  language?: string;
}): Promise<VerificationResponse> {
  return postJson('/api/ai/verify-9', payload);
}

export async function autoFixFromVerification(payload: {
  content: string;
  findingsSummary: string;
  language?: string;
}): Promise<{ corrected: string; model: string }> {
  return postJson('/api/ai/verify-fix', payload);
}

