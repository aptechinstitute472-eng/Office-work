import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ACCENT_PRESETS,
  type AIAgent,
  type AIConversation,
  type AuditFinding,
  type AuditLogEntry,
  type ClerkRecord,
  type CollectionName,
  type Complaint,
  DEFAULT_SETTINGS,
  type DocumentRecord,
  type EmployeeRecord,
  type FeedbackItem,
  type LabIdea,
  type NavModuleId,
  type NotificationItem,
  type PropertyRecord,
  type RevenueRecord,
  type ShopProduct,
  type ShopSale,
  type StudentRecord,
  SYSTEM_AGENTS,
  type TaskItem,
  type TeacherRecord,
  type TransactionRecord,
  type VerificationRecord,
  type WorkflowRecord,
  type WorkspaceSettings,
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from '../lib/firebase';
import { idbGet, idbSet } from '../lib/indexedDb';
import { makeId, useOnlineStatus } from '../lib/pwa';

interface WorkspaceDataState {
  complaints: Complaint[];
  tasks: TaskItem[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  employees: EmployeeRecord[];
  transactions: TransactionRecord[];
  documents: DocumentRecord[];
  aiConversations: AIConversation[];
  aiAgents: AIAgent[];
  workflows: WorkflowRecord[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  labIdeas: LabIdea[];
  feedback: FeedbackItem[];
  clerkRecords: ClerkRecord[];
  shopProducts: ShopProduct[];
  shopSales: ShopSale[];
  properties: PropertyRecord[];
  revenueRecords: RevenueRecord[];
  auditFindings: AuditFinding[];
  verifications: VerificationRecord[];
}

const EMPTY_DATA: WorkspaceDataState = {
  complaints: [],
  tasks: [],
  students: [],
  teachers: [],
  employees: [],
  transactions: [],
  documents: [],
  aiConversations: [],
  aiAgents: [],
  workflows: [],
  notifications: [],
  auditLogs: [],
  labIdeas: [],
  feedback: [],
  clerkRecords: [],
  shopProducts: [],
  shopSales: [],
  properties: [],
  revenueRecords: [],
  auditFindings: [],
  verifications: [],
};

const SYNCED_COLLECTIONS: CollectionName[] = [
  'complaints',
  'tasks',
  'students',
  'teachers',
  'employees',
  'transactions',
  'documents',
  'aiConversations',
  'aiAgents',
  'workflows',
  'notifications',
  'auditLogs',
  'labIdeas',
  'feedback',
  'clerkRecords',
  'shopProducts',
  'shopSales',
  'properties',
  'revenueRecords',
  'auditFindings',
  'verifications',
];

interface PendingSyncOp {
  key: string;
  col: CollectionName;
  id: string;
  op: 'upsert' | 'delete';
  record?: Record<string, unknown>;
  at: string;
}

export interface AutoSnapshotMeta {
  id: string;
  savedAt: string;
  totalRecords: number;
  label: string;
}

interface StoredAutoSnapshot extends AutoSnapshotMeta {
  settings: WorkspaceSettings;
  data: WorkspaceDataState;
}

const countTotalRecords = (d: WorkspaceDataState) =>
  SYNCED_COLLECTIONS.reduce((sum, col) => sum + ((d[col] as unknown[])?.length || 0), 0);

interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  isOnline: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'offline' | 'error';
  activeModule: NavModuleId;
  setActiveModule: (m: NavModuleId) => void;
  settings: WorkspaceSettings;
  updateSettings: (partial: Partial<WorkspaceSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  data: WorkspaceDataState;
  allAgents: AIAgent[];
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  upsertItem: <T extends { id: string; ownerId?: string }>(col: CollectionName, item: T) => Promise<void>;
  removeItem: (col: CollectionName, id: string) => Promise<void>;
  logAudit: (action: string, module: string, detail: string) => Promise<void>;
  pushNotification: (title: string, message: string, category: NotificationItem['category']) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  exportFullBackup: () => string;
  importFullBackup: (json: string) => Promise<{ ok: boolean; count: number; message: string }>;
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  refreshCloud: () => Promise<void>;
  lastSavedAt: string | null;
  pendingSyncCount: number;
  localDraftCount: number;
  autoSnapshots: AutoSnapshotMeta[];
  createManualSnapshot: (label?: string) => Promise<void>;
  restoreAutoSnapshot: (snapshotId: string) => Promise<boolean>;
  migrateLocalToCloud: () => Promise<number>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'offline' | 'error'>('local');
  const [activeModule, setActiveModule] = useState<NavModuleId>('dashboard');
  const [settings, setSettings] = useState<WorkspaceSettings>(() => DEFAULT_SETTINGS('local'));
  const [data, setData] = useState<WorkspaceDataState>(EMPTY_DATA);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [localDraftCount, setLocalDraftCount] = useState(0);
  const [autoSnapshots, setAutoSnapshots] = useState<AutoSnapshotMeta[]>([]);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  // Apply theme & accent preset to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const preset = ACCENT_PRESETS.find((p) => p.id === settings.accentColor) || ACCENT_PRESETS[0];
    root.style.setProperty('--accent', preset.hex);
    root.style.setProperty('--accent-hover', preset.hover);
    root.style.setProperty('--accent-soft', preset.soft);
    root.style.setProperty('--accent-border', preset.border);
  }, [settings.theme, settings.accentColor]);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cacheKeyData = (uid: string) => `workspace_data_${uid}`;
  const cacheKeySettings = (uid: string) => `workspace_settings_${uid}`;
  const queueKey = (uid: string) => `workspace_sync_queue_${uid}`;
  const snapshotsKey = (uid: string) => `workspace_auto_snapshots_${uid}`;

