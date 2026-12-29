import {
  Camera as CameraIcon,
  Crosshair,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  Play,
  Radio,
  RefreshCw,
  ServerOff,
  Sliders,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useNotifications } from '@/components/ui/notifications';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { saveCameraSnapshot } from '@/features/cameras/live/api/snapshot-service';
import {
  extractStreamNameFromRtsp,
  resolveStreamEndpoints,
} from '@/features/cameras/live/api/stream-service';
import type {
  StreamEngine,
  StreamProtocol as ServiceStreamProtocol,
  StreamStatus as ServiceStreamStatus,
} from '@/features/cameras/live/api/stream-types';
import { useStream } from '@/features/cameras/live/api/use-stream';
import { DetectionOverlay } from '@/features/cameras/live/components/detection-overlay';
import { SimulatedCameraCanvas } from '@/features/cameras/live/components/simulated-camera-canvas';
import { StreamTelemetryHUD } from '@/features/cameras/live/components/stream-telemetry-hud';
import { useMediaServers } from '@/features/media-servers/api/manage-media-servers';
import type { MediaServerDTO } from '@/types/api';
import { cn } from '@/utils/cn';

export type StreamPlayerRef = {
  captureFrame: () => string | null;
};

/* ------------------------------------------------------------------ */
/*  Types & Protocols                                                  */
/* ------------------------------------------------------------------ */

type StreamProtocol = 'WebRTC' | 'HTTP' | 'MSE' | 'Snapshot' | 'HLS' | 'MJPEG';
type StreamQuality = 'High' | 'Mid' | 'Low';
export type StreamStatus =
  | 'connecting'
  | 'live'
  | 'stalled'
  | 'error'
  | 'no_media_server'
  | 'rtsp_bridge_notice';

export { resolveStreamEndpoints as resolveStreamSources };

type StreamPlayerProps = {
  camera: AdoptedCamera;
  mediaServer?: MediaServerDTO | null;
  protocol?: StreamProtocol;
  engine?: StreamEngine;
  quality?: StreamQuality;
  showControls?: boolean;
  showTelemetry?: boolean;
  showTelemetryHUD?: boolean;
  showTopHud?: boolean;
  showAiOverlay?: boolean;
  allowedClasses?: string[];
  fallbackFrameDimensions?: { width: number; height: number } | null;
  enablePTZ?: boolean;
  isSubStream?: boolean;
  aspectRatio?: 'fill' | 'video' | 'auto' | string;
  autoPlay?: boolean;
  muted?: boolean;
  className?: string;
  onSnapshot?: (dataUrl: string) => void;
  onStatusChange?: (status: StreamStatus) => void;
};

/* ------------------------------------------------------------------ */
/*  Helper: Map UI protocol name to service-layer protocol             */
/* ------------------------------------------------------------------ */

function uiProtocolToService(p: StreamProtocol): ServiceStreamProtocol {
  switch (p) {
    case 'WebRTC':
      return 'webrtc';
    case 'MJPEG':
      return 'mjpeg';
    case 'HTTP':
    case 'HLS':
    case 'MSE':
    case 'Snapshot':
    default:
      return 'http';
  }
}

function serviceProtocolToLabel(
  p: ServiceStreamProtocol | 'simulated',
): string {
  switch (p) {
    case 'webrtc':
      return 'WebRTC (Live)';
    case 'mjpeg':
      return 'MJPEG Stream';
    case 'http':
      return 'HTTP Video';
    case 'simulated':
    default:
      return 'Simulated';
  }
}



/* ------------------------------------------------------------------ */
/*  StreamPlayer Component                                             */
/* ------------------------------------------------------------------ */

