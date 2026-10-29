import type { DetectionEventDto } from '../api/detection-types';

type PlateConfirmation = { confirmed: boolean } | null;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null;

const confirmationFrom = (
  source: Record<string, unknown> | null,
): boolean | null => {
  if (!source) return null;

  for (const key of ['plate_confirmed', 'plateConfirmed', 'is_confirmed', 'isConfirmed', 'confirmed']) {
    const value = source[key];
    if (value === true || value === 1 || String(value).toLowerCase() === 'true') return true;
    if (value === false || value === 0 || String(value).toLowerCase() === 'false') return false;
  }

  for (const key of ['plate_status', 'plateStatus', 'confirmation_status', 'confirmationStatus', 'ocr_status']) {
    const status = String(source[key] ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (['confirmed', 'valid', 'accepted', 'recognized', 'recognised', 'success'].includes(status)) return true;
    if (['unconfirmed', 'not_confirmed', 'invalid', 'rejected', 'failed', 'pending', 'unknown'].includes(status)) return false;
  }

  return null;
};

/**
 * Read confirmation metadata from both normalized event fields and nested
 * detector results. Missing confirmation metadata stays unknown instead of
 * incorrectly marking every plate event as unconfirmed.
 */
export function getPlateConfirmation(event: DetectionEventDto): PlateConfirmation {
  const eventRecord = event as Record<string, unknown>;
  const eventAttributes = asRecord(event.attributes);
  const detections = event.result?.detections ?? [];
  const firstDetection = detections[0] as unknown as Record<string, unknown> | undefined;
  const detectionAttributes = asRecord(firstDetection?.attributes);
  const sources = [
    eventRecord,
    eventAttributes,
    firstDetection ?? null,
    detectionAttributes,
  ];

  let confirmed: boolean | null = null;
  for (const source of sources) {
    confirmed = confirmationFrom(source);
    if (confirmed !== null) break;
  }

  if (confirmed === null) return null;

  const plateLike = /plate/i.test(
    [
      event.class_name,
      event.object_type,
      event.model_name,
      event.event_type,
      firstDetection?.class_name,
      firstDetection?.event_type,
    ].filter(Boolean).join(' '),
  );

  return plateLike ? { confirmed } : null;
}