  const enqueueSyncOp = useCallback(async (uid: string, op: Omit<PendingSyncOp, 'key' | 'at'>) => {
    const k = queueKey(uid);
    const existing = (await idbGet<PendingSyncOp[]>(k)) || [];
    const entryKey = `${op.col}:${op.id}`;
    const filtered = existing.filter((x) => x.key !== entryKey);
    const next = [...filtered, { ...op, key: entryKey, at: new Date().toISOString() }];
    await idbSet(k, next);
    setPendingSyncCount(next.length);
  }, []);

  const flushSyncQueue = useCallback(async (uid: string) => {
    if (!navigator.onLine) return 0;
    const k = queueKey(uid);
    const existing = (await idbGet<PendingSyncOp[]>(k)) || [];
    if (existing.length === 0) {
      setPendingSyncCount(0);
      return 0;
    }
    const remaining: PendingSyncOp[] = [];
    let flushed = 0;
    for (const op of existing) {
      try {
        if (op.op === 'upsert' && op.record) {
          await setDoc(doc(db, op.col, op.id), { ...op.record, ownerId: uid });
        } else if (op.op === 'delete') {
          await deleteDoc(doc(db, op.col, op.id));
        }
        flushed++;
      } catch {
        remaining.push(op);
      }
    }
    await idbSet(k, remaining);
    setPendingSyncCount(remaining.length);
    return flushed;
  }, []);

  const saveSnapshot = useCallback(async (uid: string, nextSettings: WorkspaceSettings, nextData: WorkspaceDataState, label = 'Auto-save', force = false) => {
    const k = snapshotsKey(uid);
    const existing = (await idbGet<StoredAutoSnapshot[]>(k)) || [];
    const nowMs = Date.now();
    const lastMs = existing[0] ? new Date(existing[0].savedAt).getTime() : 0;
    if (!force && existing.length > 0 && nowMs - lastMs < 90_000) {
      return;
    }
    const totalRecords = countTotalRecords(nextData);
    if (!force && totalRecords === 0) return;
    const snap: StoredAutoSnapshot = {
      id: makeId('snap'),
      savedAt: new Date().toISOString(),
      totalRecords,
      label,
      settings: nextSettings,
      data: nextData,
    };
    const nextList = [snap, ...existing].slice(0, 5);
    await idbSet(k, nextList);
    setAutoSnapshots(nextList.map(({ id, savedAt, totalRecords: tr, label: lbl }) => ({ id, savedAt, totalRecords: tr, label: lbl })));
  }, []);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Check if local browser holds offline drafts when signed in
  useEffect(() => {
    idbGet<WorkspaceDataState>(cacheKeyData('local')).then((ld) => {
      setLocalDraftCount(ld ? countTotalRecords({ ...EMPTY_DATA, ...ld }) : 0);
    });
  }, [user, data]);

