import {
  ArrowLeft,
  ChevronDown,
  Radio,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { useCameraDevices } from '@/features/cameras/add/api/get-camera-devices';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { useDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { DetectionEventDetailModal } from '@/features/cameras/history/components/detection-event-detail-modal';
import {
  useCameraEvents,
  type CameraLiveEventKind,
} from '@/features/cameras/live/api/get-camera-events';
import {
  StreamPlayer,
  type StreamPlayerRef,
  type StreamStatus,
} from '@/features/cameras/live/components/stream-player';
import { useUser } from '@/lib/auth';
import { useZones } from '@/services/zones.service';
import { cn } from '@/utils/cn';

type CameraLivePageProps = {
  camera: AdoptedCamera;
  onClose?: () => void;
  onSwitchCamera?: (camera: AdoptedCamera) => void;
};

export const CameraLivePage: React.FC<CameraLivePageProps> = ({
  camera,
  onClose,
  onSwitchCamera,
}) => {
  const navigate = useNavigate();
  const { data: currentUser } = useUser();
  const { data: cameraDevices = [] } = useCameraDevices();
  const activeDevice = useMemo(
    () =>
      cameraDevices.find((d) => d.companyDeviceId === camera.companyDeviceId) ??
      cameraDevices[0],
    [cameraDevices, camera.companyDeviceId],
  );
  const { data: zones = [] } = useZones({
    companyId: activeDevice?.companyId || currentUser?.company_id || '',
    branchId: activeDevice?.branchId || '',
  });
  const zoneNameById = useMemo(
    () => new Map(zones.map((z) => [z.zone_id, z.name])),
    [zones],
  );
  const camerasQuery = useAdoptedCameras();
  const eventsQuery = useCameraEvents({ cameraId: camera.id });
  const mediaMetaQuery = useDetectionEvents({
    filters: {
      camera_id: camera.id,
      page: 1,
      page_size: 1,
      sort_by: 'created_at',
      sort_order: 'desc',
    },
  });

  const fallbackFrameDimensions = useMemo(() => {
    const first = mediaMetaQuery.data?.items?.[0];
    const w = Number(first?.media_width);
    const h = Number(first?.media_height);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: w, height: h };
    }
    return null;
  }, [mediaMetaQuery.data?.items]);

  const playerRef = useRef<StreamPlayerRef>(null);
  const qualityProfile: 'High' | 'Low' = 'High';
  const [isMuted, setIsMuted] = useState(true);
  const [filter, setFilter] = useState<'All' | CameraLiveEventKind>('All');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');

  const cameraOptions = useMemo(() => {
    const list = camerasQuery.data ?? [];
    return list.some((item) => item.id === camera.id)
      ? list
      : [camera, ...list];
  }, [camerasQuery.data, camera]);

  const events = useMemo(() => {
    const raw = eventsQuery.data ?? [];
    const resolved = raw.map((event) => ({
      ...event,
      zone:
        (event.zoneId ? zoneNameById.get(event.zoneId) : undefined) ||
        (camera.zoneId && event.zoneId === camera.zoneId
          ? camera.zone
          : undefined) ||
        event.zone ||
        'General',
    }));
    return filter === 'All'
      ? resolved
      : resolved.filter((event) => event.kind === filter);
  }, [eventsQuery.data, filter, zoneNameById, camera.zoneId, camera.zone]);

  const handleBack = useCallback(() => {
    if (onClose) {
      onClose();
      return;
    }
    navigate(-1);
  }, [navigate, onClose]);

  const switchCamera = useCallback(
    (nextId: string) => {
      if (nextId === camera.id) return;
      const next = cameraOptions.find((item) => item.id === nextId);
      if (!next) return;
      if (onSwitchCamera) {
        onSwitchCamera(next);
        return;
      }
      navigate(paths.app.cameraLive.getHref(next.id), {
        replace: true,
        state: { camera: next },
      });
    },
    [camera.id, cameraOptions, navigate, onSwitchCamera],
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Top Bar matching Atomo Vision theme */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Back"
            aria-label="Back"
            onClick={handleBack}
            className="size-9 border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200 dark:hover:bg-white/10"
          >
            <ArrowLeft className="size-4" />
          </Button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live View
              </span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <div className="relative">
                <select
                  aria-label="Select camera"
                  value={camera.id}
                  onChange={(e) => switchCamera(e.target.value)}
                  className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-8 text-sm font-bold text-slate-900 shadow-sm outline-none transition hover:border-slate-300 focus:border-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e] dark:text-white"
                >
                  {cameraOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {camera.zone || camera.room || 'General Zone'} ·{' '}
              {camera.model || camera.cameraType || 'RTSP Stream'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title={isMuted ? 'Unmute audio' : 'Mute audio'}
            className={cn(
              'flex size-9 items-center justify-center rounded-lg border transition',
              isMuted
                ? 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-400'
                : 'border-[#1b55f5]/30 bg-blue-50 text-[#1b55f5] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300',
            )}
          >
            {isMuted ? (
              <VolumeX className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
          </button>

          <div
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold',
              streamStatus === 'live'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                : streamStatus === 'connecting'
                  ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/40 dark:bg-rose-950/40 dark:text-rose-300',
            )}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                streamStatus === 'live'
                  ? 'animate-pulse bg-emerald-500'
                  : streamStatus === 'connecting'
                    ? 'animate-pulse bg-amber-500'
                    : 'bg-rose-500',
              )}
            />
            {streamStatus === 'live'
              ? 'LIVE WebRTC'
              : streamStatus === 'connecting'
                ? 'CONNECTING'
                : streamStatus === 'no_media_server'
                  ? 'NO MEDIA SERVER'
                  : 'DISCONNECTED'}
          </div>
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: Live Stream Player */}
        <section className="flex min-h-0 flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-white/10">
            <StreamPlayer
              ref={playerRef}
              camera={camera}
              quality={qualityProfile}
              protocol="WebRTC"
              showControls={false}
              showTopHud={false}
              showTelemetryHUD={false}
              showAiOverlay={true}
              fallbackFrameDimensions={fallbackFrameDimensions}
              enablePTZ={true}
              autoPlay={true}
              muted={isMuted}
              onStatusChange={setStreamStatus}
              className="size-full"
            />

            {streamStatus === 'live' ? (
              <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-[11px] text-white backdrop-blur-md">
                <Radio className="size-3 animate-pulse text-emerald-400" />
                <span>
                  WebRTC · {camera.cameraType || 'RTSP'} · {qualityProfile}
                </span>
              </div>
            ) : null}
          </div>
        </section>

        {/* Right: AI Incident Sidebar */}
        <aside className="flex min-h-0 flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Zap className="size-4 text-[#1b55f5]" />
                AI Detection Incidents
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {events.length} recorded events
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="no-scrollbar my-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['All', 'Person', 'Vehicle', 'Motion', 'Doorbell'] as const).map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={cn(
                    'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all',
                    filter === item
                      ? 'bg-[#1b55f5] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15',
                  )}
                >
                  {item}
                </button>
              ),
            )}
          </div>

          {/* Events List */}
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {events.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => setSelectedEventId(event.id)}
                className="group flex w-full flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-all hover:border-[#1b55f5]/50 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-blue-50 text-[#1b55f5] dark:bg-blue-500/15 dark:text-blue-300">
                      <Zap className="size-3.5" />
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 transition-colors group-hover:text-[#1b55f5] dark:text-white">
                        {event.label}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {event.zone}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {event.time}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {event.confidence}% Confidence
                  </span>
                  <span className="font-semibold text-[#1b55f5]">
                    View Details →
                  </span>
                </div>
              </button>
            ))}

            {events.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No events recorded for this category.
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <DetectionEventDetailModal
        eventId={selectedEventId}
        onClose={() => setSelectedEventId(null)}
      />
    </div>
  );
};
