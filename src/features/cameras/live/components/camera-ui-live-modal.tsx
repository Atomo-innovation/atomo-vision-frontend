import {
  Activity,
  Bell,
  Camera,
  Car,
  ChevronDown,
  Circle,
  Crosshair,
  Mic,
  MicOff,
  Radio,
  StopCircle,
  User,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { IncidentReplayModal } from '@/features/cameras/components/incident-replay-modal';
import {
  useCameraEvents,
  type CameraLiveEvent,
  type CameraLiveEventKind,
} from '@/features/cameras/live/api/get-camera-events';
import { saveCameraSnapshot } from '@/features/cameras/live/api/snapshot-service';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { cn } from '@/utils/cn';

type CameraUILiveModalProps = {
  camera: AdoptedCamera | null;
  open: boolean;
  onClose: () => void;
  onSwitchCamera?: (camera: AdoptedCamera) => void;
  allCameras?: AdoptedCamera[];
};

export const CameraUILiveModal: React.FC<CameraUILiveModalProps> = ({
  camera,
  open,
  onClose,
  onSwitchCamera,
  allCameras = [],
}) => {
  const { addNotification } = useNotifications();
  const eventsQuery = useCameraEvents({ cameraId: camera?.id || '' });
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);

  // UI States
  const [qualityProfile, setQualityProfile] = useState<'hd' | 'sd'>('hd');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [isIntercomActive, setIsIntercomActive] = useState(false);
  const [showPtzWidget, setShowPtzWidget] = useState(true);
  const [eventFilter, setEventFilter] = useState<'All' | CameraLiveEventKind>(
    'All',
  );
  const [replayEvent, setReplayEvent] = useState<CameraLiveEvent | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  // Digital PTZ state
  const [ptzZoom, setPtzZoom] = useState(1);
  const [, setPtzPan] = useState({ x: 0, y: 0 });

  // Escape key listener & body lock
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (replayEvent) setReplayEvent(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, replayEvent]);

  // Recording Timer (30s manual evidence clip)
  useEffect(() => {
    if (!isRecording) {
      setRecordSec(0);
      return;
    }

    const interval = setInterval(() => {
      setRecordSec((prev) => {
        if (prev >= 30) {
          setIsRecording(false);
          addNotification({
            type: 'success',
            title: '30s Clip Saved',
            message: `Recorded evidence video stored in surveillance archive.`,
          });
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording, addNotification]);

  // Snapshot capture
  const handleCaptureSnapshot = useCallback(() => {
    if (!camera) return;

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, 1280, 720);

      // Gradient background
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      // Clean forensic header
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(camera.name, 48, 56);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(
        `Zone: ${camera.room || 'General'} · Timestamp: ${new Date().toISOString()}`,
        48,
        86,
      );
      ctx.fillText(`WebRTC 1080p HD · 30 FPS`, 48, 110);

      const dataUrl = canvas.toDataURL('image/png');
      saveCameraSnapshot({
        cameraId: camera.id,
        cameraName: camera.name,
        room: camera.room,
        dataUrl,
        label: 'Inspection Frame',
        confidence: 98.5,
      });

      addNotification({
        type: 'success',
        title: 'Snapshot Saved',
        message: `High-res frame archived to Evidence Gallery.`,
      });
    }
  }, [camera, addNotification]);

  // Presets jump
  const handleJumpPreset = (
    presetName: string,
    dx: number,
    dy: number,
    zoomLevel: number,
  ) => {
    setActivePreset(presetName);
    setPtzPan({ x: dx, y: dy });
    setPtzZoom(zoomLevel);
    addNotification({
      type: 'info',
      title: `Preset: ${presetName}`,
      message: `Camera position adjusted.`,
    });
  };

  // Filtered incident events
  const filteredEvents = useMemo(() => {
    if (eventFilter === 'All') return events;
    return events.filter((e) => e.kind === eventFilter);
  }, [events, eventFilter]);

  const getEventIcon = (kind: CameraLiveEventKind) => {
    switch (kind) {
      case 'Person':
        return (
          <User className="size-3.5 text-emerald-400" aria-hidden="true" />
        );
      case 'Vehicle':
        return <Car className="size-3.5 text-amber-400" aria-hidden="true" />;
      case 'Doorbell':
        return <Bell className="size-3.5 text-cyan-400" aria-hidden="true" />;
      default:
        return (
          <Activity className="size-3.5 text-sky-400" aria-hidden="true" />
        );
    }
  };

  if (!open || !camera) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 duration-150 animate-in fade-in-0 sm:p-4 md:p-6">
      <button
        type="button"
        aria-label="Close live modal"
        className="absolute inset-0 cursor-pointer bg-black/85 backdrop-blur-md"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${camera.name} Live View`}
        className="relative z-10 flex size-full max-h-[95vh] max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.7)] duration-150 animate-in zoom-in-95"
      >
        {/* ────────────────────────────────────────────────────────
            Top Bar
            ──────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <Video className="size-5" aria-hidden="true" />
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                {allCameras.length > 1 && onSwitchCamera ? (
                  <div className="relative">
                    <select
                      value={camera.id}
                      onChange={(e) => {
                        const target = allCameras.find(
                          (c) => c.id === e.target.value,
                        );
                        if (target) onSwitchCamera(target);
                      }}
                      aria-label="Switch camera view"
                      className="appearance-none rounded-xl border border-slate-700/80 bg-slate-950 py-1.5 pl-3 pr-8 text-xs font-bold text-white shadow-sm outline-none transition-colors hover:border-slate-500 focus-visible:border-emerald-500"
                    >
                      {allCameras.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.room || 'General'})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <h2 className="text-base font-bold tracking-tight text-white">
                    {camera.name}
                  </h2>
                )}

                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 shadow-sm">
                  <span
                    className="size-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]"
                    aria-hidden="true"
                  />
                  LIVE WEBRTC
                </span>
              </div>
              <p className="text-xs font-medium text-slate-400">
                {camera.room || 'Main Room'} · {camera.model || '1080p Dome'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Stream Quality Switcher Capsule */}
            <div
              className="flex rounded-xl border border-slate-700/80 bg-slate-950 p-0.5 shadow-inner"
              role="group"
              aria-label="Stream quality switcher"
            >
              <button
                type="button"
                onClick={() => setQualityProfile('hd')}
                aria-pressed={qualityProfile === 'hd'}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-bold transition-[background-color,color,box-shadow] duration-150 active:scale-[0.97]',
                  qualityProfile === 'hd'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white',
                )}
              >
                HD 1080p
              </button>
              <button
                type="button"
                onClick={() => setQualityProfile('sd')}
                aria-pressed={qualityProfile === 'sd'}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-bold transition-[background-color,color,box-shadow] duration-150 active:scale-[0.97]',
                  qualityProfile === 'sd'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white',
                )}
              >
                SD 720p
              </button>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="flex size-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-400 transition-[background-color,color,transform] duration-150 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.96]"
              title="Close Live Modal"
              aria-label="Close Live Modal"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* ────────────────────────────────────────────────────────
            2-Column Body
            ──────────────────────────────────────────────────────── */}
        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* ════ LEFT COLUMN: Live Stream & Controls ════ */}
          <div className="relative flex flex-col justify-between overflow-hidden border-r border-slate-800 bg-slate-950 p-4">
            {/* Video Container */}
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black ring-1 ring-slate-800">
              <StreamPlayer
                camera={camera}
                quality={qualityProfile === 'hd' ? 'High' : 'Low'}
                protocol="WebRTC"
                showControls={false}
                showTopHud={false}
                showTelemetryHUD={false}
                showAiOverlay={true}
                enablePTZ={true}
                autoPlay={true}
                muted={isAudioMuted}
                className="size-full"
              />

              {/* Optical Lens Corner Reticles */}
              <div className="pointer-events-none absolute inset-3 z-10 opacity-60">
                <svg
                  className="absolute left-0 top-0 size-4 text-white/60"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M1 15V1H15" />
                </svg>
                <svg
                  className="absolute right-0 top-0 size-4 text-white/60"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M15 15V1H1" />
                </svg>
                <svg
                  className="absolute bottom-0 left-0 size-4 text-white/60"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M1 1V15H15" />
                </svg>
                <svg
                  className="absolute bottom-0 right-0 size-4 text-white/60"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M15 1V15H1" />
                </svg>
              </div>

              {/* Live Telemetry Badge */}
              <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-xl border border-white/10 bg-black/75 px-3 py-1.5 font-mono text-[10px] font-bold text-white/90 shadow-lg backdrop-blur-md">
                <Radio
                  className="size-3 animate-pulse text-emerald-400"
                  aria-hidden="true"
                />
                <span>30 FPS · 2.4 Mbps · ~3.8ms Latency</span>
              </div>

              {/* PTZ Controller Widget */}
              {showPtzWidget ? (
                <div className="absolute right-3 top-3 z-20 flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-950/90 p-3 text-white shadow-xl backdrop-blur-md">
                  <div className="flex w-full items-center justify-between gap-2 border-b border-white/10 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>PTZ Control</span>
                    <span className="font-mono text-emerald-400">
                      {ptzZoom.toFixed(1)}x
                    </span>
                  </div>

                  {/* 4-Way D-Pad */}
                  <div className="my-1 flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPtzPan((p) => ({ ...p, y: p.y + 10 }))}
                      className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 active:scale-[0.95]"
                      title="Pan Up"
                      aria-label="Pan camera up"
                    >
                      ▲
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setPtzPan((p) => ({ ...p, x: p.x + 10 }))
                        }
                        className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 active:scale-[0.95]"
                        title="Pan Left"
                        aria-label="Pan camera left"
                      >
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPtzPan({ x: 0, y: 0 });
                          setPtzZoom(1);
                          setActivePreset(null);
                        }}
                        className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-[10px] font-bold text-white hover:bg-emerald-500 active:scale-[0.95]"
                        title="Reset Pan & Zoom"
                        aria-label="Reset pan and zoom to center"
                      >
                        CTR
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPtzPan((p) => ({ ...p, x: p.x - 10 }))
                        }
                        className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 active:scale-[0.95]"
                        title="Pan Right"
                        aria-label="Pan camera right"
                      >
                        ▶
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPtzPan((p) => ({ ...p, y: p.y - 10 }))}
                      className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 active:scale-[0.95]"
                      title="Pan Down"
                      aria-label="Pan camera down"
                    >
                      ▼
                    </button>
                  </div>

                  {/* Optical Zoom Controls */}
                  <div className="flex w-full items-center justify-between gap-1 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() => setPtzZoom((z) => Math.max(1, z - 0.5))}
                      disabled={ptzZoom <= 1}
                      className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-white hover:bg-slate-700 active:scale-[0.95] disabled:opacity-40"
                      title="Zoom Out"
                      aria-label="Zoom out"
                    >
                      -
                    </button>
                    <span className="text-[10px] font-bold text-slate-300">
                      ZOOM
                    </span>
                    <button
                      type="button"
                      onClick={() => setPtzZoom((z) => Math.min(4, z + 0.5))}
                      disabled={ptzZoom >= 4}
                      className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-xs font-bold text-white hover:bg-slate-700 active:scale-[0.95] disabled:opacity-40"
                      title="Zoom In"
                      aria-label="Zoom in"
                    >
                      +
                    </button>
                  </div>

                  {/* Presets */}
                  <div className="flex w-full flex-col gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleJumpPreset('Preset 1: Gate', 15, -10, 1.8)
                      }
                      aria-label="Jump to Preset 1: Gate"
                      className={cn(
                        'w-full rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors text-left border',
                        activePreset === 'Preset 1: Gate'
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800',
                      )}
                    >
                      Preset 1: Gate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleJumpPreset('Preset 2: Door', -20, 5, 2.2)
                      }
                      aria-label="Jump to Preset 2: Door"
                      className={cn(
                        'w-full rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors text-left border',
                        activePreset === 'Preset 2: Door'
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800',
                      )}
                    >
                      Preset 2: Door
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Recording Indicator Overlay */}
              {isRecording ? (
                <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-xl border border-red-500/50 bg-red-950/80 px-3 py-1.5 text-xs font-bold text-red-300 shadow-lg backdrop-blur-md">
                  <span
                    className="size-2.5 rounded-full bg-red-500"
                    aria-hidden="true"
                  />
                  <span>
                    REC 00:{String(recordSec).padStart(2, '0')} / 00:30
                  </span>
                </div>
              ) : null}
            </div>

            {/* Forensic Action Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111827] p-3 shadow-lg">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Snapshot Capture */}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCaptureSnapshot}
                  aria-label="Capture snapshot frame"
                  className="border border-white/10 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700 active:scale-[0.96]"
                >
                  <Camera
                    className="mr-1.5 size-3.5 text-emerald-400"
                    aria-hidden="true"
                  />
                  Instant Snapshot
                </Button>

                {/* 30s Video Clip Recording */}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsRecording((prev) => !prev)}
                  aria-label={
                    isRecording
                      ? 'Stop manual recording'
                      : 'Record 30 second clip'
                  }
                  className={cn(
                    'text-xs font-semibold active:scale-[0.96] transition-all',
                    isRecording
                      ? 'bg-red-600 text-white hover:bg-red-500 border border-red-500'
                      : 'bg-slate-800 text-white hover:bg-slate-700 border border-white/10',
                  )}
                >
                  {isRecording ? (
                    <StopCircle
                      className="mr-1.5 size-3.5 text-white"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="mr-1.5 size-3.5 fill-red-400 text-red-400"
                      aria-hidden="true"
                    />
                  )}
                  {isRecording ? 'Stop Recording' : 'Record 30s Clip'}
                </Button>

                {/* Two-Way Talk Intercom Button */}
                <button
                  type="button"
                  onMouseDown={() => setIsIntercomActive(true)}
                  onMouseUp={() => setIsIntercomActive(false)}
                  onTouchStart={() => setIsIntercomActive(true)}
                  onTouchEnd={() => setIsIntercomActive(false)}
                  aria-label={
                    isIntercomActive
                      ? 'Transmitting audio'
                      : 'Push and hold to talk'
                  }
                  className={cn(
                    'flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all select-none active:scale-[0.96]',
                    isIntercomActive
                      ? 'border-cyan-400 bg-cyan-950 text-cyan-300'
                      : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700',
                  )}
                  title="Push and hold to talk"
                >
                  {isIntercomActive ? (
                    <Mic className="size-4 text-cyan-300" aria-hidden="true" />
                  ) : (
                    <MicOff
                      className="size-4 text-slate-400"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {isIntercomActive ? 'Transmitting...' : 'Push to Talk'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Audio Mute/Unmute */}
                <button
                  type="button"
                  onClick={() => setIsAudioMuted((m) => !m)}
                  aria-label={
                    isAudioMuted ? 'Unmute camera audio' : 'Mute camera audio'
                  }
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border transition-[background-color,color,transform] duration-150 hover:bg-slate-700 active:scale-[0.96]',
                    isAudioMuted
                      ? 'border-white/10 bg-slate-800 text-slate-400'
                      : 'bg-cyan-950 text-cyan-300 border-cyan-500/40',
                  )}
                  title={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                >
                  {isAudioMuted ? (
                    <VolumeX className="size-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="size-4" aria-hidden="true" />
                  )}
                </button>

                {/* PTZ Widget Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPtzWidget((w) => !w)}
                  aria-label={showPtzWidget ? 'Hide PTZ pad' : 'Show PTZ pad'}
                  aria-pressed={showPtzWidget}
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border transition-[background-color,color,transform] duration-150 hover:bg-slate-700 active:scale-[0.96]',
                    showPtzWidget
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                      : 'border-white/10 bg-slate-800 text-slate-400',
                  )}
                  title="Toggle PTZ Pad"
                >
                  <Crosshair className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* ════ RIGHT COLUMN: AI Incident Feed ════ */}
          <aside className="flex min-h-0 flex-col bg-[#0F172A] p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold tracking-wide text-white">
                  Detection Incidents
                </h3>
                <p className="text-xs font-medium text-slate-400">
                  {filteredEvents.length} recorded event
                  {filteredEvents.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            {/* Filter Pills */}
            <div
              className="no-scrollbar my-3 flex items-center gap-1.5 overflow-x-auto pb-1"
              role="group"
              aria-label="Incident category filters"
            >
              {(
                ['All', 'Person', 'Vehicle', 'Motion', 'Doorbell'] as const
              ).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setEventFilter(filter)}
                  aria-pressed={eventFilter === filter}
                  aria-label={`Filter incidents by ${filter}`}
                  className={cn(
                    'rounded-full px-3 py-1 text-[11px] font-semibold transition-all active:scale-[0.95] shrink-0',
                    eventFilter === filter
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200 border border-white/5',
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>

            {/* Events List */}
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filteredEvents.map((event) => (
                <div
                  key={event.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setReplayEvent(event)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setReplayEvent(event);
                    }
                  }}
                  aria-label={`Incident: ${event.label} in ${event.zone} at ${event.time}. ${event.confidence}% confidence. Click or press Enter to replay clip.`}
                  className="group relative flex cursor-pointer flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/90 p-3.5 shadow-sm transition-[border-color,background-color,transform] duration-150 ease-out hover:border-emerald-500/50 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.98]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-xl border border-white/10 bg-slate-800">
                        {getEventIcon(event.kind)}
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-white transition-colors group-hover:text-emerald-300">
                          {event.label}
                        </h4>
                        <p className="text-[10px] font-medium text-slate-400">
                          {event.zone}
                        </p>
                      </div>
                    </div>

                    <span className="text-[10px] tabular-nums text-slate-400">
                      {event.time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[10px] text-slate-400">
                    <span className="font-semibold text-emerald-400">
                      {event.confidence}% Confidence
                    </span>
                    <span className="font-semibold text-slate-300 transition-colors group-hover:text-emerald-400">
                      Replay Clip →
                    </span>
                  </div>
                </div>
              ))}

              {filteredEvents.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No detection events recorded for this category.
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      </div>

      {/* Incident Replay Modal */}
      {replayEvent ? (
        <IncidentReplayModal
          event={replayEvent}
          cameraName={camera.name}
          onClose={() => setReplayEvent(null)}
        />
      ) : null}
    </div>,
    document.body,
  );
};
