import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import type {
  DetectionEventDto,
  DetectionEventMediaDto,
  NumberPlateCorrectionDto,
} from '../api/detection-types';
import {
  correctDetectionNumberPlate,
  useDetectionEvent,
  useDetectionEventMedia,
} from '../api/get-detection-events';

import { DetectionEventMedia } from './detection-event-media';
import {
  findSnapshot,
  findVehicleCrop,
  getVehicleBbox,
  getVehicleCropUrl,
  isVehicleEvent,
  vehicleDetailFields,
  vehicleTexts,
  vehicleViolations,
} from './vehicle-media';

type DetectionEventDetailModalProps = {
  eventId: string | null;
  event?: DetectionEventDto | null;
  onClose: () => void;
};

const formatDateTime = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

const formatConfidence = (value?: number | string | null) => {
  if (value === undefined || value === null || value === '') return '—';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return `${(numeric <= 1 ? numeric * 100 : numeric).toFixed(1)}%`;
};

const DetailField: React.FC<{
  label: string;
  value?: React.ReactNode;
}> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-white/10 dark:bg-[#182030]/60">
    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
      {label}
    </dt>
    <dd className="mt-1 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
      {value ?? '—'}
    </dd>
  </div>
);

/**
 * A vehicle's attributes, one box each (see vehicleDetailFields), then its
 * violations and the text read on it — each only when there is something.
 */
const VehicleDetails: React.FC<{
  attributes?: Record<string, unknown> | null;
}> = ({ attributes }) => {
  const violations = vehicleViolations(attributes);
  const texts = vehicleTexts(attributes);
  return (
    <>
      {vehicleDetailFields(attributes).map((field) => (
        <DetailField key={field.key} label={field.label} value={field.value} />
      ))}
      {violations.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-3 dark:border-red-500/30 dark:bg-red-500/10 sm:col-span-2">
          <dt className="text-[10px] font-bold uppercase tracking-wider text-red-500">
            Violations
          </dt>
          <dd className="mt-1 space-y-1 text-sm font-semibold text-red-700 dark:text-red-300">
            {violations.map((violation, index) => (
              <p key={`${violation.type}-${index}`}>
                ⚠{' '}
                {[violation.type, violation.confidence, violation.severity]
                  .filter(Boolean)
                  .join('  ·  ')}
              </p>
            ))}
          </dd>
        </div>
      )}
      {texts.length > 0 && (
        <DetailField
          label="Text on vehicle"
          value={texts
            .map((t) => (t.confidence ? `${t.text} (${t.confidence})` : t.text))
            .join(' · ')}
        />
      )}
    </>
  );
};

export const DetectionEventDetailModal: React.FC<
  DetectionEventDetailModalProps
> = ({ eventId, event: initialEvent, onClose }) => {
  if (!eventId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <DetailBody eventId={eventId} event={initialEvent} onClose={onClose} />
    </div>
  );
};

const HIDDEN_DETAIL_ATTRIBUTE_KEYS = new Set([
  'confidence',
  'bbox',
  'tracking_id',
  'tracking id',
  'count',
  'class_id',
  'class_name',
  'event',
  'event_type',
  'frame_id',
  'object_key',
  'model_name',
]);

