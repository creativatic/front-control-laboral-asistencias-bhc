import { Injectable } from '@angular/core';

export interface OfflineCheckInItem {
  id?: number;
  magicToken: string;
  payload: any;
  queuedAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class VerticalStorageService {
  private readonly DB_NAME = 'bhc_vertical_db';
  private readonly DB_VERSION = 1;
  private readonly PREFIX = 'bhc_vertical_';

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB no disponible'));
        return;
      }
      const req = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
        if (!db.objectStoreNames.contains('offline_queue')) {
          db.createObjectStore('offline_queue', { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Identificación Persistente de Dispositivo (bhc_vertical_device_id) en localStorage + IndexedDB.
   */
  async getOrCreateDeviceId(): Promise<string> {
    const key = `${this.PREFIX}device_id`;
    let deviceId = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;

    if (!deviceId) {
      try {
        deviceId = await this.kvGet<string>(key);
      } catch {
        deviceId = null;
      }
    }

    if (!deviceId) {
      deviceId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `bhc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, deviceId);
    }
    try {
      await this.kvSet(key, deviceId);
    } catch {}

    return deviceId;
  }

  setAuthSession(token: string, user: any): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${this.PREFIX}token`, token);
    localStorage.setItem(`${this.PREFIX}user`, JSON.stringify(user));
  }

  getAuthToken(): string | null {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(`${this.PREFIX}token`) : null;
  }

  getAuthUser(): any | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${this.PREFIX}user`);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  clearAuthSession(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(`${this.PREFIX}token`);
    localStorage.removeItem(`${this.PREFIX}user`);
  }

  async saveSessionCache(token: string, data: any): Promise<void> {
    try {
      await this.kvSet(`${this.PREFIX}session_${token}`, data);
    } catch {}
  }

  async getSessionCache(token: string): Promise<any | null> {
    try {
      return await this.kvGet(`${this.PREFIX}session_${token}`);
    } catch {
      return null;
    }
  }

  async enqueueOfflineCheckIn(item: OfflineCheckInItem): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('offline_queue', 'readwrite');
      tx.objectStore('offline_queue').add(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getOfflineQueue(): Promise<OfflineCheckInItem[]> {
    try {
      const db = await this.openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('offline_queue', 'readonly');
        const req = tx.objectStore('offline_queue').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async removeOfflineItem(id: number): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('offline_queue', 'readwrite');
      tx.objectStore('offline_queue').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async kvGet<T>(key: string): Promise<T | null> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  private async kvSet(key: string, value: any): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
