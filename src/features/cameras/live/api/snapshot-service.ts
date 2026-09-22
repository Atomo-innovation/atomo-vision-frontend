import {
  clearSnapshotsFromIDB,
  deleteSnapshotFromIDB,
  getAllSnapshotsFromIDB,
  putSnapshotToIDB,
} from './snapshot-idb';

export type CameraSnapshot = {
  id: string;
  cameraId: string;
  cameraName: string;
  room?: string;
  dataUrl: string;
  timestamp: string;
  createdAt: number;
  label?: string;
  confidence?: number;
};

const STORAGE_KEY = 'atomo_camera_snapshots';
const MAX_STORED_SNAPSHOTS = 60;

// In-memory cache for synchronous read access
let cachedSnapshots: CameraSnapshot[] = [];
let isHydratedFromIDB = false;

// Initialize cache synchronously from localStorage
if (typeof window !== 'undefined') {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedSnapshots = parsed;
      }
    }
  } catch {
    cachedSnapshots = [];
  }

  // Asynchronously hydrate and migrate from IndexedDB
  getAllSnapshotsFromIDB()
    .then((idbSnapshots) => {
      if (idbSnapshots.length > 0) {
        // Merge with existing, keeping unique IDs and newest first
        const map = new Map<string, CameraSnapshot>();
        for (const snap of idbSnapshots) {
          map.set(snap.id, snap);
        }
        for (const snap of cachedSnapshots) {
          if (!map.has(snap.id)) {
            map.set(snap.id, snap);
            // Migrate legacy localStorage snapshot to IndexedDB
            putSnapshotToIDB(snap).catch(() => {});
          }
        }
        cachedSnapshots = Array.from(map.values())
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, MAX_STORED_SNAPSHOTS);

        window.dispatchEvent(new CustomEvent('atomo-snapshot-updated'));
      } else if (cachedSnapshots.length > 0) {
        // Migrate existing localStorage snapshots to IndexedDB
        for (const snap of cachedSnapshots) {
          putSnapshotToIDB(snap).catch(() => {});
        }
      }
      isHydratedFromIDB = true;
    })
    .catch(() => {
      isHydratedFromIDB = true;
      // Ignore IDB errors (fallback to in-memory/localStorage)
    });
}

export function isSnapshotStorageHydrated(): boolean {
  return isHydratedFromIDB;
}

export function getStoredSnapshots(): CameraSnapshot[] {
  return cachedSnapshots;
}

export function saveCameraSnapshot(
  snapshot: Omit<CameraSnapshot, 'id' | 'createdAt' | 'timestamp'> & {
    id?: string;
    timestamp?: string;
  },
): CameraSnapshot {
  const newEntry: CameraSnapshot = {
    id:
      snapshot.id || `snap_${Date.now()}_${crypto.randomUUID().split('-')[0]}`,
    cameraId: snapshot.cameraId,
    cameraName: snapshot.cameraName,
    room: snapshot.room || 'General',
    dataUrl: snapshot.dataUrl,
    timestamp:
      snapshot.timestamp ||
      new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    createdAt: Date.now(),
    label: snapshot.label,
    confidence: snapshot.confidence,
  };

  // 1. Update in-memory cache
  cachedSnapshots = [
    newEntry,
    ...cachedSnapshots.filter((s) => s.id !== newEntry.id),
  ].slice(0, MAX_STORED_SNAPSHOTS);

  // 2. Persist to IndexedDB (unlimited quota, non-blocking)
  putSnapshotToIDB(newEntry).catch((err) => {
    console.warn('[Snapshot] Failed to persist to IndexedDB:', err);
  });

  // 3. Mirror metadata/thumbnails to localStorage if possible (safe fallback)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSnapshots));
  } catch (err) {
    // QuotaExceededError is absorbed gracefully since IDB is primary
    console.warn(
      '[Snapshot] LocalStorage quota exceeded, relying on IndexedDB:',
      err,
    );
  }

  // 4. Dispatch event for UI reactivity
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('atomo-snapshot-updated', { detail: newEntry }),
    );
  }

  return newEntry;
}

export function deleteStoredSnapshot(id: string): void {
  // 1. Update in-memory cache
  cachedSnapshots = cachedSnapshots.filter((item) => item.id !== id);

  // 2. Delete from IndexedDB
  deleteSnapshotFromIDB(id).catch((err) => {
    console.warn('[Snapshot] Failed to delete from IndexedDB:', err);
  });

  // 3. Update localStorage
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSnapshots));
  } catch (err) {
    console.warn('[Snapshot] Failed to update localStorage on delete:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atomo-snapshot-updated'));
  }
}

export function clearAllStoredSnapshots(): void {
  cachedSnapshots = [];

  clearSnapshotsFromIDB().catch((err) => {
    console.warn('[Snapshot] Failed to clear IndexedDB snapshots:', err);
  });

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('[Snapshot] Failed to clear localStorage snapshots:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atomo-snapshot-updated'));
  }
}

export function downloadSnapshotFile(snapshot: CameraSnapshot): void {
  try {
    const link = document.createElement('a');
    link.href = snapshot.dataUrl;
    link.download = `atomo_${snapshot.cameraName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('Failed to trigger download:', err);
  }
}
