import {
  Camera,
  Maximize2,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useNotifications } from '@/components/ui/notifications';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import {
  useCameraEvents,
  type CameraLiveEvent,
} from '@/features/cameras/live/api/get-camera-events';
import { saveCameraSnapshot } from '@/features/cameras/live/api/snapshot-service';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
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

export const CameraUICard: React.FC<CameraUICardProps> = ({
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

  // Sync with global mute toggle
  useEffect(() => {
    setIsAudioMuted(isGlobalMuted);
  }, [isGlobalMuted]);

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

      // Render a synthetic frame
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
        ctx.fillText(`CODEC: H.264 / WebRTC · FPS: 30 · NPU: ~3.8ms`, 35, 105);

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
          message: `Saved high-res snapshot for ${camera.name}.`,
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
        'group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.04),0_1px_2px_-1px_rgba(0,0,0,0.04)] transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_4px_12px_-2px_rgba(0,0,0,0.08),0_2px_6px_-1px_rgba(0,0,0,0.04)]',
      )}
    >
      {/* ────────────────────────────────────────────────────────
          A. Integrated Video Surface & Overlays
          ──────────────────────────────────────────────────────── */}
      <div className="relative aspect-video w-full select-none overflow-hidden bg-slate-950">
        <StreamPlayer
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

        {/* Camera Flash Animation Overlay */}
        {isFlashing ? (
          <div className="animate-camera-flash pointer-events-none absolute inset-0 z-40 bg-white" />
        ) : null}

        {/* Top Header Overlay Bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-black/85 via-black/40 to-transparent p-3 text-white">
          {/* Left: Live indicator + Camera Name + Location */}
          <div className="pointer-events-auto flex max-w-[65%] items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider backdrop-blur-md ring-1 ring-inset',
                camera.status === 'Online'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40'
                  : camera.status === 'Connecting'
                    ? 'bg-amber-500/20 text-amber-300 ring-amber-500/40'
                    : 'bg-red-500/20 text-red-300 ring-red-500/40',
              )}
            >
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  camera.status === 'Online' &&
                    'animate-pulse bg-emerald-400 shadow-[0_0_6px_#34d399]',
                  camera.status === 'Connecting' && 'animate-ping bg-amber-400',
                  camera.status === 'Error' && 'bg-red-400',
                )}
                aria-hidden="true"
              />
              {camera.status === 'Online'
                ? 'LIVE'
                : camera.status.toUpperCase()}
            </span>

            <div className="min-w-0">
              <h3 className="truncate text-xs font-bold text-white drop-shadow-md">
                {camera.name}
              </h3>
              <div className="flex items-center gap-1.5 truncate text-[10px] font-medium text-slate-300">
                {camera.room ? <span>{camera.room}</span> : null}
                {camera.room && camera.zone ? <span>·</span> : null}
                {camera.zone ? (
                  <span className="text-cyan-300">{camera.zone}</span>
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
                setIsAudioMuted((prev) => !prev);
              }}
              title={isAudioMuted ? 'Unmute camera audio' : 'Mute camera audio'}
              aria-label={
                isAudioMuted ? 'Unmute camera audio' : 'Mute camera audio'
              }
              className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-slate-300 backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/80 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
            >
              {isAudioMuted ? (
                <VolumeX className="size-3.5" aria-hidden="true" />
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
              className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-slate-300 backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/80 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
            >
              <Camera className="size-3.5" aria-hidden="true" />
            </button>

            {/* Expand / Live View Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLive(camera);
              }}
              title="Open Fullscreen Live Modal & PTZ"
              aria-label="Open Fullscreen Live Modal"
              className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-slate-300 backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-black/80 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white active:scale-[0.93]"
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────
          B. Bottom Metadata & Mini-Timeline Scrubber Bar
          ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2.5 border-t border-slate-100 bg-white p-3.5 text-slate-900">
        {/* Telemetry & Quick Labels */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-500">
            <span className="font-semibold text-emerald-600">WebRTC</span>
            <span>·</span>
            <span>30 FPS</span>
            <span>·</span>
            <span>2.4 Mbps</span>
            <span>·</span>
            <span className="text-cyan-600">~3.8ms NPU</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenDetails(camera)}
              title="Camera Settings & Stream Config"
              aria-label="Camera Settings"
              className="flex size-6 items-center justify-center rounded text-slate-400 transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 active:scale-[0.93]"
            >
              <Settings className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(camera)}
              title="Delete Camera"
              aria-label="Delete Camera"
              className="flex size-6 items-center justify-center rounded text-slate-400 transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-red-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-600 active:scale-[0.93]"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 1-Hour Mini-Activity Scrubber */}
        {density === 'comfortable' ? (
          <div className="relative pt-1">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
              <span>-60m</span>
              <span className="font-semibold text-slate-600">
                1h Activity Timeline
              </span>
              <span>LIVE</span>
            </div>

            {/* Timeline track */}
            <div className="relative h-2 w-full rounded-full border border-slate-200 bg-slate-100">
              {/* Green gradient live background */}
              <div className="size-full rounded-full bg-slate-100" />

              {/* Event Tick Marks */}
              {events.map((evt) => {
                // Map offset (0 to 3600 sec) to percentage (0% to 100%)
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
                      'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 size-2.5 rounded-full transition-[transform,box-shadow] duration-150 hover:scale-150 active:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                      isPerson && 'bg-cyan-500 ring-2 ring-cyan-200 shadow-sm',
                      isVehicle &&
                        'bg-amber-500 ring-2 ring-amber-200 shadow-sm',
                      !isPerson &&
                        !isVehicle &&
                        'bg-emerald-500 ring-2 ring-emerald-200',
                    )}
                  />
                );
              })}
            </div>

            {/* Hover Tooltip for Timeline Tick */}
            {hoveredEvent ? (
              <div className="pointer-events-none absolute -top-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-slate-200 bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-xl duration-150 animate-in fade-in-0 zoom-in-95">
                <Zap className="size-3 text-cyan-400" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold text-white">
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
};
