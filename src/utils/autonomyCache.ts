import type {
  Checkpoint,
  Blocker,
  OverrideDirective,
  PatternDocument,
  EscalationEvent,
  RecoveryStrategy,
  AuditEvent
} from '../types/autonomy';

const DB_NAME = 'agent-orchestrator-autonomy';
const DB_VERSION = 4;
const STORE_CHECKPOINTS = 'checkpoints';
const STORE_BLOCKERS = 'blockers';
const STORE_OVERRIDES = 'overrides';
const STORE_PATTERNS = 'patterns';
const STORE_ESCALATIONS = 'escalations';
const STORE_RECOVERY = 'recoveryStrategies';
const STORE_AUDIT = 'auditEvents';

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_CHECKPOINTS)) {
          const store = db.createObjectStore(STORE_CHECKPOINTS, { keyPath: 'taskId' });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('lastUpdated', 'metadata.lastUpdated', { unique: false });
          store.createIndex('confidence', 'confidence', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_BLOCKERS)) {
          const store = db.createObjectStore(STORE_BLOCKERS, { keyPath: 'blockerId' });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('severity', 'severity', { unique: false });
          store.createIndex('detectedAt', 'detectedAt', { unique: false });
          store.createIndex('taskId', 'taskId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_OVERRIDES)) {
          const store = db.createObjectStore(STORE_OVERRIDES, { keyPath: 'taskId' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_PATTERNS)) {
          const store = db.createObjectStore(STORE_PATTERNS, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('successRate', 'metadata.successRate', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_ESCALATIONS)) {
          const store = db.createObjectStore(STORE_ESCALATIONS, { keyPath: 'escalationId' });
          store.createIndex('severity', 'severity', { unique: false });
          store.createIndex('detectedAt', 'detectedAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_RECOVERY)) {
          const store = db.createObjectStore(STORE_RECOVERY, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_AUDIT)) {
          const store = db.createObjectStore(STORE_AUDIT, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('type', 'type', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
  }
  return dbPromise;
}

function clearAndPutAll<T>(store: IDBObjectStore, items: T[]): void {
  store.clear();
  items.forEach(item => store.put(item));
}

function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function syncAutonomyCache(state: {
  checkpoints?: Checkpoint[];
  blockers?: Blocker[];
  overrides?: OverrideDirective[];
  patterns?: PatternDocument[];
  escalations?: EscalationEvent[];
  recoveryStrategies?: RecoveryStrategy[];
  auditEvents?: AuditEvent[];
}): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDb();
  const stores: string[] = [];
  if (state.checkpoints) stores.push(STORE_CHECKPOINTS);
  if (state.blockers) stores.push(STORE_BLOCKERS);
  if (state.overrides) stores.push(STORE_OVERRIDES);
  if (state.patterns) stores.push(STORE_PATTERNS);
  if (state.escalations) stores.push(STORE_ESCALATIONS);
  if (state.recoveryStrategies) stores.push(STORE_RECOVERY);
  if (state.auditEvents) stores.push(STORE_AUDIT);
  if (stores.length === 0) return;

  const tx = db.transaction(stores, 'readwrite');
  if (state.checkpoints) {
    clearAndPutAll(tx.objectStore(STORE_CHECKPOINTS), state.checkpoints);
  }
  if (state.blockers) {
    clearAndPutAll(tx.objectStore(STORE_BLOCKERS), state.blockers);
  }
  if (state.overrides) {
    clearAndPutAll(tx.objectStore(STORE_OVERRIDES), state.overrides);
  }
  if (state.patterns) {
    clearAndPutAll(tx.objectStore(STORE_PATTERNS), state.patterns);
  }
  if (state.escalations) {
    clearAndPutAll(tx.objectStore(STORE_ESCALATIONS), state.escalations);
  }
  if (state.recoveryStrategies) {
    clearAndPutAll(tx.objectStore(STORE_RECOVERY), state.recoveryStrategies);
  }
  if (state.auditEvents) {
    clearAndPutAll(tx.objectStore(STORE_AUDIT), state.auditEvents);
  }

  await transactionComplete(tx);
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
  });
}

export async function getCachedAutonomyState(): Promise<{
  checkpoints: Checkpoint[];
  blockers: Blocker[];
  overrides: OverrideDirective[];
  patterns: PatternDocument[];
  escalations: EscalationEvent[];
  recoveryStrategies: RecoveryStrategy[];
  auditEvents: AuditEvent[];
}> {
  const [checkpoints, blockers, overrides, patterns, escalations, recoveryStrategies, auditEvents] = await Promise.all([
    getAllFromStore<Checkpoint>(STORE_CHECKPOINTS),
    getAllFromStore<Blocker>(STORE_BLOCKERS),
    getAllFromStore<OverrideDirective>(STORE_OVERRIDES),
    getAllFromStore<PatternDocument>(STORE_PATTERNS),
    getAllFromStore<EscalationEvent>(STORE_ESCALATIONS),
    getAllFromStore<RecoveryStrategy>(STORE_RECOVERY),
    getAllFromStore<AuditEvent>(STORE_AUDIT),
  ]);

  return { checkpoints, blockers, overrides, patterns, escalations, recoveryStrategies, auditEvents };
}
