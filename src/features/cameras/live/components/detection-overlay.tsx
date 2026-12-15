import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { detectionWebSocketService } from '../api/detection-websocket-service';
import type { Detection, DetectionEvent } from '../types/detection-types';
import {
  calculateVideoViewport,
  mapBoundingBoxToDisplay,
  type ObjectFitMode,
} from '../utils/coordinate-mapping';

export interface DetectionOverlayProps {
  /** Optional explicit detection event object (for static or legacy passing) */
  detectionEvent?: DetectionEvent | null;
  /** Optional camera ID to subscribe and draw directly without parent React re-renders */
  cameraId?: string | string[];
  /** Optional alias identifiers */
  listenAliases?: string | string[];
  /** Whether the overlay is active (default true) */
  enabled?: boolean;
  objectFit?: ObjectFitMode;
  minConfidence?: number;
  /** Optional class allow-list (case-insensitive, e.g. ['person']) */
  allowedClasses?: string[];
  showLabels?: boolean;
  /** Optional callback reporting live target counts for parent HUDs */
  onDetectionsChange?: (count: number, topClasses: string[]) => void;
  /** Optional reference to the video element to read exact intrinsic dimensions */
  videoRef?: React.RefObject<HTMLVideoElement>;
  /** Optional known detection frame dimensions (e.g. media_width x media_height) when NATS omits or overstates frame size */
  fallbackFrameDimensions?: { width: number; height: number } | null;
  className?: string;
}

// Category-based color definitions matching ATOMO Vision design system
const CLASS_COLORS: Record<
  string,
  { stroke: string; fill: string; badgeBg: string; text: string }
> = {
  person: {
    stroke: '#34d399', // emerald-400
    fill: 'rgba(52, 211, 153, 0.12)',
    badgeBg: 'rgba(6, 78, 59, 0.92)',
    text: '#a7f3d0',
  },
  vehicle: {
    stroke: '#22d3ee', // cyan-400
    fill: 'rgba(34, 211, 238, 0.12)',
    badgeBg: 'rgba(22, 78, 99, 0.92)',
    text: '#cffafe',
  },
  car: {
    stroke: '#22d3ee',
    fill: 'rgba(34, 211, 238, 0.12)',
    badgeBg: 'rgba(22, 78, 99, 0.92)',
    text: '#cffafe',
  },
  bicycle: {
    stroke: '#38bdf8',
    fill: 'rgba(56, 189, 248, 0.12)',
    badgeBg: 'rgba(120, 74, 110, 0.92)',
    text: '#e0f2fe',
  },
  motorcycle: {
    stroke: '#38bdf8',
    fill: 'rgba(56, 189, 248, 0.12)',
    badgeBg: 'rgba(12, 74, 110, 0.92)',
    text: '#e0f2fe',
  },
  bus: {
    stroke: '#60a5fa',
    fill: 'rgba(96, 165, 250, 0.12)',
    badgeBg: 'rgba(30, 58, 138, 0.92)',
    text: '#dbeafe',
  },
  truck: {
    stroke: '#60a5fa',
    fill: 'rgba(96, 165, 250, 0.12)',
    badgeBg: 'rgba(30, 58, 138, 0.92)',
    text: '#dbeafe',
  },
  dog: {
    stroke: '#fbbf24', // amber-400
    fill: 'rgba(251, 191, 36, 0.12)',
    badgeBg: 'rgba(120, 53, 15, 0.92)',
    text: '#fef3c7',
  },
  cat: {
    stroke: '#fbbf24',
    fill: 'rgba(251, 191, 36, 0.12)',
    badgeBg: 'rgba(120, 53, 15, 0.92)',
    text: '#fef3c7',
  },
  fire: {
    stroke: '#ef4444', // red-500
    fill: 'rgba(239, 68, 68, 0.14)',
    badgeBg: 'rgba(127, 29, 29, 0.92)',
    text: '#fecaca',
  },
  number_plate: {
    stroke: '#22c55e',
    fill: 'rgba(34, 197, 94, 0.10)',
    badgeBg: 'rgba(5, 46, 22, 0.94)',
    text: '#dcfce7',
  },
  license_plate: {
    stroke: '#22c55e',
    fill: 'rgba(34, 197, 94, 0.10)',
    badgeBg: 'rgba(5, 46, 22, 0.94)',
    text: '#dcfce7',
  },
  plate: {
    stroke: '#22c55e',
    fill: 'rgba(34, 197, 94, 0.10)',
    badgeBg: 'rgba(5, 46, 22, 0.94)',
    text: '#dcfce7',
  },
  smoke: {
    stroke: '#f87171', // red-400
    fill: 'rgba(248, 113, 113, 0.12)',
    badgeBg: 'rgba(127, 29, 29, 0.92)',
    text: '#fee2e2',
  },
  safety: {
    stroke: '#fb923c', // orange-400
    fill: 'rgba(251, 146, 60, 0.12)',
    badgeBg: 'rgba(124, 45, 18, 0.92)',
    text: '#ffedd5',
  },
  helmet: {
    stroke: '#fb923c',
    fill: 'rgba(251, 146, 60, 0.12)',
    badgeBg: 'rgba(124, 45, 18, 0.92)',
    text: '#ffedd5',
  },
  face: {
    stroke: '#e879f9', // fuchsia-400
    fill: 'rgba(232, 121, 249, 0.12)',
    badgeBg: 'rgba(112, 26, 117, 0.92)',
    text: '#fae8ff',
  },
};

