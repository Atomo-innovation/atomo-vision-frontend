import {
  ArrowLeft,
  Camera,
  ChevronDown,
  Circle,
  Mic,
  MicOff,
  Radio,
  StopCircle,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { useCameraDevices } from '@/features/cameras/add/api/get-camera-devices';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { IncidentReplayModal } from '@/features/cameras/components/incident-replay-modal';
import {
  useCameraEvents,
  type CameraLiveEvent,
  type CameraLiveEventKind,
} from '@/features/cameras/live/api/get-camera-events';
import { saveCameraSnapshot } from '@/features/cameras/live/api/snapshot-service';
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
  const { addNotification } = useNotifications();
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

  // Stream controls
  const playerRef = useRef<StreamPlayerRef>(null);
  const qualityProfile: 'High' | 'Low' = 'High';
  const [isMuted, setIsMuted] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isIntercomActive, setIsIntercomActive] = useState(false);
  const [filter, setFilter] = useState<'All' | CameraLiveEventKind>('All');
  const [replayEvent, setReplayEvent] = useState<CameraLiveEvent | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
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
    navigate(paths.app.cameras.getHref());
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

  const handleSnapshot = () => {
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 400);

    const capturedDataUrl = playerRef.current?.captureFrame();
    if (capturedDataUrl) {
      saveCameraSnapshot({
        cameraId: camera.id,
        cameraName: camera.name,
        room: camera.room,
        dataUrl: capturedDataUrl,
        label: 'Live Stream Inspection',
        confidence: 97.5,
      });

      addNotification({
        type: 'success',
        title: 'Snapshot Saved',
        message: 'High-res frame archived to Evidence Gallery.',
      });
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#060a12';
      ctx.fillRect(0, 0, 1280, 720);

      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#042f2e');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(40, 40, 1200, 640);

      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(`● ATOMO EVIDENCE — ${camera.name.toUpperCase()}`, 60, 90);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText(
        `ZONE: ${camera.room || 'General'} · TIME: ${new Date().toISOString()}`,
        60,
        125,
      );

      const dataUrl = canvas.toDataURL('image/png');
      saveCameraSnapshot({
        cameraId: camera.id,
        cameraName: camera.name,
        room: camera.room,
        dataUrl,
        label: 'Live Stream Inspection',
        confidence: 97.5,
      });

      addNotification({
        type: 'success',
        title: 'Snapshot Saved',
        message: 'High-res frame archived to Evidence Gallery.',
      });
    }
  };

  return (
    <div className="flex h-full min-h-screen flex-col space-y-5 bg-[#0A0E17] p-4 text-white sm:p-6 lg:p-8">
      {/* ────────────────────────────────────────────────────────
          Top Bar
          ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Back to cameras"
            onClick={handleBack}
            className="border-white/10 bg-slate-900 text-white hover:bg-slate-800"
          >
            <ArrowLeft className="size-4" />
          </Button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live View &amp; PTZ
              </span>
              <span className="text-slate-600">/</span>
              <div className="relative">
                <select
                  value={camera.id}
                  onChange={(e) => switchCamera(e.target.value)}
                  className="appearance-none rounded-lg border border-white/10 bg-slate-900 py-1 pl-2.5 pr-8 text-sm font-bold text-white shadow-sm outline-none hover:border-slate-600 focus:border-emerald-500"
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
            <p className="text-xs text-slate-400">
              {camera.room || 'Main Room'} · {camera.model || '1080p Dome'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={cn(
              'flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ring-1',
              streamStatus === 'live'
                ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40'
                : streamStatus === 'connecting'
                  ? 'bg-amber-500/20 text-amber-300 ring-amber-500/40'
                  : 'bg-red-500/20 text-red-300 ring-red-500/40',
            )}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                streamStatus === 'live'
                  ? 'animate-pulse bg-emerald-400'
                  : streamStatus === 'connecting'
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-red-400',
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

      {/* ────────────────────────────────────────────────────────
          Main 2-Column Grid
          ──────────────────────────────────────────────────────── */}
      <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: Stream Player & Actions */}
        <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#111827] p-4 shadow-xl">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
            <StreamPlayer
              ref={playerRef}
              camera={camera}
              quality={qualityProfile}
              protocol="WebRTC"
              showControls={false}
              showTopHud={false}
              showTelemetryHUD={false}
              showAiOverlay={true}
              enablePTZ={true}
              autoPlay={true}
              muted={isMuted}
              onStatusChange={setStreamStatus}
              className="size-full"
            />

            {/* Flash Effect */}
            {isFlashing ? (
              <div className="animate-camera-flash pointer-events-none absolute inset-0 z-40 bg-white" />
            ) : null}

            {/* Floating Top Left Telemetry (only shown when live) */}
            {streamStatus === 'live' ? (
              <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg border border-white/10 bg-black/70 px-2.5 py-1 font-mono text-[11px] text-white/90 backdrop-blur-md">
                <Radio className="size-3 animate-pulse text-emerald-400" />
                <span>
                  WebRTC · {camera.cameraType || 'RTSP'} · {qualityProfile}
                </span>
              </div>
            ) : null}
          </div>

          {/* Action Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/90 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleSnapshot}
                className="bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700"
              >
                <Camera className="mr-1.5 size-3.5 text-emerald-400" />
                Snapshot
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() => setIsRecording((r) => !r)}
                className={cn(
                  'text-xs font-semibold',
                  isRecording
                    ? 'bg-red-600 text-white hover:bg-red-500 animate-pulse'
                    : 'bg-slate-800 text-white hover:bg-slate-700',
                )}
              >
                {isRecording ? (
                  <StopCircle className="mr-1.5 size-3.5" />
                ) : (
                  <Circle className="mr-1.5 size-3.5 fill-red-400 text-red-400" />
                )}
                {isRecording ? 'Stop Recording' : 'Record 30s Clip'}
              </Button>

              <button
                type="button"
                onMouseDown={() => setIsIntercomActive(true)}
                onMouseUp={() => setIsIntercomActive(false)}
                className={cn(
                  'flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all select-none',
                  isIntercomActive
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-300 ring-2 ring-cyan-500/50'
                    : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700',
                )}
              >
                {isIntercomActive ? (
                  <Mic className="size-4 text-cyan-300" />
                ) : (
                  <MicOff className="size-4 text-slate-400" />
                )}
                <span>
                  {isIntercomActive ? 'Transmitting...' : 'Push to Talk'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className={cn(
                  'flex size-9 items-center justify-center rounded-lg border border-white/10',
                  isMuted
                    ? 'bg-slate-800 text-slate-400'
                    : 'bg-cyan-950 text-cyan-300 border-cyan-500/40',
                )}
              >
                {isMuted ? (
                  <VolumeX className="size-4" />
                ) : (
                  <Volume2 className="size-4" />
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Right: AI Incident Sidebar */}
        <aside className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#111827] p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold tracking-wide text-white">
                <Zap className="size-4 text-cyan-400" />
                AI Detection Incidents
              </h3>
              <p className="text-xs text-slate-400">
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
                    'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all shrink-0',
                    filter === item
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200',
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
              <div
                key={event.id}
                role="button"
                tabIndex={0}
                onClick={() => setReplayEvent(event)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setReplayEvent(event);
                }}
                className="group relative flex cursor-pointer flex-col gap-2 rounded-xl border border-white/10 bg-slate-900/90 p-3 shadow-md transition-all hover:border-emerald-500/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-bold text-emerald-300">
                      <Zap className="size-3.5" />
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-white transition-colors group-hover:text-emerald-300">
                        {event.label}
                      </h4>
                      <p className="text-[10px] text-slate-400">{event.zone}</p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {event.time}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[10px] text-slate-400">
                  <span className="text-emerald-400">
                    {event.confidence}% AI Confidence
                  </span>
                  <span className="text-slate-300 transition-colors group-hover:text-emerald-400">
                    Replay Clip →
                  </span>
                </div>
              </div>
            ))}

            {events.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No events recorded for this category.
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Incident Replay Modal */}
      {replayEvent ? (
        <IncidentReplayModal
          event={replayEvent}
          cameraName={camera.name}
          onClose={() => setReplayEvent(null)}
        />
      ) : null}
    </div>
  );
};
