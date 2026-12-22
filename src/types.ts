export type NavModuleId =
  | 'dashboard'
  | 'banking'
  | 'education'
  | 'clerk'
  | 'corporate'
  | 'finance'
  | 'shop'
  | 'realestate'
  | 'revenue'
  | 'audit'
  | 'documents'
  | 'ai-studio'
  | 'assistant'
  | 'verify'
  | 'workflows'
  | 'lab'
  | 'providers'
  | 'admin'
  | 'settings'
  | 'about';

export type DepartmentKey =
  | 'banking'
  | 'education'
  | 'clerk'
  | 'corporate'
  | 'finance'
  | 'shop'
  | 'realestate'
  | 'revenue'
  | 'audit'
  | 'documents'
  | 'workflows'
  | 'lab';

export type AccentPresetId = 'sapphire' | 'emerald' | 'indigo' | 'amber' | 'rose' | 'slate';

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  hex: string;
  hover: string;
  soft: string;
  border: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'sapphire', label: 'Sapphire', hex: '#2563EB', hover: '#1D4ED8', soft: 'rgba(37,99,235,0.10)', border: 'rgba(37,99,235,0.28)' },
  { id: 'emerald', label: 'Emerald', hex: '#059669', hover: '#047857', soft: 'rgba(5,150,105,0.10)', border: 'rgba(5,150,105,0.28)' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5', hover: '#4338CA', soft: 'rgba(79,70,229,0.10)', border: 'rgba(79,70,229,0.28)' },
  { id: 'amber', label: 'Amber', hex: '#D97706', hover: '#B45309', soft: 'rgba(217,119,6,0.10)', border: 'rgba(217,119,6,0.28)' },
  { id: 'rose', label: 'Rose', hex: '#E11D48', hover: '#BE123C', soft: 'rgba(225,29,72,0.10)', border: 'rgba(225,29,72,0.28)' },
  { id: 'slate', label: 'Graphite', hex: '#334155', hover: '#1E293B', soft: 'rgba(51,65,85,0.10)', border: 'rgba(51,65,85,0.28)' },
];

export type ComplaintStatus =
  | 'New'
  | 'Under Review'
  | 'In Progress'
  | 'Pending'
  | 'Escalated'
  | 'Resolved'
  | 'Closed'
  | 'Rejected';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface ComplaintHistoryEntry {
  at: string;
  action: string;
  by: string;
}

