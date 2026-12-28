import type {
  DetectionEventDto,
  DetectionEventMediaDto,
} from '../api/detection-types';

export const isVehicleEvent = (event?: DetectionEventDto | null): boolean =>
  event?.event_type === 'vehicle_detected';

const withoutQuery = (url: string) => url.split('?')[0];

/** The vehicle's crop link the slave sent (attributes.vehicle_crop). */
export const getVehicleCropUrl = (
  event?: DetectionEventDto | null,
): string | null => {
  const url = event?.attributes?.vehicle_crop;
  return typeof url === 'string' && url ? url : null;
};

/**
 * The row's own vehicle crop (frame_..._N.png): the crop linked to its
 * object, or — for the number_plate object the master stores next to a
 * vehicle, which has no crop linked — the crop at its vehicle_crop link.
 */
export const findVehicleCrop = (
  media: DetectionEventMediaDto[] | undefined,
  objectId?: string | null,
  cropUrl?: string | null,
): DetectionEventMediaDto | undefined => {
  const crops = (media ?? []).filter(
    (item) => item.media_type === 'vehicle_crop' && item.presigned_url,
  );
  const byObject = objectId
    ? crops.find((item) => item.detection_object_id === objectId)
    : undefined;
  if (byObject || !cropUrl) return byObject;
  const wanted = withoutQuery(cropUrl);
  return crops.find(
    (item) => item.storage_path && withoutQuery(item.storage_path) === wanted,
  );
};

const isPlateObject = (event: DetectionEventDto) =>
  String(event.object_type ?? '')
    .toLowerCase()
    .includes('plate');

const vehicleKey = (event: DetectionEventDto) => {
  const tracking = event.attributes?.tracking_id ?? event.tracking_id;
  const vehicle = tracking ?? getVehicleCropUrl(event);
  // Nothing to pair it by: a key of its own, so it is never dropped.
  return vehicle
    ? `${event.event_id}|${String(vehicle)}`
    : `object|${event.object_id ?? Math.random()}`;
};

/**
 * For a vehicle with a read plate the master stores a vehicle object AND a
 * number_plate object, so History listed the car twice. Drop the plate row
 * when its vehicle's row is on the same page (the vehicle row shows the plate).
 */
export const hideDuplicatePlateRows = (
  items: DetectionEventDto[],
): DetectionEventDto[] => {
  const vehicles = new Set(
    items
      .filter((event) => isVehicleEvent(event) && !isPlateObject(event))
      .map(vehicleKey),
  );
  return items.filter(
    (event) =>
      !(isVehicleEvent(event) && isPlateObject(event)) ||
      !vehicles.has(vehicleKey(event)),
  );
};

/** The event's main frame. */
export const findSnapshot = (
  media: DetectionEventMediaDto[] | undefined,
): DetectionEventMediaDto | undefined =>
  media?.find((item) => item.media_type === 'snapshot') ?? media?.[0];

/** The whole vehicle's box on the main frame (the row's bbox is the plate). */
export const getVehicleBbox = (
  event?: DetectionEventDto | null,
): number[] | null => {
  const box = event?.attributes?.vehicle_bbox;
  return Array.isArray(box) &&
    box.length >= 4 &&
    box.every((v) => Number.isFinite(Number(v)))
    ? box.map(Number)
    : null;
};

// ---- vehicle detail boxes (detection-event-detail-modal) ------------------

/** Shown first, in this order; any other plain value follows automatically. */
const VEHICLE_FIELD_ORDER = [
  'vehicle_type',
  'vehicle_type_confidence',
  'colour',
  'colour_confidence',
  'plate_confirmed',
  'plate_confidence',
  'person_count',
];