const DEFAULT_COLOR = {
  stroke: '#a855f7', // purple-400
  fill: 'rgba(168, 85, 247, 0.12)',
  badgeBg: 'rgba(88, 28, 135, 0.92)',
  text: '#f3e8ff',
};

function getColorForClass(className: string) {
  const normalized = className
    .toLowerCase()
    .trim()
    .replace(/[-\s]+/g, '_');
  if (CLASS_COLORS[normalized]) return CLASS_COLORS[normalized];

  for (const [key, color] of Object.entries(CLASS_COLORS)) {
    if (normalized.includes(key)) return color;
  }

  return DEFAULT_COLOR;
}

const LABEL_FONT =
  'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

// Global text measurement cache to eliminate GC allocations
const textWidthCache = new Map<string, number>();

function getCachedTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
): number {
  let w = textWidthCache.get(text);
  if (w === undefined) {
    w = ctx.measureText(text).width;
    if (textWidthCache.size > 200) {
      textWidthCache.clear();
    }
    textWidthCache.set(text, w);
  }
  return w;
}

/**
 * Calculates Intersection-over-Union (IoU) between two bounding rectangles
 */
function calculateIoU(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): number {
  const xLeft = Math.max(ax, bx);
  const yTop = Math.max(ay, by);
  const xRight = Math.min(ax + aw, bx + bw);
  const yBottom = Math.min(ay + ah, by + bh);

  if (xRight <= xLeft || yBottom <= yTop) {
    return 0.0;
  }

  const intersectionArea = (xRight - xLeft) * (yBottom - yTop);
  const areaA = aw * ah;
  const areaB = bw * bh;
  const unionArea = areaA + areaB - intersectionArea;

  return unionArea > 0 ? intersectionArea / unionArea : 0.0;
}

/**
 * Draws rounded rectangle on 2D canvas context using native roundRect if available
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.closePath();
    return;
  }
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Normalizes confidence to 0.0–1.0 range.
 * Handles both fractional (0.85) and percentage (85) scales.
 */
function normalizeConfidence(raw: number): number {
  return raw > 1 ? raw / 100 : raw;
}

/* ------------------------------------------------------------------ */
/*  High-Performance Persistent Multi-Target Tracking Engine          */
/* ------------------------------------------------------------------ */

interface TrackedBox {
  /** Unique persistent track identifier */
  id: number;
  /** Current interpolated display coordinates */
  cx: number;
  cy: number;
  cw: number;
  ch: number;
  /** Target coordinates from latest matching detection */
  tx: number;
  ty: number;
  tw: number;
  th: number;
  /** Detection metadata */
  className: string;
  confidence: number;
  /** Timestamp when this target was last detected/confirmed (ms) */
  lastSeen: number;
}

/** Responsive LERP factor (0.35 gives smooth 60fps tracking without lag) */
const LERP_SPEED = 0.35;
/** Time after last detection before a box is pruned (1.5 seconds) */
const TRACK_EXPIRY_MS = 1800;
/** Fade-out window (400ms) */
const FADE_WINDOW_MS = 400;

let nextTrackId = 1;