export const StreamPlayer = React.memo(
  React.forwardRef<StreamPlayerRef, StreamPlayerProps>(
    (
      {
        camera,
        mediaServer: mediaServerProp,
        protocol = 'WebRTC',
        engine,
        quality = 'High',
        showControls = true,
        showTelemetry = true,
        showTelemetryHUD,
        showTopHud = true,
        showAiOverlay = true,
        allowedClasses,
        fallbackFrameDimensions,
        enablePTZ = true,
        isSubStream = false,
        aspectRatio,
        autoPlay = true,
        muted = true,
        className,
        onSnapshot,
        onStatusChange,
      }: StreamPlayerProps,
      ref,
    ) => {
      const isTelemetryVisible =
        showTelemetryHUD !== undefined ? showTelemetryHUD : showTelemetry;
      const { addNotification } = useNotifications();
      const videoRef = useRef<HTMLVideoElement | null>(null);

      const mediaServersQuery = useMediaServers({
        queryConfig: {
          enabled: Boolean(camera.mediaServerId) && mediaServerProp === undefined,
        },
      });

      const assignedMediaServer = useMemo(() => {
        if (mediaServerProp !== undefined) return mediaServerProp;
        if (!camera.mediaServerId) return null;
        return (
          (mediaServersQuery.data ?? []).find(
            (s) => s.media_server_id === camera.mediaServerId,
          ) ?? null
        );
      }, [mediaServerProp, camera.mediaServerId, mediaServersQuery.data]);

      const isMediaServerLoading =
        mediaServerProp === undefined &&
        Boolean(camera.mediaServerId) &&
        mediaServersQuery.isLoading;

      // ─── Stream Connection via Service Layer ───
      const {
        connection,
        protocol: activeProtocol,
        status: streamStatus,
        error: streamError,
        tier,
        switchProtocol,
        reconnect,
        containerRef,
        isVisible,
        setEnableAudio,
        qualityProfile,
        setQualityProfile,
      } = useStream({
        cameraId: camera.id,
        rtspUrl: camera.rtspUrl,
        mediaServer: assignedMediaServer,
        isMediaServerLoading,
        preferredProtocol: uiProtocolToService(protocol),
        qualityProfile: isSubStream ? 'sd' : quality === 'Low' ? 'sd' : 'hd',
        autoConnect: autoPlay,
        cameraStatus: camera.status,
        cameraErrorMessage: camera.errorMessage,
        engine: engine ?? assignedMediaServer?.type,
      });

      // Map service status to component status.
      const mapServiceStatus = (s: ServiceStreamStatus): StreamStatus => {
        if (s === 'no_media_server') return 'no_media_server';
        if (tier === 'preview-standby') return 'connecting';
        if (s === 'rtsp_bridge_notice') return 'rtsp_bridge_notice';
        if (s === 'live') return 'live';
        if (s === 'stalled') return 'stalled';
        if (s === 'error' || s === 'disconnected') return 'error';
        return 'connecting';
      };

      const status: StreamStatus = mapServiceStatus(streamStatus);

      useEffect(() => {
        onStatusChange?.(status);
      }, [status, onStatusChange]);

      // Active playback mode (for protocol switcher UI)
      const activeMode = activeProtocol;
      const activeProtocolLabel = serviceProtocolToLabel(activeProtocol);

      // ─── Attach MediaStream / URL to video element ───
      useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const safePlay = () => {
          try {
            const promise = video.play();
            if (promise && typeof promise.catch === 'function') {
              promise.catch(() => { });
            }
          } catch {
            // ignore synchronous playback errors in test / muted policy
          }
        };

        if (connection.mediaStream) {
          if (video.srcObject !== connection.mediaStream) {
            console.debug('[StreamPlayer] Attaching MediaStream to video', {
              streamId: connection.mediaStream.id,
              tracks: connection.mediaStream.getTracks().map((track) => ({
                kind: track.kind,
                id: track.id,
                readyState: track.readyState,
                enabled: track.enabled,
                muted: track.muted,
              })),
            });

            video.srcObject = connection.mediaStream;
          }

          video.removeAttribute('src');

          if (autoPlay && isVisible) {
            safePlay();
          }

          return;
        }
        if (connection.directUrl) {
          video.srcObject = null;

          if (video.src !== connection.directUrl) {
            video.src = connection.directUrl;
            video.load();
          }

          if (autoPlay && isVisible) {
            safePlay();
          }

          return;
        }

        // IMPORTANT:
        // Do not clear src/srcObject here.
        //
        // During WebRTC reconnects the connection object can
        // temporarily have no mediaStream. Clearing src here
        // causes Chrome:
        //
        // MEDIA_ELEMENT_ERROR: Empty src attribute
        //
        // and removes the working WebRTC stream from the video.
      }, [connection.mediaStream, connection.directUrl, autoPlay, isVisible]);

      // Playback control on visibility change
      useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        if (!isVisible) {
          video.pause();
        } else if (autoPlay && status === 'live') {
          try {
            const promise = video.play();
            if (promise && typeof promise.catch === 'function') {
              promise.catch(() => { });
            }
          } catch {
            // ignore
          }
        }
      }, [autoPlay, isVisible, status]);

      // Per-camera playback diagnostics. A WebRTC peer can reach "connected"
      // while the browser still has no decodable video frames. Capture the
      // actual media-element state so a black tile is not mistaken for a
      // healthy stream during cross-device troubleshooting.
      useEffect(() => {
        const video = videoRef.current;
        if (!video || activeMode !== 'webrtc' || !isVisible) return;

        const report = (eventName: string) => {
          const tracks = connection.mediaStream?.getVideoTracks() ?? [];
          console.debug('[StreamPlayer] Video diagnostics', {
            cameraId: camera.id,
            cameraName: camera.name,
            event: eventName,
            readyState: video.readyState,
            networkState: video.networkState,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            paused: video.paused,
            currentTime: video.currentTime,
            error: video.error
              ? { code: video.error.code, message: video.error.message }
              : null,
            tracks: tracks.map((track) => ({
              id: track.id,
              readyState: track.readyState,
              enabled: track.enabled,
              muted: track.muted,
            })),
          });
        };

        const events = [
          'loadstart',
          'loadedmetadata',
          'loadeddata',
          'canplay',
          'playing',
          'waiting',
          'stalled',
          'suspend',
          'error',
          'emptied',
        ] as const;
        const handlers = events.map((eventName) => {
          const handler = () => report(eventName);
          video.addEventListener(eventName, handler);
          return [eventName, handler] as const;
        });

        report('diagnostic-start');
        const intervalId = window.setInterval(() => report('periodic-sample'), 5000);

        return () => {
          window.clearInterval(intervalId);
          handlers.forEach(([eventName, handler]) => {
            video.removeEventListener(eventName, handler);
          });
        };
      }, [camera.id, camera.name, connection.mediaStream, activeMode, isVisible]);

      // ─── Anti-Drift Clock Sync Guard (Pinned to Live Edge) ───
      // Gated on isVisible to prevent 100+ background timers when cameras
      // are scrolled off-screen in large camera inventories.
      useEffect(() => {
        const video = videoRef.current;
        if (
          !video ||
          status !== 'live' ||
          activeMode !== 'webrtc' ||
          !isVisible
        )
          return;

        const driftInterval = setInterval(() => {
          if (!video.buffered || video.buffered.length === 0) return;
          try {
            const bufferEnd = video.buffered.end(video.buffered.length - 1);
            const drift = bufferEnd - video.currentTime;

            // If stream is lagging by > 250ms behind live edge, speed up slightly to catch up
            if (drift > 0.25 && drift < 5.0) {
              video.playbackRate = 1.06;
            } else if (drift >= 5.0) {
              // Severe lag (e.g. after background tab suspension) - jump to live edge
              video.currentTime = bufferEnd - 0.05;
              video.playbackRate = 1.0;
            } else if (video.playbackRate !== 1.0) {
              video.playbackRate = 1.0;
            }
          } catch {
            // Ignore transient buffer query errors
          }
        }, 1000);

        return () => clearInterval(driftInterval);
      }, [status, activeMode, isVisible]);

      // ─── Component-local UI State ───
      const [isMuted, setIsMuted] = useState(muted);
      const [isFullscreen, setIsFullscreen] = useState(false);
      const [isFlashing, setIsFlashing] = useState(false);
      const [showPtzPad, setShowPtzPad] = useState(false);
      const [showRtspHelp, setShowRtspHelp] = useState(false);
      const [isNpuOverlayActive, setIsNpuOverlayActive] =
        useState(showAiOverlay);
      const [confidenceThreshold, setConfidenceThreshold] = useState(0.25);
      const [activeTargets, setActiveTargets] = useState<{
        count: number;
        classes: string[];
      }>({ count: 0, classes: [] });

      const handleDetectionsChange = useCallback(
        (count: number, classes: string[]) => {
          setActiveTargets({ count, classes });
        },
        [],
      );

      const cycleConfidence = useCallback(() => {
        setConfidenceThreshold((curr) => {
          if (curr === 0.25) return 0.3;
          if (curr === 0.3) return 0.5;
          if (curr === 0.5) return 0.75;
          return 0.25;
        });
      }, []);

      useEffect(() => {
        setIsNpuOverlayActive(showAiOverlay);
      }, [showAiOverlay]);

      // Digital PTZ Transform State
      const [zoom, setZoom] = useState(1);
      const [pan, setPan] = useState({ x: 0, y: 0 });
      const [isDragging, setIsDragging] = useState(false);
      const dragStartRef = useRef({ x: 0, y: 0 });
      const panStartRef = useRef({ x: 0, y: 0 });

      // ─── Realtime AI Detection WebSocket Layer ───
      const streamName = useMemo(
        () => extractStreamNameFromRtsp(camera.rtspUrl, camera.id),
        [camera.rtspUrl, camera.id],
      );

      // Canonical subscription identifier is the database camera_id.
      // Display/stream names are listen-only aliases so detections keyed by an
      // alias still resolve without ever subscribing using camera_name.
      const cameraAliases = useMemo(() => {
        const ids = new Set<string>();
        if (camera.name) ids.add(String(camera.name));
        if (streamName) ids.add(String(streamName));
        if (camera.rtspUrl) {
          ids.add(camera.rtspUrl);
          const clean = camera.rtspUrl.trim().replace(/\/+$/, '');
          const last = clean.split('/').pop();
          if (last) ids.add(last);
        }
        // Common NATS AI stream aliases (e.g. Cam-1, cam-1, stream1)
        ids.add('Cam-1');
        ids.add('cam-1');
        ids.add('cam_1');
        ids.add('camera_1');
        ids.add('stream1');
        // Never treat the canonical id itself as an alias
        ids.delete(String(camera.id ?? ''));
        return Array.from(ids).filter(Boolean);
      }, [camera.id, camera.name, camera.rtspUrl, streamName]);

      // Fullscreen change listener
      useEffect(() => {
        const handleFullscreenChange = () => {
          setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => {
          document.removeEventListener(
            'fullscreenchange',
            handleFullscreenChange,
          );
        };
      }, []);

      // ─── Digital PTZ & Pan/Zoom Handlers (Memoized & rAF Throttled) ───
      const handleZoomIn = useCallback(
        () => setZoom((z) => Math.min(z + 0.5, 4)),
        [],
      );
      const handleZoomOut = useCallback(
        () =>
          setZoom((z) => {
            const next = Math.max(z - 0.5, 1);
            if (next === 1) setPan({ x: 0, y: 0 });
            return next;
          }),
        [],
      );
      const handleResetZoom = useCallback(() => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }, []);

      const nudgePan = useCallback((dx: number, dy: number) => {
        setPan((p) => ({
          x: Math.max(-50, Math.min(50, p.x + dx)),
          y: Math.max(-50, Math.min(50, p.y + dy)),
        }));
      }, []);

      // Pan via mouse drag when zoomed with rAF throttling
      useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let rafId: number | null = null;

        const onWheel = (e: WheelEvent) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            if (e.deltaY < 0) {
              setZoom((z) => Math.min(z + 0.25, 4));
            } else {
              setZoom((z) => {
                const next = Math.max(z - 0.25, 1);
                if (next === 1) setPan({ x: 0, y: 0 });
                return next;
              });
            }
          }
        };

        const onMouseDown = (e: MouseEvent) => {
          if (zoom > 1 && e.button === 0) {
            setIsDragging(true);
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            panStartRef.current = { ...pan };
          }
        };

        const onMouseMove = (e: MouseEvent) => {
          if (!isDragging) return;
          if (rafId !== null) return;

          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            const dx = (e.clientX - dragStartRef.current.x) / zoom;
            const dy = (e.clientY - dragStartRef.current.y) / zoom;
            setPan({
              x: Math.max(-60, Math.min(60, panStartRef.current.x + dx * 0.15)),
              y: Math.max(-60, Math.min(60, panStartRef.current.y + dy * 0.15)),
            });
          });
        };

        const onMouseUp = () => {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
          setIsDragging(false);
        };

        container.addEventListener('wheel', onWheel, { passive: false });
        container.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);

        return () => {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
          }
          container.removeEventListener('wheel', onWheel);
          container.removeEventListener('mousedown', onMouseDown);
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mouseup', onMouseUp);
        };
      }, [zoom, isDragging, pan, containerRef]);

      const toggleFullscreen = useCallback(() => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
          containerRef.current.requestFullscreen().catch(() => {
            addNotification({
              type: 'error',
              title: 'Fullscreen Error',
              message: 'Unable to enter fullscreen mode on this browser.',
            });
          });
        } else {
          document.exitFullscreen().catch(() => { });
        }
      }, [addNotification, containerRef]);

      const handleProtocolSwitch = async (mode: ServiceStreamProtocol) => {
        try {
          await switchProtocol(mode);
          addNotification({
            type: 'info',
            title: 'Switched Playback Engine',
            message: `Switched stream engine to ${serviceProtocolToLabel(mode)}.`,
          });
        } catch (err) {
          addNotification({
            type: 'error',
            title: 'Stream Engine Error',
            message: 'Unable to switch playback engine.',
          });
        }
      };

      const toggleAudio = useCallback(() => {
        setIsMuted((prev) => {
          const next = !prev;
          if (videoRef.current) {
            videoRef.current.muted = next;
          }
          if (!next) {
            setEnableAudio(true);
          }
          return next;
        });
      }, [setEnableAudio]);

      const captureFrame = useCallback((): string | null => {
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        const targetW = video && video.videoWidth > 0 ? video.videoWidth : 1920;
        const targetH =
          video && video.videoHeight > 0 ? video.videoHeight : 1080;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        if (video && video.videoWidth > 0 && video.videoHeight > 0) {
          try {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          } catch {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Forensic Telemetry Overlay
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.fillRect(0, 0, canvas.width, 90);
        ctx.fillRect(0, canvas.height - 70, canvas.width, 70);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(camera.name.toUpperCase(), 36, 45);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '20px monospace';
        ctx.fillText(new Date().toLocaleString(), 36, 75);

        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(
          `${camera.cameraType || 'RTSP'} · ${assignedMediaServer ? `${assignedMediaServer.name} (${assignedMediaServer.type})` : 'Unassigned'}`,
          36,
          canvas.height - 30,
        );

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(
          `● ${status === 'live' ? 'LIVE' : status.toUpperCase()} (${protocol} · ${quality})`,
          canvas.width - 380,
          canvas.height - 30,
        );

        return canvas.toDataURL('image/jpeg', 0.9);
      }, [camera.name, camera.cameraType, assignedMediaServer, status, protocol, quality]);

      useImperativeHandle(
        ref,
        () => ({
          captureFrame,
        }),
        [captureFrame],
      );

      const captureSnapshot = useCallback(() => {
        setIsFlashing(true);
        window.setTimeout(() => setIsFlashing(false), 200);

        const dataUrl = captureFrame();
        if (dataUrl) {
          saveCameraSnapshot({
            cameraId: camera.id,
            cameraName: camera.name,
            dataUrl,
          });
          onSnapshot?.(dataUrl);

          const filename = `${camera.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_snapshot_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`;
          const link = document.createElement('a');
          link.download = filename;
          link.href = dataUrl;
          link.click();

          addNotification({
            type: 'success',
            title: 'Evidence Snapshot Saved',
            message: `Saved snapshot to ${filename}`,
          });
        }
      }, [captureFrame, camera.id, camera.name, onSnapshot, addNotification]);

      // Multi-Stage WebRTC Fallback Badge
      const streamCascadeBadge = useMemo(() => {
        if (status === 'no_media_server') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-black/80 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-300 shadow-sm">
              <span
                className="size-1.5 rounded-full bg-slate-400"
                aria-hidden="true"
              />
              OFFLINE (NO MEDIA SERVER)
            </span>
          );
        }
        if (
          status === 'error' ||
          status === 'rtsp_bridge_notice' ||
          activeMode === 'simulated'
        ) {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-black/80 px-2.5 py-0.5 font-mono text-xs font-bold text-red-300 shadow-sm">
              <span
                className="size-1.5 rounded-full bg-red-400"
                aria-hidden="true"
              />
              OFFLINE (STANDBY)
            </span>
          );
        }
        if (status === 'connecting') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300 shadow-sm">
              <span
                className="size-1.5 rounded-full bg-amber-400"
                aria-hidden="true"
              />
              CONNECTING
            </span>
          );
        }
        if (status === 'stalled') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-orange-300 shadow-sm">
              <span
                className="size-1.5 rounded-full bg-orange-400"
                aria-hidden="true"
              />
              STALLED
            </span>
          );
        }
        if (activeMode === 'webrtc') {
          if (isSubStream || qualityProfile === 'sd') {
            return (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300 shadow-sm">
                <span
                  className="size-1.5 rounded-full bg-amber-400"
                  aria-hidden="true"
                />
                SUB-STREAM (FALLBACK)
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-400 shadow-sm">
              <span className="relative flex size-2">
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
              </span>
              LIVE (WHEP)
            </span>
          );
        }
        if (activeMode === 'http' || activeMode === 'mjpeg') {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-300 shadow-sm">
              <span
                className="size-1.5 rounded-full bg-blue-400"
                aria-hidden="true"
              />
              GATEWAY (DIRECT)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-black/60 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-400 shadow-sm">
            <span
              className="size-1.5 animate-pulse rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            LIVE
          </span>
        );
      }, [status, activeMode, isSubStream, qualityProfile]);

      return (
        <div
          ref={containerRef}
          className={cn(
            'group relative flex w-full select-none flex-col overflow-hidden rounded-xl bg-slate-950 shadow-lg',
            aspectRatio === 'fill' ? 'aspect-auto h-full' : 'aspect-video',
            enablePTZ && zoom > 1
              ? isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-default',
            className,
          )}
        >
          {/* Flash Animation */}
          <div
            className={cn(
              'pointer-events-none absolute inset-0 z-50 bg-white transition-opacity duration-200',
              isFlashing ? 'opacity-100' : 'opacity-0',
            )}
          />

          {/* Viewport Container */}
          <div
            style={{
              transform: `scale(${zoom}) translate(${pan.x / zoom}%, ${pan.y / zoom}%)`,
              transformOrigin: 'center center',
              transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            }}
            className="relative size-full overflow-hidden will-change-transform"
          >
            {/* HTML5 Video Element (plays WebRTC / HTTP Video streams) */}
            <video
              ref={videoRef}
              autoPlay={autoPlay}
              muted={isMuted}
              playsInline
              className={cn(
                'size-full object-contain',
                status === 'live' &&
                  (activeMode === 'webrtc' || activeMode === 'http')
                  ? 'block'
                  : 'hidden',
              )}
            >
              <track kind="captions" />
            </video>

            {/* MJPEG Live Stream Image Element */}
            {activeMode === 'mjpeg' && connection.mjpegUrl && (
              <img
                src={connection.mjpegUrl}
                alt={`Live video feed for ${camera.name}`}
                className={cn(
                  'size-full object-contain',
                  status === 'live' ? 'block' : 'hidden',
                )}
              />
            )}

            {/* Simulated Live Camera Canvas */}
            {activeMode === 'simulated' && status === 'live' && (
              <SimulatedCameraCanvas
                cameraName={camera.name}
                roomName={camera.room}
              />
            )}

            {/* Reticle / Standby Background Canvas when connecting / offline */}
            {status !== 'live' && (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-950">
                <div
                  className="absolute inset-0 opacity-15"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 1px 1px, #94a3b8 1px, transparent 0)',
                    backgroundSize: '32px 32px',
                  }}
                />
                <div className="pointer-events-none relative flex size-32 items-center justify-center">
                  <div className="absolute size-24 rounded-full border border-slate-700/50" />
                  <div
                    className="absolute size-2 rounded-full bg-emerald-500/80 shadow-[0_0_12px_#10b981]"
                    aria-hidden="true"
                  />
                  <div className="absolute h-full w-px bg-slate-700/40" />
                  <div className="absolute h-px w-full bg-slate-700/40" />
                </div>
              </div>
            )}

            {/* RTSP Bridge Diagnostic Overlay */}
            {status === 'rtsp_bridge_notice' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center text-white backdrop-blur-sm">
                <div className="flex size-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40">
                  <Radio className="size-6 animate-pulse" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-amber-300">
                  RTSP Gateway Required
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-300">
                  Browsers cannot decode direct{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-cyan-300">
                    rtsp://
                  </code>{' '}
                  links natively. MediaMTX Gateway bridges RTSP to WebRTC
                  (WHEP).
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRtspHelp((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700"
                  >
                    <Sliders className="size-3.5" aria-hidden="true" />
                    <span>Setup Guide</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reconnect();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500"
                  >
                    <Play className="size-3.5" aria-hidden="true" />
                    <span>Preview Simulated Feed</span>
                  </button>
                </div>

                {showRtspHelp && (
                  <div className="mt-3 max-w-lg rounded-lg border border-slate-800 bg-slate-900/90 p-3 text-left text-[11px] text-slate-300 shadow-xl">
                    <p className="mb-1 font-semibold text-white">
                      Quick MediaMTX Setup:
                    </p>
                    <p className="text-slate-400">
                      Run{' '}
                      <code className="font-mono text-emerald-400">
                        start_stream_bridge.bat
                      </code>{' '}
                      in the project root or Docker:
                    </p>
                    <pre className="mt-1 overflow-x-auto rounded bg-slate-950 p-2 font-mono text-xs text-emerald-400">
                      docker run --rm -it -e MTX_WEBRTCALLOWCROSSORIGIN=yes -p
                      8554:8554 -p 1935:1935 -p 8888:8888 -p 8889:8889 -p
                      8889:8889/udp -p 8189:8189/udp bluenviron/mediamtx:latest
                    </pre>
                    <p className="mt-1.5 text-slate-400">
                      Default WHEP endpoint is active at{' '}
                      <code className="font-mono text-cyan-300">
                        http://localhost:8889
                      </code>
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* No Media Server Assigned Overlay */}
            {status === 'no_media_server' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center text-white backdrop-blur-sm">
                <div className="flex size-12 items-center justify-center rounded-full bg-slate-800 text-slate-300 ring-1 ring-white/10">
                  <ServerOff className="size-6" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-100">
                  No media server assigned to this camera
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Edit this camera and select a registered MediaMTX or go2rtc
                  server to enable live WebRTC playback.
                </p>
              </div>
            )}

            {/* Stream Error Overlay with Protocol Switches */}
            {status === 'error' && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center text-white backdrop-blur-sm">
                <div className="flex size-12 items-center justify-center rounded-full bg-red-500/20 text-red-400 ring-1 ring-red-500/40">
                  <WifiOff className="size-6" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-red-300">
                  Stream Disconnected
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  {streamError ||
                    camera.errorMessage ||
                    'Unable to establish real-time WebRTC or WebSocket connection.'}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleProtocolSwitch('webrtc')}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    WebRTC (Low Latency)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProtocolSwitch('mjpeg')}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    MJPEG Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProtocolSwitch('http')}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    HLS Stream
                  </button>
                  <button
                    type="button"
                    onClick={reconnect}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <RefreshCw
                      className="size-3 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>Retry Connection</span>
                  </button>
                </div>
              </div>
            )}

            {/* Realtime AI Detection Bounding Box Canvas Overlay */}
            {isNpuOverlayActive &&
              status !== 'error' &&
              status !== 'no_media_server' &&
              status !== 'rtsp_bridge_notice' && (
                <DetectionOverlay
                  cameraId={camera.id ? String(camera.id) : undefined}
                  listenAliases={cameraAliases}
                  enabled={isNpuOverlayActive}
                  objectFit="contain"
                  minConfidence={confidenceThreshold}
                  allowedClasses={allowedClasses}
                  fallbackFrameDimensions={fallbackFrameDimensions}
                  onDetectionsChange={handleDetectionsChange}
                  videoRef={videoRef}
                />
              )}
          </div>

          {/* Top HUD Overlay: Stream Status, Protocol, Engine & Telemetry */}
          {showTopHud ? (
            <div className="material-hud pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-2.5 text-white">
              <div className="pointer-events-auto flex items-center gap-2">
                {/* Multi-Stage WebRTC Fallback Badge */}
                {streamCascadeBadge}

                {/* Camera Name */}
                <span className="hidden text-xs font-semibold text-white/90 drop-shadow-md sm:inline-block">
                  {camera.name}
                </span>

                {/* Protocol Engine Switcher Badge */}
                {camera.rtspUrl ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Switch Playback Engine (WebRTC <-> MJPEG <-> HTTP)"
                      aria-label={`Switch stream protocol, currently ${activeProtocolLabel}`}
                      onClick={() => {
                        const next: ServiceStreamProtocol =
                          activeMode === 'webrtc'
                            ? 'mjpeg'
                            : activeMode === 'mjpeg'
                              ? 'http'
                              : 'webrtc';
                        handleProtocolSwitch(next);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-slate-900/80 px-2 py-0.5 text-xs font-semibold tracking-wider text-slate-200 backdrop-blur-sm transition-colors hover:bg-slate-800 hover:text-white"
                    >
                      <span>{activeProtocolLabel}</span>
                      <span
                        className="text-[9px] opacity-75"
                        aria-hidden="true"
                      >
                        ⇄
                      </span>
                    </button>

                    <button
                      type="button"
                      title={`Switch Quality Profile (Currently ${qualityProfile.toUpperCase()})`}
                      aria-label={`Switch stream quality, currently ${qualityProfile.toUpperCase()}`}
                      onClick={() =>
                        setQualityProfile(qualityProfile === 'hd' ? 'sd' : 'hd')
                      }
                      className={cn(
                        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold tracking-wider backdrop-blur-sm transition-colors',
                        qualityProfile === 'hd'
                          ? 'border-emerald-500/40 bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900'
                          : 'border-amber-500/40 bg-amber-950/80 text-amber-300 hover:bg-amber-900',
                      )}
                    >
                      <span>{qualityProfile.toUpperCase()}</span>
                      <span
                        className="text-[9px] opacity-75"
                        aria-hidden="true"
                      >
                        ⚡
                      </span>
                    </button>
                  </div>
                ) : (
                  <span className="rounded border border-slate-700/50 bg-slate-800/80 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-slate-300 backdrop-blur-sm">
                    {activeProtocolLabel}
                  </span>
                )}

                {/* AI Detection Sensitivity Filter & Live Target Count */}
                {isNpuOverlayActive && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title={`AI Confidence Threshold: ${Math.round(confidenceThreshold * 100)}% (Click to cycle 30% | 50% | 75% | 90%)`}
                      aria-label={`AI Confidence Threshold: ${Math.round(confidenceThreshold * 100)}%`}
                      onClick={cycleConfidence}
                      className={cn(
                        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold tracking-wider backdrop-blur-sm transition-colors',
                        confidenceThreshold >= 0.75
                          ? 'border-fuchsia-500/40 bg-fuchsia-950/80 text-fuchsia-300 hover:bg-fuchsia-900'
                          : confidenceThreshold >= 0.5
                            ? 'border-cyan-500/40 bg-cyan-950/80 text-cyan-300 hover:bg-cyan-900'
                            : 'border-amber-500/40 bg-amber-950/80 text-amber-300 hover:bg-amber-900',
                      )}
                    >
                      <span>🎯 {Math.round(confidenceThreshold * 100)}%</span>
                    </button>

                    {activeTargets.count > 0 && (
                      <span className="inline-flex animate-pulse items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/80 px-2 py-0.5 text-xs font-semibold tracking-wider text-emerald-300 backdrop-blur-sm">
                        <span>⚡ {activeTargets.count}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {isTelemetryVisible && status === 'live' ? (
                <StreamTelemetryHUD
                  isVisible={isVisible}
                  protocolLabel={activeProtocolLabel}
                />
              ) : null}
            </div>
          ) : null}

          {/* PTZ D-Pad Overlay */}
          {showPtzPad && zoom > 1 ? (
            <div className="absolute right-4 top-16 z-30 flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-slate-950/80 p-2.5 text-white shadow-xl backdrop-blur-md">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Digital PTZ
              </p>
              <button
                type="button"
                title="Pan Up"
                aria-label="Pan Up"
                onClick={() => nudgePan(0, 10)}
                className="flex size-7 items-center justify-center rounded bg-slate-800/80 text-xs hover:bg-slate-700"
              >
                ▲
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Pan Left"
                  aria-label="Pan Left"
                  onClick={() => nudgePan(10, 0)}
                  className="flex size-7 items-center justify-center rounded bg-slate-800/80 text-xs hover:bg-slate-700"
                >
                  ◀
                </button>
                <button
                  type="button"
                  title="Reset Pan"
                  aria-label="Reset Pan"
                  onClick={handleResetZoom}
                  className="flex size-7 items-center justify-center rounded bg-slate-800/80 text-xs hover:bg-slate-700"
                >
                  ●
                </button>
                <button
                  type="button"
                  title="Pan Right"
                  aria-label="Pan Right"
                  onClick={() => nudgePan(-10, 0)}
                  className="flex size-7 items-center justify-center rounded bg-slate-800/80 text-xs hover:bg-slate-700"
                >
                  ▶
                </button>
              </div>
              <button
                type="button"
                title="Pan Down"
                aria-label="Pan Down"
                onClick={() => nudgePan(0, -10)}
                className="flex size-7 items-center justify-center rounded bg-slate-800/80 text-xs hover:bg-slate-700"
              >
                ▼
              </button>
            </div>
          ) : null}

          {/* Bottom Control Bar */}
          {showControls ? (
            <div className="material-hud pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between p-2.5 text-white transition-opacity duration-200">
              {/* Left: PTZ Zoom & Camera Info */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 1}
                  title="Zoom Out"
                  aria-label="Zoom Out"
                  className="osd-control-btn hit-target flex size-8 items-center justify-center rounded-lg text-xs font-bold disabled:opacity-40"
                >
                  -
                </button>
                <span className="min-w-9 text-center font-mono text-xs font-semibold tabular-nums text-slate-200">
                  {zoom.toFixed(1)}x
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 4}
                  title="Zoom In"
                  aria-label="Zoom In"
                  className="osd-control-btn hit-target flex size-8 items-center justify-center rounded-lg text-xs font-bold disabled:opacity-40"
                >
                  +
                </button>

                {zoom > 1 ? (
                  <button
                    type="button"
                    onClick={() => setShowPtzPad((prev) => !prev)}
                    title="Toggle PTZ Directional Pad"
                    aria-label="Toggle PTZ Directional Pad"
                    className={cn(
                      'osd-control-btn flex size-8 items-center justify-center rounded-lg',
                      showPtzPad &&
                      'border-emerald-500/50 bg-emerald-950/80 text-emerald-300',
                    )}
                  >
                    <Crosshair className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Right: Audio, Snapshot, AI Overlays, Fullscreen */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                {/* AI Detection Box Toggle */}
                <button
                  type="button"
                  onClick={() => setIsNpuOverlayActive((prev) => !prev)}
                  title={
                    isNpuOverlayActive
                      ? 'Hide NPU Detection Boxes'
                      : 'Show NPU Detection Boxes'
                  }
                  aria-label={
                    isNpuOverlayActive
                      ? 'Hide NPU Detection Boxes'
                      : 'Show NPU Detection Boxes'
                  }
                  className={cn(
                    'osd-control-btn flex size-8 items-center justify-center rounded-lg',
                    isNpuOverlayActive &&
                    'border-emerald-500/50 bg-emerald-950/80 text-emerald-300',
                  )}
                >
                  {isNpuOverlayActive ? (
                    <Eye className="size-4" aria-hidden="true" />
                  ) : (
                    <EyeOff className="size-4 opacity-60" aria-hidden="true" />
                  )}
                </button>

                {/* Audio Mute/Unmute */}
                <button
                  type="button"
                  onClick={toggleAudio}
                  title={isMuted ? 'Unmute Audio (Transceiver)' : 'Mute Audio'}
                  aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  className={cn(
                    'osd-control-btn flex size-8 items-center justify-center rounded-lg',
                    !isMuted &&
                    'border-cyan-500/50 bg-cyan-950/80 text-cyan-300',
                  )}
                >
                  {isMuted ? (
                    <VolumeX
                      className="size-4 text-slate-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Volume2
                      className="size-4 text-cyan-300"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {/* Evidence Snapshot */}
                <button
                  type="button"
                  onClick={captureSnapshot}
                  title="Capture Snapshot — Save Forensic Frame"
                  aria-label="Capture Snapshot — Save Forensic Frame"
                  className="osd-control-btn hit-target flex size-8 items-center justify-center rounded-lg"
                >
                  <CameraIcon
                    className="size-4 text-slate-200"
                    aria-hidden="true"
                  />
                </button>

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  aria-label={
                    isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'
                  }
                  className="osd-control-btn hit-target flex size-8 items-center justify-center rounded-lg"
                >
                  {isFullscreen ? (
                    <Minimize className="size-4" aria-hidden="true" />
                  ) : (
                    <Maximize className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      );
    },
  ),
);

StreamPlayer.displayName = 'StreamPlayer';