/** Internal, already shown elsewhere, or listed in their own box below. */
const VEHICLE_HIDDEN_FIELDS = new Set([
  'tracking_id',
  'plate_track_id',
  'plate_number',
  'vehicle_crop',
  'crop',
  'confidence', // the plate box's: the modal's Confidence box shows it
  'bbox',
  'vehicle_bbox',
  'associated_persons',
  'text_detections',
  'violations',
  'class_id',
  'class_name',
  'event_type',
  'frame_id',
  'object_key',
  'model_name',
  // A plate correction copies the plate into these aliases too (backend
  // correct_number_plate); it is shown once, in Object / Number Plate.
  // plate_status ("Manually Corrected") stays visible.
  'plate_text',
  'license_plate',
  'license_plate_text',
  'number_plate',
  'number_plate_text',
  'ocr_text',
  'manual_correction',
]);

export type VehicleDetailField = { key: string; label: string; value: string };
export type VehicleViolation = {
  type: string;
  confidence: string | null;
  severity: string | null;
};
export type VehicleText = { text: string; confidence: string | null };

const titleCase = (value: string) =>
  value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

const percent = (value: unknown): string | null => {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return `${(numeric <= 1 ? numeric * 100 : numeric).toFixed(1)}%`;
};

const formatValue = (key: string, value: unknown): string => {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (key.endsWith('confidence')) return percent(value) ?? '—';
  if (typeof value === 'string' && value === value.toLowerCase()) {
    return titleCase(value); // car -> Car, manually_corrected -> Manually Corrected
  }
  return String(value);
};

/**
 * A vehicle object's attributes as one box each: label = key in words, value
 * formatted (confidence -> %, true -> Yes, car -> Car). Empty values and
 * lists are left out, so a field the slave starts sending later (speed_kmh,
 * lane, make, ...) shows up by itself as soon as it has a value.
 */
export const vehicleDetailFields = (
  attributes?: Record<string, unknown> | null,
): VehicleDetailField[] => {
  const shown = Object.entries(attributes ?? {}).filter(
    ([key, value]) =>
      !VEHICLE_HIDDEN_FIELDS.has(key.toLowerCase()) &&
      value !== null &&
      value !== undefined &&
      typeof value !== 'object' &&
      String(value).trim() !== '',
  );
  const rank = (key: string) => {
    const index = VEHICLE_FIELD_ORDER.indexOf(key);
    return index === -1 ? VEHICLE_FIELD_ORDER.length : index;
  };
  return shown
    .map(([key, value], position) => ({ key, value, position }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.position - b.position)
    .map(({ key, value }) => ({
      key,
      label: key.replace(/_/g, ' '),
      value: formatValue(key, value),
    }));
};

/** attributes.violations: [{violation_type, confidence, severity}], or []. */
export const vehicleViolations = (
  attributes?: Record<string, unknown> | null,
): VehicleViolation[] => {
  const raw = attributes?.violations;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): VehicleViolation | null => {
      if (typeof item === 'string' && item.trim()) {
        return {
          type: titleCase(item.trim()),
          confidence: null,
          severity: null,
        };
      }
      if (!item || typeof item !== 'object') return null;
      const v = item as Record<string, unknown>;
      const type = v.violation_type ?? v.type ?? v.name;
      if (typeof type !== 'string' || !type.trim()) return null;
      return {
        type: titleCase(type.trim()),
        confidence: percent(v.confidence),
        severity:
          typeof v.severity === 'string' && v.severity.trim()
            ? titleCase(v.severity.trim())
            : null,
      };
    })
    .filter((v): v is VehicleViolation => v !== null);
};

/** attributes.text_detections: [{text, region, confidence}], or []. */
export const vehicleTexts = (
  attributes?: Record<string, unknown> | null,
): VehicleText[] => {
  const raw = attributes?.text_detections;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): VehicleText | null => {
      if (!item || typeof item !== 'object') return null;
      const t = item as Record<string, unknown>;
      return typeof t.text === 'string' && t.text.trim()
        ? { text: t.text.trim(), confidence: percent(t.confidence) }
        : null;
    })
    .filter((t): t is VehicleText => t !== null);
};