export const DetectionOverlay: React.FC<DetectionOverlayProps> = React.memo(
  ({
    detectionEvent,
    cameraId,
    enabled = true,
    objectFit = 'cover',
    minConfidence = 0.25,
    allowedClasses,
    showLabels = true,
    onDetectionsChange,
    videoRef,
    fallbackFrameDimensions,
    className,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Latest detection event held in ref for 60fps rAF rendering without React state updates
    const latestEventRef = useRef<DetectionEvent | null>(
      detectionEvent ?? null,
    );
    // SVG is the authoritative visual overlay. Its viewBox uses the exact
    // master frame coordinate space, so 1280x720 bboxes map 1:1 through
    // object-contain without depending on WebRTC's intrinsic resolution.
    const [renderEvent, setRenderEvent] = useState<DetectionEvent | null>(
      detectionEvent ?? null,
    );
    const lastProcessedEventRef = useRef<DetectionEvent | null>(null);

    // Master receives independent events from person/vehicle/plate/face/fire
    // models. Keep a short-lived detection buffer so one model event does not
    // overwrite another model's box on the same camera.
    const bufferedDetectionsRef = useRef<
      Array<{ detection: Detection; lastSeen: number }>
    >([]);
    const bufferExpiryTimerRef = useRef<number | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const dimensionsRef = useRef<{
      width: number;
      height: number;
      dpr: number;
    }>({
      width: 0,
      height: 0,
      dpr: 1,
    });

    const trackedBoxesRef = useRef<TrackedBox[]>([]);
    const lastReportedCountRef = useRef(-1);
    const onDetectionsChangeRef = useRef(onDetectionsChange);
    onDetectionsChangeRef.current = onDetectionsChange;
    const fallbackDimensionsRef = useRef(fallbackFrameDimensions ?? null);
    fallbackDimensionsRef.current = fallbackFrameDimensions ?? null;
    const allowedClassesSet = useMemo(
      () =>
        allowedClasses && allowedClasses.length > 0
          ? new Set(allowedClasses.map((cls) => cls.trim().toLowerCase()))
          : null,
      [allowedClasses],
    );
    const allowedClassesRef = useRef(allowedClassesSet);
    allowedClassesRef.current = allowedClassesSet;

    /**
     * Non-destructive multi-target updater:
     * - Matches incoming detections to existing tracks by spatial proximity & IoU
     * - Filters out false positives (e.g. tiny water bottles misclassified as person)
     * - Updates matched tracks without dropping unmatched tracks
     * - Spawns new tracks for new people
     */
    const processIncomingDetections = (
      event: DetectionEvent | null,
      viewportWidth: number,
      viewportHeight: number,
      sourceWidth: number,
      sourceHeight: number,
      fit: ObjectFitMode,
      threshold: number,
      now: number,
    ) => {
      const tracked = trackedBoxesRef.current;

      if (!event || !event.frame) return;

      const viewport = calculateVideoViewport(
        viewportWidth,
        viewportHeight,
        sourceWidth,
        sourceHeight,
        fit,
      );

      const rawDets = event.detections || [];

      // Accept detections meeting confidence threshold
      const validDets = rawDets.filter((det) => {
        const norm = normalizeConfidence(det.confidence);
        return norm >= threshold;
      });

      const matchedTrackIds = new Set<number>();

      // Match incoming detections to existing persistent tracks
      for (let d = 0; d < validDets.length; d++) {
        const det = validDets[d];
        const displayRect = mapBoundingBoxToDisplay(det.bbox, viewport);
        if (displayRect.width <= 0 || displayRect.height <= 0) {
          continue;
        }

        let bestIdx = -1;
        let bestScore = -Infinity;

        const newCenterX = displayRect.x + displayRect.width / 2;
        const newCenterY = displayRect.y + displayRect.height / 2;

        for (let t = 0; t < tracked.length; t++) {
          if (matchedTrackIds.has(tracked[t].id)) continue;
          if (tracked[t].className !== det.class_name) continue;

          const trk = tracked[t];
          const trkCenterX = trk.tx + trk.tw / 2;
          const trkCenterY = trk.ty + trk.th / 2;

          const dx = newCenterX - trkCenterX;
          const dy = newCenterY - trkCenterY;
          const distSq = dx * dx + dy * dy;

          const iou = calculateIoU(
            trk.tx,
            trk.ty,
            trk.tw,
            trk.th,
            displayRect.x,
            displayRect.y,
            displayRect.width,
            displayRect.height,
          );

          // Fast distance normalization using squared metrics
          const maxDim = Math.max(displayRect.width, displayRect.height, 100);
          const normalizedDist = Math.min(
            1.0,
            Math.sqrt(distSq) / (maxDim * 2.5),
          );

          const score =
            iou > 0
              ? iou * 0.6 + (1 - normalizedDist) * 0.4
              : 1 - normalizedDist;

          if (score > 0.25 && score > bestScore) {
            bestScore = score;
            bestIdx = t;
          }
        }

        if (bestIdx >= 0) {
          // Update existing track with new target coordinates
          const trk = tracked[bestIdx];
          trk.tx = displayRect.x;
          trk.ty = displayRect.y;
          trk.tw = displayRect.width;
          trk.th = displayRect.height;
          trk.confidence = det.confidence;
          trk.lastSeen = now;
          matchedTrackIds.add(trk.id);
        } else {
          // Spawn new persistent track (instantly snapped)
          const newId = nextTrackId++;
          tracked.push({
            id: newId,
            cx: displayRect.x,
            cy: displayRect.y,
            cw: displayRect.width,
            ch: displayRect.height,
            tx: displayRect.x,
            ty: displayRect.y,
            tw: displayRect.width,
            th: displayRect.height,
            className: det.class_name,
            confidence: det.confidence,
            lastSeen: now,
          });
          matchedTrackIds.add(newId);
        }
      }
    };

    const draw = () => {
      rafIdRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const { width, height, dpr } = dimensionsRef.current;
      if (width <= 0 || height <= 0) return;

      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext('2d', {
          alpha: true,
          desynchronized: true,
        });
      }
      const ctx = ctxRef.current;
      if (!ctx) return;

      const now = performance.now();

      // Only resize canvas backing buffer if pixel dimensions changed
      const targetWidth = Math.round(width * dpr);
      const targetHeight = Math.round(height * dpr);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // Check if a new detection packet arrived
      const event = latestEventRef.current;
      if (event !== lastProcessedEventRef.current) {
        const incomingFrameId = event?.frame?.id;
        const lastFrameId = lastProcessedEventRef.current?.frame?.id;

        lastProcessedEventRef.current = event;

        // Drop out-of-order frames (e.g. if frame 157 arrives after 158).
        // Only drop if it's slightly older (difference < 1000) to allow for
        // counter resets if the camera or backend restarts.
        const isOutOfOrder =
          typeof incomingFrameId === 'number' &&
          typeof lastFrameId === 'number' &&
          incomingFrameId < lastFrameId &&
          lastFrameId - incomingFrameId < 1000;

        if (!isOutOfOrder) {
          // Detection bboxes are expressed in the exact frame space used by
          // the model/master payload (for example 1280x720). Keep that
          // coordinate space authoritative. The WebRTC playback stream may
          // have a different intrinsic resolution (for example 1920x1080).
          // Using the playback dimensions here would shift/scale the box.
          const payloadWidth = event?.frame?.width || 0;
          const payloadHeight = event?.frame?.height || 0;
          const videoElement = videoRef?.current;
          const actualVideoW = videoElement?.videoWidth || 0;
          const actualVideoH = videoElement?.videoHeight || 0;

          const payloadBboxExceedsFrame = (event?.detections || []).some(
            (det) =>
              det.bbox.x1 > payloadWidth ||
              det.bbox.y1 > payloadHeight ||
              det.bbox.x2 > payloadWidth ||
              det.bbox.y2 > payloadHeight,
          );

          // Some face-recognition events carry dimensions for the face crop
          // instead of the original camera frame (for example 199x210),
          // while the bbox remains in full-frame coordinates. In that case
          // use the actual WebRTC video dimensions for the coordinate space.
          const useActualVideoDimensions =
            actualVideoW > 0 &&
            actualVideoH > 0 &&
            (payloadBboxExceedsFrame ||
              (payloadWidth > 0 &&
                payloadHeight > 0 &&
                payloadWidth < 640 &&
                payloadHeight < 480));

          const sourceWidth = useActualVideoDimensions
            ? actualVideoW
            : payloadWidth > 0
              ? payloadWidth
              : actualVideoW || 1920;
          const sourceHeight = useActualVideoDimensions
            ? actualVideoH
            : payloadHeight > 0
              ? payloadHeight
              : actualVideoH || 1080;

          if (
            event?.detections.some((det) =>
              String(det.class_name).toLowerCase().includes('face'),
            )
          ) {
            console.log('[FACE BBOX][RENDER]', {
              payload_frame: { width: payloadWidth, height: payloadHeight },
              video_frame: { width: actualVideoW, height: actualVideoH },
              source_frame: { width: sourceWidth, height: sourceHeight },
              bbox_exceeds_payload: payloadBboxExceedsFrame,
              canvas: { width, height },
              detections: event.detections,
            });
          }

          // Latest-frame mode: discard every prior box before mapping the
          // current frame's detections. No tracking persistence or stale trails.
          trackedBoxesRef.current = [];
          processIncomingDetections(
            event,
            width,
            height,
            sourceWidth,
            sourceHeight,
            objectFit,
            minConfidence,
            now,
          );
        }
      }

      const tracked = trackedBoxesRef.current;
      let needsMore = false;

      // Update positions & prune expired tracks
      for (let i = tracked.length - 1; i >= 0; i--) {
        const box = tracked[i];
        const age = now - box.lastSeen;

        // Prune after expiry window
        if (age > TRACK_EXPIRY_MS) {
          tracked.splice(i, 1);
          continue;
        }

        // Smooth coordinate interpolation (LERP)
        const dx = box.tx - box.cx;
        const dy = box.ty - box.cy;
        const dw = box.tw - box.cw;
        const dh = box.th - box.ch;

        if (
          Math.abs(dx) > 0.5 ||
          Math.abs(dy) > 0.5 ||
          Math.abs(dw) > 0.5 ||
          Math.abs(dh) > 0.5
        ) {
          box.cx += dx * LERP_SPEED;
          box.cy += dy * LERP_SPEED;
          box.cw += dw * LERP_SPEED;
          box.ch += dh * LERP_SPEED;
          needsMore = true;
        } else {
          box.cx = box.tx;
          box.cy = box.ty;
          box.cw = box.tw;
          box.ch = box.th;
        }

        if (age > TRACK_EXPIRY_MS - FADE_WINDOW_MS) {
          needsMore = true;
        }
      }

      // Report active target count to parent HUD
      if (
        onDetectionsChangeRef.current &&
        lastReportedCountRef.current !== tracked.length
      ) {
        lastReportedCountRef.current = tracked.length;
        const topClasses = Array.from(new Set(tracked.map((t) => t.className)));
        onDetectionsChangeRef.current(tracked.length, topClasses);
      }

      ctx.clearRect(0, 0, width, height);

      if (tracked.length === 0) {
        return;
      }

      if (showLabels) {
        ctx.font = LABEL_FONT;
      }

      for (let i = 0; i < tracked.length; i++) {
        const box = tracked[i];

        if (box.cw <= 0 || box.ch <= 0) continue;

        const colors = getColorForClass(box.className);
        const age = now - box.lastSeen;

        // Smooth opacity calculation (solid 1.0 until final 400ms fade window)
        let alpha = 1.0;
        if (age > TRACK_EXPIRY_MS - FADE_WINDOW_MS) {
          alpha = Math.max(0, (TRACK_EXPIRY_MS - age) / FADE_WINDOW_MS);
        }

        ctx.globalAlpha = alpha;

        // 1. Draw box background tint
        ctx.fillStyle = colors.fill;
        drawRoundedRect(ctx, box.cx, box.cy, box.cw, box.ch, 4);
        ctx.fill();

        // 2. Draw box outline
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, box.cx, box.cy, box.cw, box.ch, 4);
        ctx.stroke();

        // 3. Draw Unified Corner Accents (All 4 in a single beginPath/stroke call for max GPU efficiency)
        const cornerLen = Math.min(10, box.cw / 4, box.ch / 4);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        // Top-left
        ctx.moveTo(box.cx, box.cy + cornerLen);
        ctx.lineTo(box.cx, box.cy);
        ctx.lineTo(box.cx + cornerLen, box.cy);
        // Top-right
        ctx.moveTo(box.cx + box.cw - cornerLen, box.cy);
        ctx.lineTo(box.cx + box.cw, box.cy);
        ctx.lineTo(box.cx + box.cw, box.cy + cornerLen);
        // Bottom-left
        ctx.moveTo(box.cx, box.cy + box.ch - cornerLen);
        ctx.lineTo(box.cx, box.cy + box.ch);
        ctx.lineTo(box.cx + cornerLen, box.cy + box.ch);
        // Bottom-right
        ctx.moveTo(box.cx + box.cw - cornerLen, box.cy + box.ch);
        ctx.lineTo(box.cx + box.cw, box.cy + box.ch);
        ctx.lineTo(box.cx + box.cw, box.cy + box.ch - cornerLen);
        ctx.stroke();

        // 4. Draw Label Badge with Cached Text Widths
        if (showLabels) {
          const confidencePct = Math.round(
            box.confidence <= 1 ? box.confidence * 100 : box.confidence,
          );
          const labelText = `${box.className} ${confidencePct}%`;
          const textWidth = getCachedTextWidth(ctx, labelText);
          const badgeHeight = 18;
          const badgeWidth = textWidth + 14;

          const badgeY =
            box.cy - badgeHeight >= 4 ? box.cy - badgeHeight - 2 : box.cy + 4;
          const badgeX = Math.max(4, Math.min(box.cx, width - badgeWidth - 4));

          ctx.fillStyle = colors.badgeBg;
          drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 3);
          ctx.fill();

          ctx.strokeStyle = colors.stroke;
          ctx.lineWidth = 1;
          drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 3);
          ctx.stroke();

          ctx.fillStyle = colors.text;
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, badgeX + 7, badgeY + badgeHeight / 2 + 0.5);
        }

        ctx.globalAlpha = 1.0;
      }

      if (needsMore) {
        rafIdRef.current = window.requestAnimationFrame(draw);
      }
    };

    const drawRef = useRef(draw);
    drawRef.current = draw;

    const scheduleDraw = useCallback(() => {
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          drawRef.current();
        });
      }
    }, []);

    // Live bbox rendering is strictly camera-scoped.
    // The master payload carries source.camera.camera_id and every overlay
    // must consume only events with that exact canonical camera ID.
    // Do NOT use camera names, RTSP URLs, stream names, or aliases here:
    // those can collide between multiple live players.
    const canonicalCameraId = useMemo(() => {
      const ids = Array.isArray(cameraId)
        ? cameraId
        : cameraId
          ? [cameraId]
          : [];
      return ids.map(String).find((id) => id.trim().length > 0) || '';
    }, [cameraId]);

    const subscriptionKey = canonicalCameraId;

    // Prop update listener for explicit detectionEvent
    useEffect(() => {
      const event = detectionEvent ?? null;
      if (
        event &&
        canonicalCameraId &&
        String(event.camera_id).trim().toLowerCase() !==
          String(canonicalCameraId).trim().toLowerCase()
      ) {
        return;
      }
      latestEventRef.current = event;
      setRenderEvent(event);
      scheduleDraw();
    }, [detectionEvent, canonicalCameraId, scheduleDraw]);

    // Single-instance ResizeObserver attached once to eliminate observer recreation thrashing
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const updateDimensions = (entries?: ResizeObserverEntry[]) => {
        if (entries && entries[0]) {
          const entry = entries[0];
          dimensionsRef.current = {
            width: entry.contentRect.width,
            height: entry.contentRect.height,
            dpr: window.devicePixelRatio || 1,
          };
        } else {
          const rect = container.getBoundingClientRect();
          dimensionsRef.current = {
            width: rect.width,
            height: rect.height,
            dpr: window.devicePixelRatio || 1,
          };
        }
        scheduleDraw();
      };

      updateDimensions();

      const observer = new ResizeObserver(updateDimensions);
      observer.observe(container);

      return () => {
        observer.disconnect();
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, [scheduleDraw]);

    // Direct WebSocket subscription to completely isolate canvas draws from parent re-renders
    useEffect(() => {
      if (!enabled || !canonicalCameraId) {
        latestEventRef.current = null;
        lastProcessedEventRef.current = null;
        bufferedDetectionsRef.current = [];
        if (bufferExpiryTimerRef.current !== null) {
          window.clearTimeout(bufferExpiryTimerRef.current);
          bufferExpiryTimerRef.current = null;
        }
        trackedBoxesRef.current = [];
        if (
          onDetectionsChangeRef.current &&
          lastReportedCountRef.current !== 0
        ) {
          lastReportedCountRef.current = 0;
          onDetectionsChangeRef.current(0, []);
        }
        scheduleDraw();
        return;
      }

      const unsubscribe = detectionWebSocketService.subscribeCamera(
        canonicalCameraId,
        (event) => {
          // Some websocket packets can be null during reconnects; ignore them
          // before reading camera/frame properties.
          if (!event) return;

          // Absolute camera isolation: never draw another camera's event.
          if (
            String(event.camera_id).trim().toLowerCase() !==
            String(canonicalCameraId).trim().toLowerCase()
          ) {
            return;
          }

          // Face-recognition telemetry can contain the face-crop dimensions
          // (for example 199x210) while its bbox is still expressed in the
          // original camera-frame coordinate space. Similarly, NPU (.nb)
          // models may omit frame dimensions or run in a sub-resolution such
          // as 640x360 while the live player defaults to 1920x1080.
          let renderEvent = event;
          const detectionsList = event.detections || [];
          const eventHasFace = detectionsList.some((det) =>
            String(det.class_name).toLowerCase().includes('face'),
          );
          const eventBboxExceedsFrame =
            eventHasFace &&
            detectionsList.some(
              (det) =>
                det.bbox.x1 > event.frame.width ||
                det.bbox.y1 > event.frame.height ||
                det.bbox.x2 > event.frame.width ||
                det.bbox.y2 > event.frame.height,
            );
          const liveVideoWidth = videoRef?.current?.videoWidth || 0;
          const liveVideoHeight = videoRef?.current?.videoHeight || 0;
          const knownFallback = fallbackDimensionsRef.current;
          const fitsKnownFallback =
            Boolean(
              knownFallback &&
              knownFallback.width > 0 &&
              knownFallback.height > 0,
            ) &&
            (detectionsList.length === 0 ||
              detectionsList.every(
                (det) =>
                  det.bbox.x2 <= (knownFallback?.width ?? 0) + 4 &&
                  det.bbox.y2 <= (knownFallback?.height ?? 0) + 4,
              ));

          if (
            eventBboxExceedsFrame &&
            liveVideoWidth > 0 &&
            liveVideoHeight > 0
          ) {
            renderEvent = {
              ...event,
              frame: {
                ...event.frame,
                width: liveVideoWidth,
                height: liveVideoHeight,
              },
            };
          } else if (
            !event.frame.hasExplicitDimensions &&
            knownFallback &&
            knownFallback.width > 0 &&
            knownFallback.height > 0 &&
            fitsKnownFallback
          ) {
            renderEvent = {
              ...event,
              frame: {
                ...event.frame,
                width: knownFallback.width,
                height: knownFallback.height,
              },
            };
          } else if (
            !event.frame.hasExplicitDimensions &&
            liveVideoWidth > 0 &&
            liveVideoHeight > 0
          ) {
            renderEvent = {
              ...event,
              frame: {
                ...event.frame,
                width: liveVideoWidth,
                height: liveVideoHeight,
              },
            };
          } else if (
            knownFallback &&
            knownFallback.width > 0 &&
            knownFallback.height > 0 &&
            knownFallback.width < event.frame.width &&
            knownFallback.height < event.frame.height &&
            detectionsList.length > 0 &&
            fitsKnownFallback
          ) {
            renderEvent = {
              ...event,
              frame: {
                ...event.frame,
                width: knownFallback.width,
                height: knownFallback.height,
              },
            };
          }

          const rawDetections = renderEvent.detections || [];
          const allowedSet = allowedClassesRef.current;
          const filteredDetections = allowedSet
            ? rawDetections.filter((det) =>
                allowedSet.has(String(det.class_name).trim().toLowerCase()),
              )
            : rawDetections;

          renderEvent = {
            ...renderEvent,
            detections: filteredDetections,
          };

          latestEventRef.current = renderEvent;

          const nowMs = Date.now();
          const BUFFER_MS = 1500;
          const PLATE_BUFFER_MS = 250;
          const buffer = bufferedDetectionsRef.current;
          const isPlate = (className: string) =>
            ['number_plate', 'license_plate', 'plate'].includes(
              className.toLowerCase().replace(/[-\\s]+/g, '_'),
            );
          const incoming = filteredDetections;
          const hasPlateFrame = incoming.some((det) => isPlate(det.class_name));

          // Plate boxes are frame-only, not tracked: each new plate frame
          // replaces all previous plate boxes, even when a car has moved.
          // Other detection classes retain their existing buffering behavior.
          for (let i = buffer.length - 1; i >= 0; i--) {
            const entry = buffer[i];
            if (
              nowMs - entry.lastSeen >
                (isPlate(entry.detection.class_name)
                  ? PLATE_BUFFER_MS
                  : BUFFER_MS) ||
              (hasPlateFrame && isPlate(entry.detection.class_name))
            ) {
              buffer.splice(i, 1);
            }
          }

          for (const detection of incoming) {
            if (isPlate(detection.class_name)) {
              buffer.push({ detection, lastSeen: nowMs });
              continue;
            }

            const cx = (detection.bbox.x1 + detection.bbox.x2) / 2;
            const cy = (detection.bbox.y1 + detection.bbox.y2) / 2;
            let bestIndex = -1;
            let bestDistance = Infinity;
            for (let i = 0; i < buffer.length; i++) {
              const existing = buffer[i].detection;
              if (existing.class_name !== detection.class_name) continue;
              const ex = (existing.bbox.x1 + existing.bbox.x2) / 2;
              const ey = (existing.bbox.y1 + existing.bbox.y2) / 2;
              const distance = Math.hypot(cx - ex, cy - ey);
              if (distance < bestDistance) {
                bestDistance = distance;
                bestIndex = i;
              }
            }
            const maxMatchDistance = Math.max(
              120,
              Math.min(event.frame.width, event.frame.height) * 0.12,
            );
            if (bestIndex >= 0 && bestDistance <= maxMatchDistance) {
              buffer[bestIndex] = { detection, lastSeen: nowMs };
            } else {
              buffer.push({ detection, lastSeen: nowMs });
            }
          }

          const bufferedEvent: DetectionEvent = {
            ...renderEvent,
            detections: buffer.map((entry) => entry.detection),
          };

          setRenderEvent(bufferedEvent);
          scheduleDraw();

          if (bufferExpiryTimerRef.current !== null) {
            window.clearTimeout(bufferExpiryTimerRef.current);
          }
          bufferExpiryTimerRef.current = window.setTimeout(() => {
            const expiryNow = Date.now();
            for (let i = buffer.length - 1; i >= 0; i--) {
              if (
                expiryNow - buffer[i].lastSeen >
                (isPlate(buffer[i].detection.class_name)
                  ? PLATE_BUFFER_MS
                  : BUFFER_MS)
              ) {
                buffer.splice(i, 1);
              }
            }

            setRenderEvent((current) =>
              current
                ? {
                    ...current,
                    frame: renderEvent.frame,
                    detections: buffer.map((entry) => entry.detection),
                  }
                : current,
            );
            bufferExpiryTimerRef.current = null;
          }, PLATE_BUFFER_MS + 50);
          // Keep the existing expiry timer for non-plate classes on later packets.
        },
      );

      return () => {
        unsubscribe();
      };
    }, [canonicalCameraId, subscriptionKey, enabled, scheduleDraw]);

    useEffect(() => {
      scheduleDraw();
    }, [objectFit, minConfidence, showLabels, scheduleDraw]);

    return (
      <div
        ref={containerRef}
        className={`pointer-events-none absolute inset-0 size-full overflow-hidden ${className || ''}`}
        style={{ zIndex: 9999 }}
        aria-hidden="true"
      >
        {renderEvent &&
        String(renderEvent.camera_id).trim().toLowerCase() ===
          String(canonicalCameraId).trim().toLowerCase() &&
        renderEvent.frame.width > 0 &&
        renderEvent.frame.height > 0
          ? renderEvent.detections
              .filter(
                (det) =>
                  (!allowedClassesSet ||
                    allowedClassesSet.has(
                      String(det.class_name).trim().toLowerCase(),
                    )) &&
                  Number.isFinite(det.bbox.x1) &&
                  Number.isFinite(det.bbox.y1) &&
                  Number.isFinite(det.bbox.x2) &&
                  Number.isFinite(det.bbox.y2) &&
                  det.bbox.x2 > det.bbox.x1 &&
                  det.bbox.y2 > det.bbox.y1,
              )
              .map((det, index) => {
                const colors = getColorForClass(det.class_name);
                const frameWidth = renderEvent.frame.width;
                const frameHeight = renderEvent.frame.height;
                const x = Math.min(det.bbox.x1, det.bbox.x2);
                const y = Math.min(det.bbox.y1, det.bbox.y2);
                const width = Math.abs(det.bbox.x2 - det.bbox.x1);
                const height = Math.abs(det.bbox.y2 - det.bbox.y1);

                const containerW = containerRef.current?.clientWidth || 0;
                const containerH = containerRef.current?.clientHeight || 0;
                let leftPct = (x / frameWidth) * 100;
                let topPct = (y / frameHeight) * 100;
                let widthPct = (width / frameWidth) * 100;
                let heightPct = (height / frameHeight) * 100;

                if (containerW > 0 && containerH > 0) {
                  const viewport = calculateVideoViewport(
                    containerW,
                    containerH,
                    frameWidth,
                    frameHeight,
                    objectFit,
                  );
                  leftPct =
                    ((viewport.renderedX +
                      (x / frameWidth) * viewport.renderedWidth) /
                      containerW) *
                    100;
                  topPct =
                    ((viewport.renderedY +
                      (y / frameHeight) * viewport.renderedHeight) /
                      containerH) *
                    100;
                  widthPct =
                    (((width / frameWidth) * viewport.renderedWidth) /
                      containerW) *
                    100;
                  heightPct =
                    (((height / frameHeight) * viewport.renderedHeight) /
                      containerH) *
                    100;
                }

                return (
                  <div
                    key={`${renderEvent.frame.id}-${det.class_name}-${index}`}
                    className="pointer-events-none absolute"
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                      border: `3px solid ${colors.stroke}`,
                      background: colors.fill,
                      boxSizing: 'border-box',
                      zIndex: 10002,
                    }}
                  >
                    {showLabels ? (
                      <span
                        className="absolute left-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] font-bold"
                        style={{
                          top: '-22px',
                          background: colors.badgeBg,
                          color: colors.text,
                          border: `1px solid ${colors.stroke}`,
                        }}
                      >
                        {`${det.class_name} ${Math.round(
                          normalizeConfidence(det.confidence) * 100,
                        )}%`}
                      </span>
                    ) : null}
                  </div>
                );
              })
          : null}
      </div>
    );
  },
);

DetectionOverlay.displayName = 'DetectionOverlay';
