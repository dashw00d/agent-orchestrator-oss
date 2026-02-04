/**
 * Service Worker registration and management utilities
 */

export interface ServiceWorkerStatus {
  registered: boolean;
  updateAvailable: boolean;
  offline: boolean;
  error: string | null;
}

type StatusCallback = (status: ServiceWorkerStatus) => void;

class ServiceWorkerManager {
  private registration: ServiceWorkerRegistration | null = null;
  private statusCallbacks: Set<StatusCallback> = new Set();
  private status: ServiceWorkerStatus = {
    registered: false,
    updateAvailable: false,
    offline: !navigator.onLine,
    error: null,
  };

  constructor() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.updateStatus({ offline: false });
    });

    window.addEventListener('offline', () => {
      this.updateStatus({ offline: true });
    });
  }

  /**
   * Register the service worker
   */
  async register(): Promise<void> {
    // Check if service workers are supported
    if (!('serviceWorker' in navigator)) {
      console.warn('[SW Manager] Service workers not supported in this browser');
      this.updateStatus({ error: 'Service workers not supported' });
      return;
    }

    try {
      // Register service worker
      this.registration = await navigator.serviceWorker.register('/service-worker.js', {
        scope: '/',
      });

      this.updateStatus({ registered: true, error: null });

      // Check for updates on page load
      this.registration.update();

      // Listen for updates
      this.registration.addEventListener('updatefound', () => {
        const newWorker = this.registration?.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.updateStatus({ updateAvailable: true });
          }
        });
      });

      // Listen for controlling service worker changes
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });

      // Listen for messages from service worker
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'CACHE_CLEARED') {
        }
      });

    } catch (error) {
      console.error('[SW Manager] Service worker registration failed:', error);
      this.updateStatus({ error: String(error) });
    }
  }

  /**
   * Update to the new service worker version
   */
  async update(): Promise<void> {
    if (!this.registration) {
      console.warn('[SW Manager] No service worker registered');
      return;
    }

    const newWorker = this.registration.waiting;
    if (!newWorker) {
      console.warn('[SW Manager] No waiting service worker');
      return;
    }

    // Tell the service worker to skip waiting
    newWorker.postMessage({ type: 'SKIP_WAITING' });
    this.updateStatus({ updateAvailable: false });
  }

  /**
   * Unregister the service worker
   */
  async unregister(): Promise<void> {
    if (!this.registration) {
      return;
    }

    try {
      await this.registration.unregister();
      this.updateStatus({ registered: false, updateAvailable: false });
      this.registration = null;
    } catch (error) {
      console.error('[SW Manager] Failed to unregister service worker:', error);
    }
  }

  /**
   * Clear all caches
   */
  async clearCache(): Promise<void> {
    if (!this.registration || !this.registration.active) {
      console.warn('[SW Manager] No active service worker to clear cache');
      return;
    }

    // Send message to service worker to clear cache
    this.registration.active.postMessage({ type: 'CLEAR_CACHE' });
  }

  /**
   * Subscribe to status changes
   */
  onStatusChange(callback: StatusCallback): () => void {
    this.statusCallbacks.add(callback);
    
    // Immediately call with current status
    callback(this.status);

    // Return unsubscribe function
    return () => {
      this.statusCallbacks.delete(callback);
    };
  }

  /**
   * Get current status
   */
  getStatus(): ServiceWorkerStatus {
    return { ...this.status };
  }

  /**
   * Update status and notify callbacks
   */
  private updateStatus(updates: Partial<ServiceWorkerStatus>): void {
    this.status = { ...this.status, ...updates };
    this.statusCallbacks.forEach((callback) => callback(this.status));
  }
}

// Singleton instance
export const swManager = new ServiceWorkerManager();

/**
 * Register service worker (call once on app startup)
 */
export function registerServiceWorker(): void {
  if (import.meta.env.PROD) {
    swManager.register();
  } else {
  }
}
