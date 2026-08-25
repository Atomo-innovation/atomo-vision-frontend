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

export function getStoredSnapshots(): CameraSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCameraSnapshot(
  snapshot: Omit<CameraSnapshot, 'id' | 'createdAt' | 'timestamp'> & {
    id?: string;
    timestamp?: string;
  },
): CameraSnapshot {
  const newEntry: CameraSnapshot = {
    id:
      snapshot.id ||
      `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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

  try {
    const existing = getStoredSnapshots();
    const updated = [newEntry, ...existing].slice(0, MAX_STORED_SNAPSHOTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(
      new CustomEvent('atomo-snapshot-updated', { detail: newEntry }),
    );
  } catch (err) {
    console.warn('Failed to persist snapshot to localStorage:', err);
  }

  return newEntry;
}

export function deleteStoredSnapshot(id: string): void {
  try {
    const existing = getStoredSnapshots();
    const updated = existing.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('atomo-snapshot-updated'));
  } catch (err) {
    console.warn('Failed to delete snapshot:', err);
  }
}

export function clearAllStoredSnapshots(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('atomo-snapshot-updated'));
  } catch (err) {
    console.warn('Failed to clear snapshots:', err);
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
