import { Check, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

import type { DetectionEventDto } from '../api/detection-types';
import { correctDetectionNumberPlate, useDetectionEvent } from '../api/get-detection-events';
import { DetectionEventMedia } from './detection-event-media';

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

const DetailBody: React.FC<{
  eventId: string;
  event?: DetectionEventDto | null;
  onClose: () => void;
}> = ({ eventId, event: initialEvent, onClose }) => {
  const detailQuery = useDetectionEvent({ eventId });
  const queryClient = useQueryClient();
  const event = detailQuery.data ?? initialEvent;
  const [plateDraft, setPlateDraft] = useState('');
  const [isEditingPlate, setIsEditingPlate] = useState(false);
  const [plateError, setPlateError] = useState<string | null>(null);

  useEffect(() => {
    setPlateDraft(event?.object_identifier ?? '');
    setIsEditingPlate(!event?.object_identifier);
    setPlateError(null);
  }, [event?.event_id, event?.object_identifier]);

  const plateMutation = useMutation({
    mutationFn: (plateNumber: string) => correctDetectionNumberPlate(event?.object_id || '', plateNumber),
    onSuccess: async (result) => {
      setPlateDraft(result.object_identifier);
      setIsEditingPlate(false);
      setPlateError(null);
      queryClient.setQueryData(['detection-events', 'detail', String(eventId)], (current: DetectionEventDto | undefined) =>
        current ? { ...current, object_identifier: result.object_identifier, searchable_text: result.searchable_text, attributes: result.attributes } : current,
      );
      await queryClient.invalidateQueries({ queryKey: ['detection-events', 'search'] });
    },
    onError: (error) => setPlateError(error instanceof Error ? error.message : 'Could not save the number plate.'),
  });
  const objectValue = event?.object_identifier || ''; 
  const isPlateEvent = Boolean(event && (
    String(event.class_name || event.object_type || '').toLowerCase().includes('plate') ||
    String(event.event_type || '').toLowerCase().includes('number_plate')
  ));
  const normalizePlate = (value: string) => value.toUpperCase().replace(/[\s-]/g, '');
  const plateChanged = normalizePlate(plateDraft) !== normalizePlate(event?.object_identifier || '');

  return (
    <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111724]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur dark:border-white/10 dark:bg-[#111724]/95">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Detection Event Details
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-500">Review or correct the detected object below.</p>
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

      <div className="space-y-5 px-5 py-5">
        {event ? (
          <>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-950">
              <DetectionEventMedia
                eventId={eventId}
                alt={event.object_identifier || event.class_name || 'Detection event'}
                className="mx-auto max-h-[60vh] w-full object-contain"
                loading="eager"
                bbox={event.bbox}
              />
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DetailField
                label="Occurred at"
                value={formatDateTime(event.occurred_at || event.created_at)}
              />
              <DetailField
                label="Branch"
                value={event.branch_name || event.site_id || '—'}
              />
              <DetailField
                label="Device"
                value={event.device_name || event.company_device_id || '—'}
              />
              <DetailField
                label="Camera"
                value={event.camera_name || event.camera_id || '—'}
              />
              <DetailField
                label="Zone"
                value={event.zone_name || event.zone_id || '—'}
              />
              <DetailField
                label="Class"
                value={event.class_name || event.object_type || '—'}
              />
              <DetailField
                label="Event type"
                value={event.event_type || '—'}
              />
              {isPlateEvent ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-white/10 dark:bg-[#182030]/60">
                  <label htmlFor="detection-number-plate" className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                        onChange={(e) => setPlateDraft(e.target.value.toUpperCase())}
                        placeholder="No Recognition — enter number plate"
                        maxLength={32}
                        className="h-9 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold uppercase text-slate-800 outline-none focus:border-[#1b55f5] focus:ring-1 focus:ring-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      />
                      {plateChanged && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 gap-1.5"
                          disabled={plateMutation.isPending || !plateDraft.trim() || !event?.object_id}
                          onClick={() => plateMutation.mutate(plateDraft.trim())}
                        >
                          <Check className="size-3.5" />
                          {plateMutation.isPending ? 'Saving…' : 'Save'}
                        </Button>
                      )}
                    </div>
                  )}
                  {plateError && <p className="mt-2 text-xs text-red-600">{plateError}</p>}
                </div>
              ) : (
                <DetailField label="Object" value={objectValue || '—'} />
              )}
              <DetailField
                label="Confidence"
                value={formatConfidence(event.confidence)}
              />
            </dl>
          </>
        ) : detailQuery.isPending ? (
          <div className="space-y-4 py-2">
            <Skeleton width="100%" height={300} borderRadius={12} />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} width="100%" height={58} borderRadius={12} />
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
