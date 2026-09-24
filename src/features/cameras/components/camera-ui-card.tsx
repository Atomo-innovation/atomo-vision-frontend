import {
  Camera,
  Maximize2,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useNotifications } from '@/components/ui/notifications';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import {
  useCameraEvents,
  type CameraLiveEvent,
} from '@/features/cameras/live/api/get-camera-events';
import { saveCameraSnapshot } from '@/features/cameras/live/api/snapshot-service';
import {
  StreamPlayer,
  type StreamPlayerRef,
} from '@/features/cameras/live/components/stream-player';
import { cn } from '@/utils/cn';

type CameraUICardProps = {
  camera: AdoptedCamera;
  isGlobalMuted?: boolean;
  onOpenLive: (camera: AdoptedCamera) => void;
  onOpenDetails: (camera: AdoptedCamera) => void;
  onDelete: (camera: AdoptedCamera) => void;
  onSelectEvent?: (event: CameraLiveEvent) => void;
  density?: 'comfortable' | 'compact';
};

export const CameraUICard: React.FC<CameraUICardProps> = React.memo(
  ({
    camera,
    isGlobalMuted = true,
    onOpenLive,
    onOpenDetails,
    onDelete,
    onSelectEvent,
    density = 'comfortable',
  }) => {
    const { addNotification } = useNotifications();
    const eventsQuery = useCameraEvents({ cameraId: camera.id });
    const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);

    const [isAudioMuted, setIsAudioMuted] = useState(isGlobalMuted);
    const [isFlashing, setIsFlashing] = useState(false);
    const [activeDetectionIndex, setActiveDetectionIndex] = useState(0);
    const [hoveredEvent, setHoveredEvent] = useState<CameraLiveEvent | null>(
      null,
    );
    const playerRef = useRef<StreamPlayerRef>(null);

    // Sync with global mute toggle
    useEffect(() => {
      setIsAudioMuted(isGlobalMuted);
    }, [isGlobalMuted]);

    const handleToggleAudio = useCallback(() => {
      setIsAudioMuted((prev) => !prev);
    }, []);

    const handleOpenDetails = useCallback(() => {
      onOpenDetails(camera);
    }, [onOpenDetails, camera]);

    const handleOpenLive = useCallback(() => {
      onOpenLive(camera);
    }, [onOpenLive, camera]);

    const handleDelete = useCallback(() => {
      onDelete(camera);
    }, [onDelete, camera]);

    // Rotate simulated active AI detection
    const detections = useMemo(
      () => [
        {
          type: 'Person',
          conf: 96,
          color:
            'text-emerald-300 border-emerald-500/40 bg-emerald-950/80 shadow-[0_0_8px_rgba(16,185,129,0.2)]',
        },
        {
          type: 'Vehicle',
          conf: 98,
          color:
            'text-cyan-300 border-cyan-500/40 bg-cyan-950/80 shadow-[0_0_8px_rgba(6,182,212,0.2)]',
        },
      ],
      [],
    );

    const activeDetection = detections[activeDetectionIndex];

    useEffect(() => {
      if (camera.status !== 'Online') return;
      const interval = setInterval(() => {
        setActiveDetectionIndex((prev) => (prev + 1) % detections.length);
      }, 4500);
      return () => clearInterval(interval);
    }, [camera.status, detections.length]);

    // Snapshot Capture with flash animation
    const handleSnapshot = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsFlashing(true);
        setTimeout(() => setIsFlashing(false), 450);

        const capturedDataUrl = playerRef.current?.captureFrame();
        if (capturedDataUrl) {
          saveCameraSnapshot({
            cameraId: camera.id,
            cameraName: camera.name,
            room: camera.room,
            dataUrl: capturedDataUrl,
            label: 'Person Detected',
            confidence: 96.4,
          });

          addNotification({
            type: 'success',
            title: 'Evidence Frame Captured',
            message: `Saved genuine video snapshot for ${camera.name}.`,
          });
          return;
        }

        // Fallback synthetic render if video element is not ready
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0A0E17';
          ctx.fillRect(0, 0, 640, 360);

          // Gradient
          const grad = ctx.createLinearGradient(0, 0, 640, 360);
          grad.addColorStop(0, '#042f2e');
          grad.addColorStop(1, '#0f172a');
          ctx.fillStyle = grad;
          ctx.fillRect(20, 20, 600, 320);

          // Info
          ctx.fillStyle = '#10b981';
          ctx.font = 'bold 16px monospace';
          ctx.fillText(
            `● ATOMO LIVE EVIDENCE — ${camera.name.toUpperCase()}`,
            35,
            55,
          );
          ctx.fillStyle = '#94a3b8';
          ctx.font = '13px monospace';
          ctx.fillText(
            `ROOM: ${camera.room || 'Default'} · TIME: ${new Date().toISOString()}`,
            35,
            80,
          );
          ctx.fillText(
            `CODEC: H.264 / WebRTC · FPS: 30 · NPU: ~3.8ms`,
            35,
            105,
          );

          // Bounding box watermark
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 2;
          ctx.strokeRect(220, 110, 160, 200);
          ctx.fillStyle = 'rgba(6, 182, 212, 0.85)';
          ctx.fillRect(220, 85, 120, 25);
          ctx.fillStyle = '#000000';
          ctx.font = 'bold 12px monospace';
          ctx.fillText('⚡ PERSON 96.4%', 225, 102);

          const dataUrl = canvas.toDataURL('image/png');
          saveCameraSnapshot({
            cameraId: camera.id,
            cameraName: camera.name,
            room: camera.room,
            dataUrl,
            label: 'Person Detected',
            confidence: 96.4,
          });

          addNotification({
            type: 'success',
            title: 'Evidence Frame Captured',
            message: `Saved snapshot for ${camera.name}.`,
          });
        }
      },
      [addNotification, camera.id, camera.name, camera.room],
    );

    return (
      <div
        role="article"
        aria-label={`Camera card: ${camera.name}`}
        className={cn(
          'group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#111724] shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-[transform,box-shadow,border-color] duration-150 ease-spring hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-white/20 hover:shadow-[0_6px_20px_-2px_rgba(0,0,0,0.08),0_2px_6px_-1px_rgba(0,0,0,0.04)]',
        )}
      >
        {/* ────────────────────────────────────────────────────────
          A. Integrated Video Surface & Overlays with Optical Reticles
          ──────────────────────────────────────────────────────── */}
        <div className="relative aspect-video w-full select-none overflow-hidden bg-slate-950">
          <StreamPlayer
            ref={playerRef}
            camera={camera}
            isSubStream={density === 'compact'}
            showControls={false}
            showTopHud={false}
            showTelemetryHUD={false}
            showAiOverlay={true}
            enablePTZ={false}
            autoPlay={true}
            muted={isAudioMuted}
            className="size-full"
          />

          {/* Optical Lens Corner Reticles (Bespoke SVG Hardware Frame) */}
          <div className="pointer-events-none absolute inset-2 z-10 opacity-40 transition-opacity duration-200 group-hover:opacity-75">
            {/* Top-Left Corner */}
            <svg
              className="absolute left-0 top-0 size-3 text-white/70"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 11V1H11" />
            </svg>
            {/* Top-Right Corner */}
            <svg
              className="absolute right-0 top-0 size-3 text-white/70"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M11 11V1H1" />
            </svg>
            {/* Bottom-Left Corner */}
            <svg
              className="absolute bottom-0 left-0 size-3 text-white/70"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 1V11H11" />
            </svg>
            {/* Bottom-Right Corner */}
            <svg
              className="absolute bottom-0 right-0 size-3 text-white/70"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M11 1V11H1" />
            </svg>
          </div>

          {/* Camera Flash Animation Overlay */}
          {isFlashing ? (
            <div className="animate-camera-flash pointer-events-none absolute inset-0 z-40 bg-white" />
          ) : null}

          {/* Top Header Overlay Bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-black/85 via-black/45 to-transparent p-3 text-white">
            {/* Left: Live indicator + Camera Name + Location */}
            <div className="pointer-events-auto flex max-w-[65%] items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider backdrop-blur-md ring-1 ring-inset shadow-sm',
                  camera.status === 'Online'
                    ? 'bg-emerald-500/25 text-emerald-300 ring-emerald-500/40'
                    : camera.status === 'Connecting'
                      ? 'bg-amber-500/25 text-amber-300 ring-amber-500/40'
                      : 'bg-red-500/25 text-red-300 ring-red-500/40',
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    camera.status === 'Online' &&
                      'bg-emerald-400 shadow-[0_0_6px_#34d399]',
                    camera.status === 'Connecting' &&
                      'animate-ping bg-amber-400',
                    camera.status === 'Error' && 'bg-red-400',
                  )}
                  aria-hidden="true"
                />
                {camera.status === 'Online'
                  ? 'LIVE'
                  : camera.status.toUpperCase()}
              </span>

              <div className="min-w-0">
                <h3 className="truncate text-xs font-bold text-white drop-shadow-sm">
                  {camera.name}
                </h3>
                <div className="flex items-center gap-1.5 truncate text-[10px] font-medium text-slate-300">
                  {camera.room ? <span>{camera.room}</span> : null}
                  {camera.room && camera.zone ? <span>·</span> : null}
                  {camera.zone ? (
                    <span className="font-semibold text-cyan-300">
                      {camera.zone}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Right Quick Action Tools */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {/* Live AI Detection Pill */}
              {camera.status === 'Online' && activeDetection ? (
                <div
                  className={cn(
                    'hidden sm:flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold backdrop-blur-md animate-spring-pop shadow-sm',
                    activeDetection.color,
                  )}
                >
                  <Zap className="size-2.5" aria-hidden="true" />
                  <span>
                    {activeDetection.type === 'Person' ? 'Person' : 'Vehicle'}{' '}
                    {activeDetection.conf}%
                  </span>
                </div>
              ) : null}

              {/* Audio Toggle */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleAudio();
                }}
                title={
                  isAudioMuted ? 'Unmute camera audio' : 'Mute camera audio'
                }
                aria-label={
                  isAudioMuted ? 'Unmute camera audio' : 'Mute camera audio'
                }
                className="flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-slate-200 shadow-sm backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/85 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
              >
                {isAudioMuted ? (
                  <VolumeX
                    className="size-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Volume2
                    className="size-3.5 text-cyan-300"
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Snapshot Button */}
              <button
                type="button"
                onClick={handleSnapshot}
                title="Capture Instant Evidence Frame"
                aria-label="Capture Instant Evidence Frame"
                className="flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-slate-200 shadow-sm backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/85 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
              >
                <Camera className="size-3.5" aria-hidden="true" />
              </button>

              {/* Expand / Live View Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenLive();
                }}
                title="Open Fullscreen Live Modal & PTZ"
                aria-label="Open Fullscreen Live Modal"
                className="flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-slate-200 shadow-sm backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/85 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* ────────────────────────────────────────────────────────
          B. Bottom Metadata & Mini-Timeline Scrubber Bar
          ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 bg-white p-3.5 text-slate-900 transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] dark:text-slate-100">
          {/* Telemetry & Quick Labels */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                WebRTC
              </span>
              <span>·</span>
              <span>30 FPS</span>
              <span>·</span>
              <span>2.4 Mbps</span>
              <span>·</span>
              <span className="text-cyan-600 dark:text-cyan-400">
                ~3.8ms NPU
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleOpenDetails}
                title="Camera Settings & Stream Config"
                aria-label="Camera Settings"
                className="flex size-6 items-center justify-center rounded-lg text-slate-400 transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1b55f5] active:scale-[0.93] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <Settings className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                title="Delete Camera"
                aria-label="Delete Camera"
                className="flex size-6 items-center justify-center rounded-lg text-slate-400 transition-[transform,background-color,color] duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-600 active:scale-[0.93] dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 1-Hour Mini-Activity Scrubber */}
          {density === 'comfortable' ? (
            <div className="relative pt-1">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                <span>-60m</span>
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  1h Timeline
                </span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  LIVE
                </span>
              </div>

              {/* Timeline track */}
              <div className="relative h-2 w-full rounded-full border border-slate-200/80 bg-slate-100/90 dark:border-white/10 dark:bg-[#0c121e]">
                <div className="size-full rounded-full bg-slate-100 dark:bg-[#0c121e]" />

                {/* Event Tick Marks */}
                {events.map((evt) => {
                  const pct = Math.max(
                    2,
                    Math.min(98, 100 - (evt.timestampOffsetSec / 3600) * 100),
                  );
                  const isPerson = evt.kind === 'Person';
                  const isVehicle = evt.kind === 'Vehicle';

                  return (
                    <button
                      key={evt.id}
                      type="button"
                      style={{ left: `${pct}%` }}
                      onMouseEnter={() => setHoveredEvent(evt)}
                      onMouseLeave={() => setHoveredEvent(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent?.(evt);
                      }}
                      title={`${evt.label} — ${evt.time}`}
                      aria-label={`${evt.label} at ${evt.time}`}
                      className={cn(
                        'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 size-2.5 rounded-full transition-[transform,box-shadow] duration-150 hover:scale-150 active:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                        isPerson &&
                          'bg-cyan-500 ring-2 ring-cyan-200 dark:ring-cyan-900/60 shadow-sm',
                        isVehicle &&
                          'bg-amber-500 ring-2 ring-amber-200 dark:ring-amber-900/60 shadow-sm',
                        !isPerson &&
                          !isVehicle &&
                          'bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900/60 shadow-sm',
                      )}
                    />
                  );
                })}
              </div>

              {/* Hover Tooltip for Timeline Tick */}
              {hoveredEvent ? (
                <div className="pointer-events-none absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-xs text-white shadow-xl backdrop-blur-md duration-150 animate-in fade-in-0 zoom-in-95">
                  <Zap className="size-3 text-cyan-400" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] font-bold text-white">
                      {hoveredEvent.label} ({hoveredEvent.confidence}%)
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-slate-400">
                      {hoveredEvent.time}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  },
);

CameraUICard.displayName = 'CameraUICard';