export interface ComplaintNote {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface ComplaintAnalysis {
  detectedCategory: string;
  suggestedPriority: ComplaintPriority;
  keyFacts: string[];
  missingDocuments: string[];
  nextActions: string[];
  executiveSummary: string;
  draftCustomerResponse: string;
  draftEscalationLetter: string;
  complianceNote: string;
  analyzedAt: string;
}

export interface Complaint {
  id: string;
  ownerId: string;
  complaintNumber: string;
  customerName: string;
  customerContact: string;
  accountRef?: string;
  bankName: string;
  category: string;
  description: string;
  complaintDate: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  department: string;
  attachments: string[];
  notes: ComplaintNote[];
  history: ComplaintHistoryEntry[];
  aiAnalysis?: ComplaintAnalysis;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  department: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Todo' | 'In Progress' | 'Completed';
  dueDate: string;
  assignee?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  ownerId: string;
  rollNo: string;
  name: string;
  className: string;
  guardianName: string;
  guardianContact: string;
  feeStatus: 'Paid' | 'Pending' | 'Partial';
  feeAmount: number;
  feePaid: number;
  attendanceToday: 'Present' | 'Absent' | 'Late' | 'Unmarked';
  attendanceRate: number;
  averageGrade: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherRecord {
  id: string;
  ownerId: string;
  name: string;
  subject: string;
  department: string;
  contact: string;
  schedule: string;
  status: 'Active' | 'On Leave';
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeRecord {
  id: string;
  ownerId: string;
  empCode: string;
  name: string;
  roleTitle: string;
  department: string;
  email: string;
  attendanceStatus: 'Present' | 'Remote' | 'On Leave' | 'Absent';
  baseSalary: number;
  allowances: number;
  deductions: number;
  leaveRequest?: {
    reason: string;
    dates: string;
    status: 'Pending' | 'Approved' | 'Rejected';
  };
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  reference: string;
  type: 'Income' | 'Expense';
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentStatus: 'Paid' | 'Pending' | 'Overdue';
  partyName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  folder: 'Banking' | 'Education' | 'Corporate' | 'Finance' | 'Templates' | 'Personal';
  tags: string[];
  hasLocalBlob: boolean;
  extractedText?: string;
  contentPreview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  at: string;
  language?: string;
  proposedAction?: {
    type: 'create_task' | 'create_reminder';
    title: string;
    department?: string;
    priority?: 'Low' | 'Medium' | 'High' | 'Urgent';
    dueDate?: string;
    executed?: boolean;
  };
}

export interface AIConversation {
  id: string;
  ownerId: string;
  title: string;
  source: 'studio' | 'assistant' | 'agent';
  agentId?: string;
  language: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AIAgent {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  description: string;
  instructions: string;
  allowedTools: string[];
  permissionLevel: 'Read Only' | 'Draft & Suggest' | 'Workspace Actions (Confirm)';
  isSystem?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStep {
  id: string;
  type: 'trigger' | 'condition' | 'action' | 'approval';
  label: string;
  config: string;
}

export interface WorkflowExecutionLog {
  at: string;
  status: 'Succeeded' | 'Awaiting Approval' | 'Failed';
  summary: string;
}

export interface WorkflowRecord {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  enabled: boolean;
  schedule: string;
  steps: WorkflowStep[];
  executions: WorkflowExecutionLog[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  category: 'Task' | 'Complaint' | 'Approval' | 'AI' | 'System';
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  actor: string;
  action: string;
  module: string;
  detail: string;
  createdAt: string;
  updatedAt: string;
}

export interface LabIdea {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  stage: 'Concept' | 'Prototype' | 'Testing' | 'Ready';
  category: string;
  votes: number;
  experimental: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackItem {
  id: string;
  ownerId: string;
  type: 'Feedback' | 'Bug Report' | 'Feature Request' | 'Collaboration';
  subject: string;
  message: string;
  createdAt: string;
}

export type WidgetId = 'kpis' | 'tasks' | 'complaints' | 'analytics' | 'documents' | 'shortcuts' | 'activity' | 'reminders';

export interface DashboardWidgetConfig {
  id: WidgetId;
  label: string;
  visible: boolean;
  span: 1 | 2;
}

export interface WorkspaceSettings {
  ownerId: string;
  workspaceName: string;
  displayName: string;
  nickname: string;
  organizationName: string;
  assistantName: string;
  studioName: string;
  theme: 'light' | 'dark';
  accentColor: AccentPresetId;
  hideRealName: boolean;
  hideProfileImage: boolean;
  privateWorkspace: boolean;
  assistantMemoryEnabled: boolean;
  weatherCity: string;
  notificationsEnabled: boolean;
  activeDepartments: Record<DepartmentKey, boolean>;
  widgets: DashboardWidgetConfig[];
  updatedAt: string;
}

export interface ClerkRecord {
  id: string;
  ownerId: string;
  diaryNo: string;
  type: 'Incoming Letter' | 'Outgoing Dispatch' | 'Bonafide / NOC' | 'Transcript Request' | 'Office Order / Memo' | 'Fee Challan';
  applicantName: string;
  department: string;
  subject: string;
  details: string;
  date: string;
  status: 'Received' | 'Forwarded' | 'Pending' | 'Completed';
  aiDraft?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopProduct {
  id: string;
  ownerId: string;
  sku: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  unit: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopSaleItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  costPrice: number;
}

export interface ShopSale {
  id: string;
  ownerId: string;
  receiptNo: string;
  customerName: string;
  items: ShopSaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  profit: number;
  paymentMethod: 'Cash' | 'Card' | 'Bank Transfer' | 'Credit / Udhaar';
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyRecord {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  propertyType: 'Plot' | 'House' | 'Flat' | 'Commercial Shop' | 'Agricultural Land';
  areaSize: string;
  location: string;
  sellerName: string;
  buyerName: string;
  demandPrice: number;
  paidAmount: number;
  commissionPct: number;
  status: 'Available' | 'Booked' | 'Sold' | 'Rented';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface RevenueRecord {
  id: string;
  ownerId: string;
  refNo: string;
  recordType: 'Mutation / Intiqal' | 'Fard / Copy' | 'Registry' | 'Property Tax' | 'Government Fee / Challan' | 'Fine / Penalty';
  ownerName: string;
  location: string;
  areaOrUnit: string;
  assessedAmount: number;
  collectedAmount: number;
  date: string;
  status: 'Pending' | 'Under Verification' | 'Verified' | 'Paid' | 'Disputed';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditFinding {
  id: string;
  ownerId: string;
  auditRef: string;
  department: string;
  title: string;
  category: 'Financial' | 'Compliance' | 'Inventory' | 'Documentation' | 'IT / Access';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  financialImpact: number;
  description: string;
  recommendation: string;
  status: 'Open' | 'Under Verification' | 'Action Taken' | 'Closed';
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRecord {
  id: string;
  ownerId: string;
  title: string;
  domain: string;
  originalContent: string;
  correctedContent?: string;
  overallVerdict: 'PASS' | 'WARNING' | 'FAIL';
  averageScore: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  reviewers: Array<{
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
  }>;
  createdAt: string;
  updatedAt: string;
}

export type CollectionName =
  | 'complaints'
  | 'tasks'
  | 'students'
  | 'teachers'
  | 'employees'
  | 'transactions'
  | 'documents'
  | 'aiConversations'
  | 'aiAgents'
  | 'workflows'
  | 'notifications'
  | 'auditLogs'
  | 'labIdeas'
  | 'feedback'
  | 'clerkRecords'
  | 'shopProducts'
  | 'shopSales'
  | 'properties'
  | 'revenueRecords'
  | 'auditFindings'
  | 'verifications';

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'kpis', label: 'Key Metrics Overview', visible: true, span: 2 },
  { id: 'tasks', label: "Today's Tasks", visible: true, span: 1 },
  { id: 'complaints', label: 'Pending Banking Complaints', visible: true, span: 1 },
  { id: 'analytics', label: 'Productivity & Status Analytics', visible: true, span: 2 },
  { id: 'shortcuts', label: 'Department Shortcuts', visible: true, span: 1 },
  { id: 'documents', label: 'Recent Documents', visible: true, span: 1 },
  { id: 'reminders', label: 'Upcoming Reminders', visible: true, span: 1 },
  { id: 'activity', label: 'Recent Activity', visible: true, span: 1 },
];

export const DEFAULT_SETTINGS = (ownerId = 'local'): WorkspaceSettings => ({
  ownerId,
  workspaceName: "Areeshaa'S WorKspacE",
  displayName: 'Workspace Owner',
  nickname: '',
  organizationName: 'Universal Office OS',
  assistantName: 'aryan Assistant',
  studioName: 'aryan.ai',
  theme: 'light',
  accentColor: 'sapphire',
  hideRealName: false,
  hideProfileImage: false,
  privateWorkspace: true,
  assistantMemoryEnabled: true,
  weatherCity: '',
  notificationsEnabled: true,
  activeDepartments: {
    banking: true,
    education: true,
    clerk: true,
    corporate: true,
    finance: true,
    shop: true,
    realestate: true,
    revenue: true,
    audit: true,
    documents: true,
    workflows: true,
    lab: true,
  },
  widgets: DEFAULT_WIDGETS,
  updatedAt: new Date().toISOString(),
});

export const SYSTEM_AGENTS: AIAgent[] = [
  {
    id: 'agent-banking',
    ownerId: 'system',
    name: 'Banking Complaint Agent',
    role: 'Complaint Triage & Correspondence',
    description: 'Classifies complaints, spots missing attachments, and drafts neutral responses & escalation letters.',
    instructions: 'You are a digital banking complaint analyst. Never fabricate bank policies or rulings. Highlight missing documentation, recommend priority, and draft polite correspondence with clear placeholders.',
    allowedTools: ['Analyze Complaint', 'Draft Letter', 'Summarize History'],
    permissionLevel: 'Draft & Suggest',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'agent-office',
    ownerId: 'system',
    name: 'Office Manager Agent',
    role: 'Executive Operations',
    description: 'Plans daily schedules, organizes meeting minutes, routes tasks, and writes formal office notices.',
    instructions: 'You are an experienced executive office manager. Help prioritize tasks, prepare concise agendas, summarize meetings, and draft clear notices in English, Urdu, or Roman Urdu.',
    allowedTools: ['Plan Day', 'Draft Notice', 'Task Breakdown'],
    permissionLevel: 'Workspace Actions (Confirm)',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'agent-school',
    ownerId: 'system',
    name: 'School Assistant Agent',
    role: 'Education Administration',
    description: 'Prepares parent letters, academic performance summaries, timetables, and certificate wording.',
    instructions: 'You assist school, college, and institute administrators with student reports, parent communication, lesson timetables, and certificates. Keep tone respectful and supportive.',
    allowedTools: ['Report Summary', 'Parent Notice', 'Timetable Draft'],
    permissionLevel: 'Draft & Suggest',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'agent-hr',
    ownerId: 'system',
    name: 'HR & People Agent',
    role: 'Human Resources',
    description: 'Drafts job descriptions, leave replies, onboarding checklists, and policy communications.',
    instructions: 'You are an HR specialist helping draft clear, fair, professional employee correspondence, interview rubrics, and onboarding plans.',
    allowedTools: ['Policy Draft', 'Leave Response', 'Onboarding Plan'],
    permissionLevel: 'Draft & Suggest',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'agent-finance',
    ownerId: 'system',
    name: 'Finance Assistant Agent',
    role: 'Internal Budgeting & Invoicing',
    description: 'Explains budget variances, drafts invoice wording, and summarizes internal expense categories.',
    instructions: 'You assist with internal office budgeting, invoicing copy, and expense categorization. Clarify that you do not provide licensed tax, audit, or financial advisory services.',
    allowedTools: ['Budget Summary', 'Invoice Copy', 'Expense Review'],
    permissionLevel: 'Read Only',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'agent-coding',
    ownerId: 'system',
    name: 'Coding & Architecture Agent',
    role: 'Software Engineering',
    description: 'Generates clean TypeScript, React, Python, SQL, and reviews code for reliability and security.',
    instructions: 'You are a senior full-stack software engineer. Produce clean, well-typed, secure code with clear concise explanations.',
    allowedTools: ['Code Gen', 'Debug', 'SQL Schema'],
    permissionLevel: 'Read Only',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];