  const fetchCloudData = useCallback(async (uid: string) => {
    setSyncStatus('syncing');
    try {
      // Always flush queued offline edits FIRST so local work is never overwritten
      const flushed = await flushSyncQueue(uid);
      if (flushed > 0) {
        showToast(`Synced ${flushed} offline change(s) safely to cloud.`, 'success');
      }

      const cachedSnaps = (await idbGet<StoredAutoSnapshot[]>(snapshotsKey(uid))) || [];
      setAutoSnapshots(cachedSnaps.map(({ id, savedAt, totalRecords, label }) => ({ id, savedAt, totalRecords, label })));

      const settingsSnap = await getDoc(doc(db, 'users', uid));
      if (settingsSnap.exists()) {
        const loadedSettings = { ...DEFAULT_SETTINGS(uid), ...(settingsSnap.data() as WorkspaceSettings), ownerId: uid };
        setSettings(loadedSettings);
        await idbSet(cacheKeySettings(uid), loadedSettings);
      } else {
        const localSaved = await idbGet<WorkspaceSettings>(cacheKeySettings('local'));
        const nextSettings: WorkspaceSettings = {
          ...(localSaved || DEFAULT_SETTINGS(uid)),
          ownerId: uid,
          updatedAt: new Date().toISOString(),
        };
        setSettings(nextSettings);
      }

      const nextData: WorkspaceDataState = { ...EMPTY_DATA };
      await Promise.all(
        SYNCED_COLLECTIONS.map(async (colName) => {
          try {
            const q = query(collection(db, colName), where('ownerId', '==', uid), limit(200));
            const snap = await getDocs(q);
            (nextData as unknown as Record<string, unknown[]>)[colName] = snap.docs.map((d) => ({
              ...(d.data() as Record<string, unknown>),
              id: d.id,
            }));
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, colName);
          }
        })
      );

      // Keep any still-pending local ops overlaid so they stay visible until cloud succeeds
      const stillPending = (await idbGet<PendingSyncOp[]>(queueKey(uid))) || [];
      setPendingSyncCount(stillPending.length);
      for (const op of stillPending) {
        const list = (nextData[op.col] as unknown as Array<{ id: string }>) || [];
        if (op.op === 'upsert' && op.record) {
          const exists = list.some((x) => x.id === op.id);
          (nextData as unknown as Record<string, unknown[]>)[op.col] = exists
            ? list.map((x) => (x.id === op.id ? op.record : x))
            : [op.record, ...list];
        } else if (op.op === 'delete') {
          (nextData as unknown as Record<string, unknown[]>)[op.col] = list.filter((x) => x.id !== op.id);
        }
      }

      setData(nextData);
      await idbSet(cacheKeyData(uid), nextData);
      setLastSavedAt(new Date().toISOString());
      setSyncStatus(stillPending.length > 0 ? 'error' : 'synced');
    } catch (error) {
      console.error('Cloud sync failed, falling back to IndexedDB:', error);
      const cached = await idbGet<WorkspaceDataState>(cacheKeyData(uid));
      if (cached) setData({ ...EMPTY_DATA, ...cached });
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
    }
  }, [flushSyncQueue, showToast]);

  // Auth listener & initial local hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        if (navigator.onLine) {
          await fetchCloudData(nextUser.uid);
        } else {
          const cachedSettings = await idbGet<WorkspaceSettings>(cacheKeySettings(nextUser.uid));
          const cachedData = await idbGet<WorkspaceDataState>(cacheKeyData(nextUser.uid));
          if (cachedSettings) setSettings(cachedSettings);
          if (cachedData) setData({ ...EMPTY_DATA, ...cachedData });
          setSyncStatus('offline');
        }
      } else {
        const localSettings = await idbGet<WorkspaceSettings>(cacheKeySettings('local'));
        const localData = await idbGet<WorkspaceDataState>(cacheKeyData('local'));
        const localSnaps = (await idbGet<StoredAutoSnapshot[]>(snapshotsKey('local'))) || [];
        setAutoSnapshots(localSnaps.map(({ id, savedAt, totalRecords, label }) => ({ id, savedAt, totalRecords, label })));
        setPendingSyncCount(0);
        if (localSettings) {
          setSettings({ ...DEFAULT_SETTINGS('local'), ...localSettings });
        } else {
          setSettings(DEFAULT_SETTINGS('local'));
        }
        if (localData) {
          setData({ ...EMPTY_DATA, ...localData });
          setLastSavedAt(new Date().toISOString());
        } else {
          setData(EMPTY_DATA);
        }
        setSyncStatus('local');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [fetchCloudData]);

  // Update sync status on connectivity change
  useEffect(() => {
    if (!authReady) return;
    if (!isOnline) {
      setSyncStatus('offline');
    } else if (user) {
      fetchCloudData(user.uid);
    } else {
      setSyncStatus('local');
    }
  }, [isOnline, user, authReady, fetchCloudData]);

  const ownerKey = user?.uid || 'local';

  const updateSettings = useCallback(
    async (partial: Partial<WorkspaceSettings>) => {
      const next: WorkspaceSettings = {
        ...settings,
        ...partial,
        ownerId: ownerKey,
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      await idbSet(cacheKeySettings(ownerKey), next);
      if (user && navigator.onLine) {
        try {
          await setDoc(doc(db, 'users', user.uid), next);
        } catch (err) {
          showToast('Saved locally; cloud settings sync failed.', 'error');
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    },
    [settings, ownerKey, user, showToast]
  );

  const resetSettings = useCallback(async () => {
    const fresh = DEFAULT_SETTINGS(ownerKey);
    setSettings(fresh);
    await idbSet(cacheKeySettings(ownerKey), fresh);
    if (user && navigator.onLine) {
      await setDoc(doc(db, 'users', user.uid), fresh).catch(() => undefined);
    }
    showToast('Branding and preferences restored to defaults.', 'success');
  }, [ownerKey, user, showToast]);

  const upsertItem = useCallback(
    async <T extends { id: string; ownerId?: string }>(col: CollectionName, item: T) => {
      const now = new Date().toISOString();
      const record = {
        ...item,
        ownerId: ownerKey,
        updatedAt: now,
        createdAt: (item as unknown as { createdAt?: string }).createdAt || now,
      };
      let nextStateSnapshot: WorkspaceDataState | null = null;
      setData((prev) => {
        const list = (prev[col] as unknown as Array<{ id: string }>) || [];
        const exists = list.some((x) => x.id === record.id);
        const updatedList = exists ? list.map((x) => (x.id === record.id ? record : x)) : [record, ...list];
        const next = { ...prev, [col]: updatedList };
        nextStateSnapshot = next;
        return next;
      });
      if (nextStateSnapshot) {
        await idbSet(cacheKeyData(ownerKey), nextStateSnapshot);
        setLastSavedAt(now);
        saveSnapshot(ownerKey, settings, nextStateSnapshot, 'Auto-save').catch(() => undefined);
      }
      if (user) {
        if (navigator.onLine) {
          try {
            await setDoc(doc(db, col, record.id), record);
            setSyncStatus('synced');
          } catch (err) {
            await enqueueSyncOp(user.uid, { col, id: record.id, op: 'upsert', record: record as unknown as Record<string, unknown> });
            setSyncStatus('error');
            showToast(`Saved safely locally & queued for cloud retry (${col}).`, 'info');
            handleFirestoreError(err, OperationType.WRITE, `${col}/${record.id}`);
          }
        } else {
          await enqueueSyncOp(user.uid, { col, id: record.id, op: 'upsert', record: record as unknown as Record<string, unknown> });
          setSyncStatus('offline');
        }
      }
    },
    [ownerKey, user, settings, showToast, enqueueSyncOp, saveSnapshot]
  );

  const removeItem = useCallback(
    async (col: CollectionName, id: string) => {
      const now = new Date().toISOString();
      let nextStateSnapshot: WorkspaceDataState | null = null;
      setData((prev) => {
        const list = (prev[col] as unknown as Array<{ id: string }>) || [];
        const next = { ...prev, [col]: list.filter((x) => x.id !== id) };
        nextStateSnapshot = next;
        return next;
      });
      if (nextStateSnapshot) {
        await idbSet(cacheKeyData(ownerKey), nextStateSnapshot);
        setLastSavedAt(now);
        saveSnapshot(ownerKey, settings, nextStateSnapshot, 'Before/after delete').catch(() => undefined);
      }
      if (user) {
        if (navigator.onLine) {
          try {
            await deleteDoc(doc(db, col, id));
          } catch (err) {
            await enqueueSyncOp(user.uid, { col, id, op: 'delete' });
            handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
          }
        } else {
          await enqueueSyncOp(user.uid, { col, id, op: 'delete' });
        }
      }
    },
    [ownerKey, user, settings, enqueueSyncOp, saveSnapshot]
  );

  const createManualSnapshot = useCallback(
    async (label = 'Manual checkpoint') => {
      await saveSnapshot(ownerKey, settings, data, label, true);
      showToast('Recovery snapshot saved safely in browser storage.', 'success');
    },
    [ownerKey, settings, data, saveSnapshot, showToast]
  );

  const restoreAutoSnapshot = useCallback(
    async (snapshotId: string) => {
      const list = (await idbGet<StoredAutoSnapshot[]>(snapshotsKey(ownerKey))) || [];
      const target = list.find((s) => s.id === snapshotId);
      if (!target) {
        showToast('Snapshot not found.', 'error');
        return false;
      }
      const mergedData = { ...EMPTY_DATA, ...target.data };
      setData(mergedData);
      setSettings({ ...DEFAULT_SETTINGS(ownerKey), ...target.settings, ownerId: ownerKey });
      await idbSet(cacheKeyData(ownerKey), mergedData);
      await idbSet(cacheKeySettings(ownerKey), { ...DEFAULT_SETTINGS(ownerKey), ...target.settings, ownerId: ownerKey });
      setLastSavedAt(new Date().toISOString());
      if (user) {
        for (const col of SYNCED_COLLECTIONS) {
          const items = (mergedData[col] as unknown as Array<{ id: string }>) || [];
          for (const item of items.slice(0, 100)) {
            await enqueueSyncOp(user.uid, { col, id: item.id, op: 'upsert', record: { ...item, ownerId: user.uid } });
          }
        }
        if (navigator.onLine) await flushSyncQueue(user.uid);
      }
      showToast(`Restored snapshot from ${new Date(target.savedAt).toLocaleString()}.`, 'success');
      return true;
    },
    [ownerKey, user, showToast, enqueueSyncOp, flushSyncQueue]
  );

  const migrateLocalToCloud = useCallback(async () => {
    if (!user) return 0;
    const localData = await idbGet<WorkspaceDataState>(cacheKeyData('local'));
    if (!localData) return 0;
    let count = 0;
    for (const col of SYNCED_COLLECTIONS) {
      const items = (localData[col] as unknown as Array<{ id: string }>) || [];
      for (const item of items) {
        if (item && typeof item.id === 'string') {
          await upsertItem(col, { ...item, ownerId: user.uid });
          count++;
        }
      }
    }
    showToast(`Copied ${count} local record(s) into your Google cloud account.`, 'success');
    return count;
  }, [user, upsertItem, showToast]);

  const logAudit = useCallback(
    async (action: string, module: string, detail: string) => {
      const actor = settings.hideRealName
        ? settings.nickname || 'Workspace Owner'
        : settings.displayName || user?.displayName || 'Workspace Owner';
      const entry: AuditLogEntry = {
        id: makeId('aud'),
        ownerId: ownerKey,
        actor,
        action,
        module,
        detail: detail.slice(0, 300),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await upsertItem('auditLogs', entry).catch(() => undefined);
    },
    [settings.hideRealName, settings.nickname, settings.displayName, user?.displayName, ownerKey, upsertItem]
  );

  const pushNotification = useCallback(
    async (title: string, message: string, category: NotificationItem['category']) => {
      if (!settings.notificationsEnabled) return;
      const item: NotificationItem = {
        id: makeId('ntf'),
        ownerId: ownerKey,
        title,
        message,
        category,
        read: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await upsertItem('notifications', item).catch(() => undefined);
    },
    [settings.notificationsEnabled, ownerKey, upsertItem]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = data.notifications.filter((n) => !n.read);
    for (const n of unread) {
      await upsertItem('notifications', { ...n, read: true }).catch(() => undefined);
    }
  }, [data.notifications, upsertItem]);

  const loadSampleData = useCallback(async () => {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const sampleComplaints: Complaint[] = [
      {
        id: makeId('cmp'),
        ownerId: ownerKey,
        complaintNumber: 'CMP-2026-1001',
        customerName: 'Bilal Ahmed',
        customerContact: '0300-5550192',
        accountRef: 'REF-88412',
        bankName: 'Sample National Bank',
        category: 'ATM / Card Deduction',
        description: 'Cash was not dispensed at Branch ATM #44, yet PKR 25,000 was debited from the account. Customer holds the printed receipt.',
        complaintDate: today,
        priority: 'High',
        status: 'Under Review',
        department: 'Digital Banking Operations',
        attachments: ['atm-slip-scan.jpg'],
        notes: [{ id: makeId('note'), text: 'Initial slip verified; awaiting ATM journal reconciliation.', author: 'Officer', createdAt: now }],
        history: [{ at: now, action: 'Complaint registered as sample record', by: 'Workspace' }],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('cmp'),
        ownerId: ownerKey,
        complaintNumber: 'CMP-2026-1002',
        customerName: 'Sana Tariq',
        customerContact: '0321-5550148',
        accountRef: 'REF-77204',
        bankName: 'Sample Commercial Bank',
        category: 'Mobile Banking Transfer',
        description: 'Interbank funds transfer remained pending after maintenance window; recipient confirms amount not credited.',
        complaintDate: today,
        priority: 'Medium',
        status: 'Pending',
        department: 'Digital Channels',
        attachments: [],
        notes: [],
        history: [{ at: now, action: 'Complaint registered as sample record', by: 'Workspace' }],
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleTasks: TaskItem[] = [
      {
        id: makeId('tsk'),
        ownerId: ownerKey,
        title: 'Review pending banking complaints & missing documents',
        description: 'Verify supporting receipts before escalation deadline.',
        department: 'Banking',
        priority: 'High',
        status: 'Todo',
        dueDate: today,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('tsk'),
        ownerId: ownerKey,
        title: 'Finalize monthly fee collection summary',
        department: 'Education',
        priority: 'Medium',
        status: 'In Progress',
        dueDate: today,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('tsk'),
        ownerId: ownerKey,
        title: 'Publish team meeting agenda for Monday briefing',
        department: 'Corporate',
        priority: 'Low',
        status: 'Completed',
        dueDate: today,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleStudents: StudentRecord[] = [
      {
        id: makeId('stu'),
        ownerId: ownerKey,
        rollNo: 'STU-2026-01',
        name: 'Ayesha Malik',
        className: 'Grade 10 - Science',
        guardianName: 'Kamran Malik',
        guardianContact: '0311-5550101',
        feeStatus: 'Paid',
        feeAmount: 8500,
        feePaid: 8500,
        attendanceToday: 'Present',
        attendanceRate: 96,
        averageGrade: 'A',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('stu'),
        ownerId: ownerKey,
        rollNo: 'STU-2026-02',
        name: 'Hamza Raza',
        className: 'Grade 9 - Computer',
        guardianName: 'Salman Raza',
        guardianContact: '0333-5550122',
        feeStatus: 'Pending',
        feeAmount: 7800,
        feePaid: 3000,
        attendanceToday: 'Present',
        attendanceRate: 91,
        averageGrade: 'B+',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleEmployees: EmployeeRecord[] = [
      {
        id: makeId('emp'),
        ownerId: ownerKey,
        empCode: 'EMP-101',
        name: 'Nadia Hussain',
        roleTitle: 'Operations Coordinator',
        department: 'Administration',
        email: 'nadia@example-office.org',
        attendanceStatus: 'Present',
        baseSalary: 95000,
        allowances: 15000,
        deductions: 5000,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('emp'),
        ownerId: ownerKey,
        empCode: 'EMP-102',
        name: 'Usman Farooq',
        roleTitle: 'Support Officer',
        department: 'Customer Support',
        email: 'usman@example-office.org',
        attendanceStatus: 'Remote',
        baseSalary: 78000,
        allowances: 10000,
        deductions: 3500,
        leaveRequest: { reason: 'Family commitment', dates: 'Next Friday', status: 'Pending' },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleTx: TransactionRecord[] = [
      {
        id: makeId('tx'),
        ownerId: ownerKey,
        reference: 'INV-2026-014',
        type: 'Income',
        category: 'Service Retainer',
        description: 'Monthly workspace administration retainer',
        amount: 145000,
        date: today,
        paymentStatus: 'Paid',
        partyName: 'Sample Client Group',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('tx'),
        ownerId: ownerKey,
        reference: 'EXP-2026-009',
        type: 'Expense',
        category: 'Utilities & Internet',
        description: 'Fiber internet and office electricity bill',
        amount: 28500,
        date: today,
        paymentStatus: 'Paid',
        partyName: 'City Utilities',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleWorkflow: WorkflowRecord = {
      id: makeId('wf'),
      ownerId: ownerKey,
      name: 'New Banking Complaint Triage',
      description: 'Automatically classifies high-priority complaints and requests officer approval before escalation.',
      enabled: true,
      schedule: 'On new complaint',
      steps: [
        { id: makeId('s'), type: 'trigger', label: 'Trigger: New Complaint Logged', config: 'banking.complaint.created' },
        { id: makeId('s'), type: 'condition', label: 'Condition: Priority is High or Critical', config: 'priority IN [High, Critical]' },
        { id: makeId('s'), type: 'action', label: 'Action: Draft AI Acknowledgement', config: 'aryan.ai.generateDraft' },
        { id: makeId('s'), type: 'approval', label: 'Approval: Officer Review Required', config: 'role:Manager' },
      ],
      executions: [],
      createdAt: now,
      updatedAt: now,
    };

    const sampleClerk: ClerkRecord[] = [
      {
        id: makeId('clk'),
        ownerId: ownerKey,
        diaryNo: 'UNI-DR-2026-101',
        type: 'Bonafide / NOC',
        applicantName: 'Zainab Ali (BS-CS 6th)',
        department: 'Computer Science Registry',
        subject: 'Request for Bonafide & Internship NOC',
        details: 'Student needs an official bonafide enrollment letter and NOC for a 2-month summer software internship.',
        date: today,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('clk'),
        ownerId: ownerKey,
        diaryNo: 'UNI-DR-2026-102',
        type: 'Incoming Letter',
        applicantName: 'Examination Controller Office',
        department: 'Administration',
        subject: 'Spring Semester Schedule Notification',
        details: 'Circular regarding submission of finalized attendance sheets and internal assessment marks prior to exams.',
        date: today,
        status: 'Received',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleProducts: ShopProduct[] = [
      {
        id: makeId('prd'),
        ownerId: ownerKey,
        sku: 'SKU-101',
        name: 'A4 Printing Paper Ream (500 Sheets)',
        category: 'Stationery',
        costPrice: 1150,
        salePrice: 1450,
        stock: 28,
        minStock: 10,
        unit: 'Ream',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('prd'),
        ownerId: ownerKey,
        sku: 'SKU-102',
        name: 'USB-C Fast Charger 45W',
        category: 'Electronics',
        costPrice: 1800,
        salePrice: 2500,
        stock: 4,
        minStock: 6,
        unit: 'Pcs',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleProperties: PropertyRecord[] = [
      {
        id: makeId('prop'),
        ownerId: ownerKey,
        code: 'RE-2026-01',
        title: 'Corner Residential Plot — Sector B',
        propertyType: 'Plot',
        areaSize: '10 Marla',
        location: 'Model Town Phase 2',
        sellerName: 'Tariq Mehmood',
        buyerName: 'Imran Qureshi',
        demandPrice: 8500000,
        paidAmount: 500000,
        commissionPct: 2,
        status: 'Booked',
        notes: 'Token received; balance payable within 60 days upon registry.',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleRevenue: RevenueRecord[] = [
      {
        id: makeId('rev'),
        ownerId: ownerKey,
        refNo: 'REV-KH-2026-44',
        recordType: 'Mutation / Intiqal',
        ownerName: 'Rashid Khan',
        location: 'Mauza Central, Ward 3',
        areaOrUnit: '4 Kanal',
        assessedAmount: 42000,
        collectedAmount: 42000,
        date: today,
        status: 'Paid',
        notes: 'Receipt verified against local ledger book.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: makeId('rev'),
        ownerId: ownerKey,
        refNo: 'TAX-2026-089',
        recordType: 'Property Tax',
        ownerName: 'Faisal Enterprises',
        location: 'Commercial Market Block C',
        areaOrUnit: 'Shop #14',
        assessedAmount: 65000,
        collectedAmount: 20000,
        date: today,
        status: 'Under Verification',
        notes: 'Partial installment received; reminder notice pending.',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const sampleFindings: AuditFinding[] = [
      {
        id: makeId('af'),
        ownerId: ownerKey,
        auditRef: 'AUD-2026-01',
        department: 'Store & Procurement',
        title: 'Missing signed receiving slip on 2 purchase invoices',
        category: 'Documentation',
        severity: 'High',
        financialImpact: 38500,
        description: 'Two stationery purchase bills lacked counter-signatures from the store officer confirming physical quantity.',
        recommendation: 'Attach signed GRN (Goods Received Note) before approving vendor disbursements.',
        status: 'Open',
        date: today,
        createdAt: now,
        updatedAt: now,
      },
    ];

    for (const c of sampleComplaints) await upsertItem('complaints', c);
    for (const t of sampleTasks) await upsertItem('tasks', t);
    for (const s of sampleStudents) await upsertItem('students', s);
    for (const e of sampleEmployees) await upsertItem('employees', e);
    for (const tx of sampleTx) await upsertItem('transactions', tx);
    for (const ck of sampleClerk) await upsertItem('clerkRecords', ck);
    for (const p of sampleProducts) await upsertItem('shopProducts', p);
    for (const pr of sampleProperties) await upsertItem('properties', pr);
    for (const rv of sampleRevenue) await upsertItem('revenueRecords', rv);
    for (const af of sampleFindings) await upsertItem('auditFindings', af);
    await upsertItem('workflows', sampleWorkflow);
    await pushNotification('Sample data loaded', 'Editable sample records added across banking, university clerk, shop, real estate, revenue, and audit modules.', 'System');
    await logAudit('Loaded sample data', 'Workspace', 'Added starter sample records across all universal office modules.');
    showToast('Sample records loaded across all departments.', 'success');
  }, [ownerKey, upsertItem, pushNotification, logAudit, showToast]);

  const exportFullBackup = useCallback(() => {
    return JSON.stringify({ exportedAt: new Date().toISOString(), app: "Areeshaa'S WorKspacE", settings, data }, null, 2);
  }, [settings, data]);

  const importFullBackup = useCallback(
    async (json: string): Promise<{ ok: boolean; count: number; message: string }> => {
      try {
        const parsed = JSON.parse(json) as { settings?: Partial<WorkspaceSettings>; data?: Partial<WorkspaceDataState> };
        let count = 0;
        if (parsed.settings) {
          await updateSettings(parsed.settings);
        }
        if (parsed.data) {
          for (const col of SYNCED_COLLECTIONS) {
            const arr = parsed.data[col];
            if (Array.isArray(arr)) {
              for (const item of arr.slice(0, 100)) {
                if (item && typeof item === 'object' && typeof (item as { id?: string }).id === 'string') {
                  await upsertItem(col, item as { id: string });
                  count++;
                }
              }
            }
          }
        }
        showToast(`Imported ${count} records from backup.`, 'success');
        return { ok: true, count, message: `Imported ${count} records.` };
      } catch {
        return { ok: false, count: 0, message: 'Invalid backup JSON file.' };
      }
    },
    [updateSettings, upsertItem, showToast]
  );

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google. Syncing cloud workspace...', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Sign-in cancelled or failed.', 'error');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutAccount();
    showToast('Signed out. Switched to local offline mode.', 'info');
  }, [showToast]);

  const allAgents = [...SYSTEM_AGENTS, ...data.aiAgents];

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authReady,
        isOnline,
        syncStatus,
        activeModule,
        setActiveModule,
        settings,
        updateSettings,
        resetSettings,
        data,
        allAgents,
        signIn,
        signOut,
        upsertItem,
        removeItem,
        logAudit,
        pushNotification,
        markAllNotificationsRead,
        loadSampleData,
        exportFullBackup,
        importFullBackup,
        toast,
        showToast,
        commandOpen,
        setCommandOpen,
        refreshCloud: async () => {
          if (user && navigator.onLine) await fetchCloudData(user.uid);
        },
        lastSavedAt,
        pendingSyncCount,
        localDraftCount,
        autoSnapshots,
        createManualSnapshot,
        restoreAutoSnapshot,
        migrateLocalToCloud,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
};
