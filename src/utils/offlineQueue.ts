/**
 * Offline Queue Manager
 * 
 * IndexedDB-backed queue for storing failed write operations.
 * Automatically retries when online. Supports optimistic updates.
 */

export interface QueuedOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  resource: string; // 'task', 'project', 'checkpoint', etc.
  path: string; // workspace file path
  data?: unknown; // payload for create/update
  timestamp: number;
  retries: number;
  lastError?: string;
  status: 'pending' | 'processing' | 'failed';
}

export interface QueueStats {
  pending: number;
  processing: number;
  failed: number;
  total: number;
}

const DB_NAME = 'agent-orchestrator-offline';
const DB_VERSION = 1;
const STORE_NAME = 'operations';
const MAX_RETRIES = 5;

let db: IDBDatabase | null = null;
let listeners: Set<(stats: QueueStats) => void> = new Set();

/**
 * Initialize IndexedDB
 */
async function initDB(): Promise<IDBDatabase> {
  if (db) return db;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;
      
      // Create object store if it doesn't exist
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('resource', 'resource', { unique: false });
      }
    };
  });
}

/**
 * Generate unique ID for operations
 */
function generateId(): string {
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Add operation to queue
 */
export async function enqueueOperation(
  type: QueuedOperation['type'],
  resource: string,
  path: string,
  data?: unknown
): Promise<string> {
  const database = await initDB();
  
  const operation: QueuedOperation = {
    id: generateId(),
    type,
    resource,
    path,
    data,
    timestamp: Date.now(),
    retries: 0,
    status: 'pending',
  };

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(operation);

    request.onsuccess = () => {
      notifyListeners();
      resolve(operation.id);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get all operations
 */
export async function listOperations(
  status?: QueuedOperation['status']
): Promise<QueuedOperation[]> {
  const database = await initDB();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    
    let request: IDBRequest;
    if (status) {
      const index = store.index('status');
      request = index.getAll(status);
    } else {
      request = store.getAll();
    }

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Update operation status
 */
export async function updateOperation(
  id: string,
  updates: Partial<QueuedOperation>
): Promise<void> {
  const database = await initDB();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const getRequest = store.get(id);

    getRequest.onsuccess = () => {
      const operation = getRequest.result;
      if (!operation) {
        reject(new Error(`Operation ${id} not found`));
        return;
      }

      const updated = { ...operation, ...updates };
      const putRequest = store.put(updated);

      putRequest.onsuccess = () => {
        notifyListeners();
        resolve();
      };
      putRequest.onerror = () => reject(putRequest.error);
    };

    getRequest.onerror = () => reject(getRequest.error);
  });
}

/**
 * Remove operation from queue
 */
export async function removeOperation(id: string): Promise<void> {
  const database = await initDB();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      notifyListeners();
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Clear all operations
 */
export async function clearQueue(): Promise<void> {
  const database = await initDB();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    request.onsuccess = () => {
      notifyListeners();
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get queue statistics
 */
export async function getQueueStats(): Promise<QueueStats> {
  const operations = await listOperations();
  
  return {
    pending: operations.filter(op => op.status === 'pending').length,
    processing: operations.filter(op => op.status === 'processing').length,
    failed: operations.filter(op => op.status === 'failed').length,
    total: operations.length,
  };
}

/**
 * Subscribe to queue changes
 */
export function subscribeToQueue(listener: (stats: QueueStats) => void): () => void {
  listeners.add(listener);
  
  // Send initial stats
  getQueueStats().then(listener).catch(console.error);
  
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Notify all listeners of queue changes
 */
async function notifyListeners(): Promise<void> {
  const stats = await getQueueStats();
  listeners.forEach(listener => {
    try {
      listener(stats);
    } catch (error) {
      console.error('Error in queue listener:', error);
    }
  });
}

/**
 * Process queued operations
 * Returns number of successful operations
 */
export async function processQueue(
  executor: (operation: QueuedOperation) => Promise<boolean>
): Promise<number> {
  const pending = await listOperations('pending');
  let successCount = 0;

  for (const operation of pending) {
    // Skip if max retries reached
    if (operation.retries >= MAX_RETRIES) {
      await updateOperation(operation.id, {
        status: 'failed',
        lastError: 'Max retries exceeded',
      });
      continue;
    }

    // Mark as processing
    await updateOperation(operation.id, {
      status: 'processing',
      retries: operation.retries + 1,
    });

    try {
      const success = await executor(operation);
      
      if (success) {
        await removeOperation(operation.id);
        successCount++;
      } else {
        // Failed but no exception - mark as pending for retry
        await updateOperation(operation.id, {
          status: 'pending',
          lastError: 'Execution returned false',
        });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Check if this is a permanent failure (4xx errors)
      const isPermanent = errorMessage.includes('404') || 
                          errorMessage.includes('403') || 
                          errorMessage.includes('400');

      if (isPermanent || operation.retries >= MAX_RETRIES - 1) {
        await updateOperation(operation.id, {
          status: 'failed',
          lastError: errorMessage,
        });
      } else {
        // Temporary failure - mark as pending for retry
        await updateOperation(operation.id, {
          status: 'pending',
          lastError: errorMessage,
        });
      }
    }
  }

  return successCount;
}

/**
 * Retry a failed operation
 */
export async function retryOperation(id: string): Promise<void> {
  await updateOperation(id, {
    status: 'pending',
    retries: 0,
    lastError: undefined,
  });
}

/**
 * Retry all failed operations
 */
export async function retryAllFailed(): Promise<void> {
  const failed = await listOperations('failed');
  
  for (const operation of failed) {
    await retryOperation(operation.id);
  }
}
