export const formatDuration = (seconds: number | null): string | null => {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) {
    return null;
  }
  const totalSeconds = Math.round(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatFileSize = (bytes: number | null): string => {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
};

export const getCompressionSavingsPercent = (
  originalBytes: number | null,
  compressedBytes: number | null,
): number | null => {
  if (
    originalBytes == null ||
    compressedBytes == null ||
    originalBytes <= 0 ||
    compressedBytes >= originalBytes
  ) {
    return null;
  }
  return Math.round(((originalBytes - compressedBytes) / originalBytes) * 100);
};

const UPPERCASE_CATEGORIES = new Set(['anpr', 'ppe', 'gis', 'ai']);

export const formatCategoryLabel = (category: string): string => {
  const trimmed = category.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/[\s_-]+/)
    .map((part) => {
      const lower = part.toLowerCase();
      if (UPPERCASE_CATEGORIES.has(lower)) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
};
