import React, { useEffect, useRef } from 'react';

import type { DetectionEvent } from '../types/detection-types';
import {
  calculateVideoViewport,
  mapBoundingBoxToDisplay,
  type ObjectFitMode,
} from '../utils/coordinate-mapping';

export interface DetectionOverlayProps {
  detectionEvent: DetectionEvent | null;
  objectFit?: ObjectFitMode;
  minConfidence?: number;
  showLabels?: boolean;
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
    badgeBg: 'rgba(12, 74, 110, 0.92)',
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
  const normalized = className.toLowerCase().trim();
  if (CLASS_COLORS[normalized]) return CLASS_COLORS[normalized];

  // Compound class names (e.g. "fire_flame", "no_safety_helmet") fall back to
  // substring matching so event-level color coding stays consistent.
  for (const [key, color] of Object.entries(CLASS_COLORS)) {
    if (normalized.includes(key)) return color;
  }

  return DEFAULT_COLOR;
}

/**
 * Draws rounded rectangle on 2D canvas context
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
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

export const DetectionOverlay: React.FC<DetectionOverlayProps> = React.memo(
  ({
    detectionEvent,
    objectFit = 'cover',
    minConfidence = 0,
    showLabels = true,
    className,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const render = () => {
        const rect = container.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;

        if (width === 0 || height === 0) return;

        const dpr = window.devicePixelRatio || 1;
        if (
          canvas.width !== Math.round(width * dpr) ||
          canvas.height !== Math.round(height * dpr)
        ) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);

        if (
          !detectionEvent ||
          !detectionEvent.detections ||
          detectionEvent.detections.length === 0 ||
          !detectionEvent.frame
        ) {
          ctx.restore();
          return;
        }

        const sourceWidth = detectionEvent.frame.width || 1920;
        const sourceHeight = detectionEvent.frame.height || 1080;

        const viewport = calculateVideoViewport(
          width,
          height,
          sourceWidth,
          sourceHeight,
          objectFit,
        );

        const filteredDetections = detectionEvent.detections.filter(
          (det) => det.confidence >= minConfidence,
        );

        for (const det of filteredDetections) {
          const displayRect = mapBoundingBoxToDisplay(det.bbox, viewport);

          // Skip zero or out-of-viewport boxes
          if (displayRect.width <= 0 || displayRect.height <= 0) continue;

          const colors = getColorForClass(det.class_name);

          // 1. Draw box background tint
          ctx.fillStyle = colors.fill;
          drawRoundedRect(
            ctx,
            displayRect.x,
            displayRect.y,
            displayRect.width,
            displayRect.height,
            4,
          );
          ctx.fill();

          // 2. Draw box outline
          ctx.strokeStyle = colors.stroke;
          ctx.lineWidth = 2;
          ctx.shadowColor = colors.stroke;
          ctx.shadowBlur = 4;
          drawRoundedRect(
            ctx,
            displayRect.x,
            displayRect.y,
            displayRect.width,
            displayRect.height,
            4,
          );
          ctx.stroke();

          // Reset shadow for crisp text/badge rendering
          ctx.shadowBlur = 0;

          // 3. Draw Corner Accents
          const cornerLen = Math.min(
            10,
            displayRect.width / 4,
            displayRect.height / 4,
          );
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffffff';

          // Top-left corner
          ctx.beginPath();
          ctx.moveTo(displayRect.x, displayRect.y + cornerLen);
          ctx.lineTo(displayRect.x, displayRect.y);
          ctx.lineTo(displayRect.x + cornerLen, displayRect.y);
          ctx.stroke();

          // Top-right corner
          ctx.beginPath();
          ctx.moveTo(
            displayRect.x + displayRect.width - cornerLen,
            displayRect.y,
          );
          ctx.lineTo(displayRect.x + displayRect.width, displayRect.y);
          ctx.lineTo(
            displayRect.x + displayRect.width,
            displayRect.y + cornerLen,
          );
          ctx.stroke();

          // Bottom-left corner
          ctx.beginPath();
          ctx.moveTo(
            displayRect.x,
            displayRect.y + displayRect.height - cornerLen,
          );
          ctx.lineTo(displayRect.x, displayRect.y + displayRect.height);
          ctx.lineTo(
            displayRect.x + cornerLen,
            displayRect.y + displayRect.height,
          );
          ctx.stroke();

          // Bottom-right corner
          ctx.beginPath();
          ctx.moveTo(
            displayRect.x + displayRect.width - cornerLen,
            displayRect.y + displayRect.height,
          );
          ctx.lineTo(
            displayRect.x + displayRect.width,
            displayRect.y + displayRect.height,
          );
          ctx.lineTo(
            displayRect.x + displayRect.width,
            displayRect.y + displayRect.height - cornerLen,
          );
          ctx.stroke();

          // 4. Draw Label Badge
          if (showLabels) {
            const confidencePct = Math.round(
              det.confidence <= 1 ? det.confidence * 100 : det.confidence,
            );
            const labelText = `${det.class_name} ${confidencePct}%`;

            ctx.font =
              'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            const textMetrics = ctx.measureText(labelText);
            const textWidth = textMetrics.width;
            const badgeHeight = 18;
            const badgeWidth = textWidth + 14;

            // Position badge above box if space permits, otherwise inside top of box
            const badgeY =
              displayRect.y - badgeHeight >= 4
                ? displayRect.y - badgeHeight - 2
                : displayRect.y + 4;
            const badgeX = Math.max(
              4,
              Math.min(displayRect.x, width - badgeWidth - 4),
            );

            // Badge Background
            ctx.fillStyle = colors.badgeBg;
            drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 3);
            ctx.fill();

            // Badge Border
            ctx.strokeStyle = colors.stroke;
            ctx.lineWidth = 1;
            drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 3);
            ctx.stroke();

            // Badge Text
            ctx.fillStyle = colors.text;
            ctx.textBaseline = 'middle';
            ctx.fillText(labelText, badgeX + 7, badgeY + badgeHeight / 2 + 0.5);
          }
        }

        ctx.restore();
      };

      render();

      const resizeObserver = new ResizeObserver(() => {
        window.requestAnimationFrame(render);
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
      };
    }, [detectionEvent, objectFit, minConfidence, showLabels]);

    return (
      <div
        ref={containerRef}
        className={`pointer-events-none absolute inset-0 size-full overflow-hidden ${className || ''}`}
        aria-hidden="true"
      >
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 size-full"
        />
      </div>
    );
  },
);

DetectionOverlay.displayName = 'DetectionOverlay';