const formatReadableLabel = (value?: string | null) => {
  if (!value) return '—';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

// Stable while the media list loads, so DetectionEventMedia's effect doesn't re-run every render.
const NO_MEDIA: DetectionEventMediaDto[] = [];

// One History row is one object of the frame. The detail response is the
// whole frame and fills these from its *first* object, so a row's own
// values must win — else row 3 opens showing vehicle 1's crop and plate.
const ROW_OBJECT_KEYS = [
  'object_id',
  'object_type',
  'object_identifier',
  'searchable_text',
  'attributes',
  'confidence',
  'tracking_id',
  'telemetry_id',
] as const;

const mergeDetail = (
  initialEvent: DetectionEventDto | null | undefined,
  detail: DetectionEventDto | undefined,
): DetectionEventDto | null | undefined => {
  if (!detail) return initialEvent;
  if (!initialEvent) return detail;
  const definedDetailEntries = Object.entries(detail).filter(
    ([, value]) => value !== null && value !== undefined && value !== '',
  );
  // The row's own object in the detail response (never just its first one).
  const ownDetailObject = initialEvent.object_id
    ? (detail.telemetry ?? [])
        .flatMap((telemetry) => telemetry.objects ?? [])
        .find((object) => object.object_id === initialEvent.object_id)
    : undefined;
  const rowObject: Record<string, unknown> = {};
  if (initialEvent.object_id) {
    for (const key of ROW_OBJECT_KEYS) {
      const own = initialEvent[key];
      const fromDetail = (
        ownDetailObject as Record<string, unknown> | undefined
      )?.[key];
      rowObject[key] =
        own !== undefined && own !== null ? own : (fromDetail ?? own ?? null);
    }
  }
  return {
    ...initialEvent,
    ...Object.fromEntries(definedDetailEntries),
    ...rowObject,
    branch_name: detail.branch_name || initialEvent.branch_name,
    device_name: detail.device_name || initialEvent.device_name,
    zone_name: detail.zone_name || initialEvent.zone_name,
    camera_name: detail.camera_name || initialEvent.camera_name,
    count: typeof detail.count === 'number' ? detail.count : initialEvent.count,
    bbox: initialEvent.object_id
      ? initialEvent.bbox
      : Array.isArray(detail.bbox) && detail.bbox.length >= 4
        ? detail.bbox
        : initialEvent.bbox,
  };
};

const getEventCount = (event?: DetectionEventDto | null): number | null => {
  if (!event) return null;
  if (typeof event.count === 'number' && Number.isFinite(event.count)) {
    return event.count;
  }
  const attrCount = event.attributes?.count;
  if (
    attrCount !== undefined &&
    attrCount !== null &&
    Number.isFinite(Number(attrCount))
  ) {
    return Number(attrCount);
  }
  return null;
};

const DetailBody: React.FC<{
  eventId: string;
  event?: DetectionEventDto | null;
  onClose: () => void;
}> = ({ eventId, event: initialEvent, onClose }) => {
  const detailQuery = useDetectionEvent({ eventId });
  const mediaQuery = useDetectionEventMedia(eventId);
  const media = mediaQuery.data ?? NO_MEDIA;
  const [ownCropFailed, setOwnCropFailed] = useState(false);
  useEffect(() => setOwnCropFailed(false), [eventId]);
  const queryClient = useQueryClient();
  const [savedCorrection, setSavedCorrection] =
    useState<NumberPlateCorrectionDto | null>(null);
  useEffect(() => setSavedCorrection(null), [eventId]);
  const event = useMemo<DetectionEventDto | null | undefined>(() => {
    const merged = mergeDetail(initialEvent, detailQuery.data);
    if (!merged || !savedCorrection) return merged;
    if (merged.object_id && merged.object_id !== savedCorrection.object_id) {
      return merged;
    }
    return {
      ...merged,
      object_identifier: savedCorrection.object_identifier,
      searchable_text: savedCorrection.searchable_text,
      attributes: savedCorrection.attributes,
    };
  }, [detailQuery.data, initialEvent, savedCorrection]);
  const [plateDraft, setPlateDraft] = useState('');
  const [isEditingPlate, setIsEditingPlate] = useState(false);
  const [plateError, setPlateError] = useState<string | null>(null);

  useEffect(() => {
    setPlateDraft(event?.object_identifier ?? '');
    setIsEditingPlate(!event?.object_identifier);
    setPlateError(null);
  }, [event?.event_id, event?.object_identifier]);

  const plateMutation = useMutation({
    // One call: the backend also corrects the vehicle's number_plate twin
    // object and its vehicle_observations row.
    mutationFn: (plateNumber: string) =>
      correctDetectionNumberPlate(event?.object_id || '', plateNumber),
    onSuccess: async (result) => {
      setSavedCorrection(result);
      setPlateDraft(result.object_identifier);
      setIsEditingPlate(false);
      setPlateError(null);
      queryClient.setQueryData(
        ['detection-events', 'detail', String(eventId)],
        (current: DetectionEventDto | undefined) =>
          current
            ? {
                ...current,
                object_identifier: result.object_identifier,
                searchable_text: result.searchable_text,
                attributes: result.attributes,
              }
            : current,
      );
      await queryClient.invalidateQueries({
        queryKey: ['detection-events', 'search'],
      });
    },
    onError: (error) =>
      setPlateError(
        error instanceof Error
          ? error.message
          : 'Could not save the number plate.',
      ),
  });
  const objectValue = event?.object_identifier || '';
  // A vehicle row is editable too: since its number_plate twin row is hidden
  // in History, the vehicle row is where its plate is read and corrected.
  const isPlateEvent = Boolean(
    event &&
    (String(event.class_name || event.object_type || '')
      .toLowerCase()
      .includes('plate') ||
      String(event.event_type || '')
        .toLowerCase()
        .includes('number_plate') ||
      isVehicleEvent(event)),
  );
  const normalizePlate = (value: string) =>
    value.toUpperCase().replace(/[\s-]/g, '');
  const plateChanged =
    normalizePlate(plateDraft) !==
    normalizePlate(event?.object_identifier || '');

  // A vehicle row shows its own crop big, and its main frame on the side
  // with this vehicle boxed. Other rows (or a vehicle without a crop) show
  // the main frame alone, as before.
  const ownCrop = isVehicleEvent(event)
    ? findVehicleCrop(media, event?.object_id, getVehicleCropUrl(event))
    : undefined;
  const showOwnCrop = Boolean(ownCrop) && !ownCropFailed;
  const snapshotUrl = findSnapshot(media)?.presigned_url;

  return (
    <div
      className={`max-h-[90vh] w-full ${showOwnCrop ? 'max-w-6xl' : 'max-w-3xl'} overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111724]`}
    >
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur dark:border-white/10 dark:bg-[#111724]/95">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Detection Event Details
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Review or correct the detected object below.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="space-y-5 p-5">
        {event ? (
          <>
            {showOwnCrop && ownCrop ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-950">
                  <img
                    src={String(ownCrop.presigned_url)}
                    alt={event.object_identifier || 'Vehicle'}
                    className="mx-auto max-h-[60vh] w-full object-contain"
                    onError={() => setOwnCropFailed(true)}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Main frame
                  </p>
                  <a
                    href={snapshotUrl || undefined}
                    target="_blank"
                    rel="noreferrer"
                    title="Open full size"
                    className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-950"
                  >
                    <DetectionEventMedia
                      eventId={eventId}
                      alt="Main frame"
                      className="w-full object-contain"
                      loading="eager"
                      bbox={getVehicleBbox(event)}
                      media={media}
                    />
                  </a>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-950">
                <DetectionEventMedia
                  eventId={eventId}
                  alt={
                    event.object_identifier ||
                    event.class_name ||
                    'Detection event'
                  }
                  className="mx-auto max-h-[60vh] w-full object-contain"
                  loading="eager"
                  bbox={event.bbox}
                  media={media}
                />
              </div>
            )}

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DetailField
                label="Occurred at"
                value={formatDateTime(event.occurred_at || event.created_at)}
              />
              <DetailField label="Branch" value={event.branch_name || '—'} />
              <DetailField label="Device" value={event.device_name || '—'} />
              <DetailField label="Camera" value={event.camera_name || '—'} />
              <DetailField label="Zone" value={event.zone_name || '—'} />
              <DetailField
                label="Class"
                value={formatReadableLabel(
                  event.class_name || event.object_type,
                )}
              />
              <DetailField
                label="Event type"
                value={formatReadableLabel(event.event_type)}
              />
              {isPlateEvent ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-white/10 dark:bg-[#182030]/60">
                  <label
                    htmlFor="detection-number-plate"
                    className="text-[10px] font-bold uppercase tracking-wider text-slate-400"
                  >
                    Object / Number Plate
                  </label>
                  {objectValue && !isEditingPlate ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPlateDraft(objectValue);
                        setIsEditingPlate(true);
                        setPlateError(null);
                      }}
                      aria-label={`Edit recognized number plate ${objectValue}`}
                      className="mt-2 block w-full rounded-md border border-transparent px-0 py-1 text-left text-sm font-bold uppercase text-green-700 transition-colors hover:border-slate-200 hover:bg-white hover:px-2 dark:text-green-400 dark:hover:border-white/10 dark:hover:bg-[#0c121e]"
                      title="Click the number plate to edit it"
                    >
                      {objectValue}
                    </button>
                  ) : (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        id="detection-number-plate"
                        autoFocus
                        value={plateDraft}
                        onChange={(e) =>
                          setPlateDraft(e.target.value.toUpperCase())
                        }
                        placeholder="No Recognition — enter number plate"
                        maxLength={32}
                        className="h-9 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold uppercase text-slate-800 outline-none focus:border-[#1b55f5] focus:ring-1 focus:ring-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      />
                      {plateChanged && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 gap-1.5"
                          disabled={
                            plateMutation.isPending ||
                            !plateDraft.trim() ||
                            !event?.object_id
                          }
                          onClick={() =>
                            plateMutation.mutate(plateDraft.trim())
                          }
                        >
                          <Check className="size-3.5" />
                          {plateMutation.isPending ? 'Saving…' : 'Save'}
                        </Button>
                      )}
                    </div>
                  )}
                  {plateError && (
                    <p className="mt-2 text-xs text-red-600">{plateError}</p>
                  )}
                </div>
              ) : (
                objectValue && <DetailField label="Object" value={objectValue} />
              )}
              {getEventCount(event) !== null && (
                <DetailField
                  label="Count"
                  value={String(getEventCount(event))}
                />
              )}
              <DetailField
                label="Confidence"
                value={formatConfidence(event.confidence)}
              />
              {isVehicleEvent(event) && (
                <VehicleDetails attributes={event.attributes} />
              )}
              {(() => {
                if (!event.attributes || isVehicleEvent(event)) return null;
                const readableAttrs = Object.entries(event.attributes).filter(
                  ([key, val]) =>
                    !HIDDEN_DETAIL_ATTRIBUTE_KEYS.has(key.toLowerCase()) &&
                    val !== null &&
                    val !== undefined &&
                    typeof val !== 'object' &&
                    String(val).trim() !== '',
                );
                if (readableAttrs.length === 0) return null;
                return (
                  <DetailField
                    label="Details"
                    value={readableAttrs
                      .map(
                        ([k, val]) => `${k.replace(/_/g, ' ')}: ${String(val)}`,
                      )
                      .join(' · ')}
                  />
                );
              })()}
            </dl>
          </>
        ) : detailQuery.isPending ? (
          <div className="space-y-4 py-2">
            <Skeleton width="100%" height={300} borderRadius={12} />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton
                  key={index}
                  width="100%"
                  height={58}
                  borderRadius={12}
                />
              ))}
            </div>
          </div>
        ) : detailQuery.isError ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-xs font-medium text-red-600">
            Failed to load event details.
          </p>
        ) : (
          <p className="py-6 text-center text-xs font-medium text-slate-500">
            Event details unavailable.
          </p>
        )}
      </div>
    </div>
  );
};
