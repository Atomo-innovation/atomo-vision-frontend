import { Flame, Grid3X3 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type {
  CameraHeatmapResponse,
  PersonCameraFilterItem,
} from '../types/person-analytics';

interface PersonCameraHeatmapProps {
  cameras: PersonCameraFilterItem[];
  selectedCameraId: string;
  onCameraChange: (cameraId: string) => void;
  heatmap?: CameraHeatmapResponse;
  isLoading?: boolean;
}

export const PersonCameraHeatmap: React.FC<PersonCameraHeatmapProps> = ({
  cameras,
  selectedCameraId,
  onCameraChange,
  heatmap,
  isLoading = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showCellHits, setShowCellHits] = useState(false);
  const [snapshotFailed, setSnapshotFailed] = useState(false);

  const snapshotUrl = heatmap?.snapshot_url ?? null;

  useEffect(() => {
    setSnapshotFailed(false);
  }, [snapshotUrl, selectedCameraId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const cols = Math.max(1, heatmap?.grid_cols ?? 32);
    const rows = Math.max(1, heatmap?.grid_rows ?? 18);
    const cellW = width / cols;
    const cellH = height / rows;

    if (showGrid) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      for (let c = 1; c < cols; c += 1) {
        ctx.beginPath();
        ctx.moveTo(c * cellW, 0);
        ctx.lineTo(c * cellW, height);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r += 1) {
        ctx.beginPath();
        ctx.moveTo(0, r * cellH);
        ctx.lineTo(width, r * cellH);
        ctx.stroke();
      }
    }

    const cells = heatmap?.cells ?? [];
    for (const cell of cells) {
      const intensity = Math.max(0, Math.min(1, Number(cell.intensity || 0)));
      if (intensity <= 0) continue;

      const cx = (cell.col + 0.5) * cellW;
      const cy = (cell.row + 0.5) * cellH;
      const radius = cellW * (1.6 + intensity * 1.1);

      const gradient = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      if (intensity >= 0.75) {
        gradient.addColorStop(0, 'rgba(239, 68, 68, 0.88)');
        gradient.addColorStop(0.5, 'rgba(249, 115, 22, 0.45)');
        gradient.addColorStop(1, 'rgba(249, 115, 22, 0)');
      } else if (intensity >= 0.4) {
        gradient.addColorStop(0, 'rgba(245, 158, 11, 0.78)');
        gradient.addColorStop(0.55, 'rgba(234, 179, 8, 0.36)');
        gradient.addColorStop(1, 'rgba(234, 179, 8, 0)');
      } else {
        gradient.addColorStop(0, 'rgba(56, 189, 248, 0.68)');
        gradient.addColorStop(0.6, 'rgba(16, 185, 129, 0.3)');
        gradient.addColorStop(1, 'rgba(16, 185, 129, 0)');
      }

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      if (showCellHits) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(cell.count), cx, cy + 4);
      }
    }
    ctx.textAlign = 'left';
  }, [heatmap, showGrid, showCellHits]);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="size-4 text-orange-500" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Crowd Density Heatmap (Camera View)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Spatial dwell and crowding concentration across camera frame cells
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
              className="accent-[#1b55f5]"
            />
            <Grid3X3 className="size-3.5" />
            Grid
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showCellHits}
              onChange={(e) => setShowCellHits(e.target.checked)}
              className="accent-[#1b55f5]"
            />
            Hits
          </label>
          <select
            aria-label="Heatmap camera"
            value={selectedCameraId}
            onChange={(e) => onCameraChange(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300"
          >
            {cameras.map((camera) => (
              <option key={camera.camera_id} value={camera.camera_id}>
                {camera.camera_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-white/10">
        {snapshotUrl && !snapshotFailed ? (
          <img
            src={snapshotUrl}
            alt={heatmap?.camera_name || 'Camera heatmap snapshot'}
            onError={() => setSnapshotFailed(true)}
            className="size-full object-cover opacity-80"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-[radial-gradient(circle_at_center,rgba(30,41,59,0.65),rgba(2,6,23,0.95))]">
            <span className="text-xs font-medium text-slate-400">
              {isLoading
                ? 'Loading camera heatmap…'
                : 'Reference snapshot unavailable — showing spatial heatmap grid'}
            </span>
          </div>
        )}

        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="pointer-events-none absolute inset-0 size-full"
        />

        {!isLoading && (heatmap?.cells?.length ?? 0) === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <span className="rounded-full border border-white/15 bg-slate-900/80 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur-sm">
              No person heatmap hits recorded in this time range
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">Density scale:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-sky-400" />
            Low
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-amber-500" />
            Medium
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-500" />
            High
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono">
          <span>
            Grid: {heatmap?.grid_cols ?? 32}×{heatmap?.grid_rows ?? 18}
          </span>
          <span>Total hits: {heatmap?.total_hits ?? 0}</span>
          <span>Peak cell: {heatmap?.max_cell_hits ?? 0}</span>
        </div>
      </div>
    </div>
  );
};
