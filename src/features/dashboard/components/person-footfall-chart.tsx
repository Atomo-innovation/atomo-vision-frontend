import { BarChart3 } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import type {
  FootfallInterval,
  FootfallTimeseriesPoint,
} from '../types/person-analytics';

interface PersonFootfallChartProps {
  points: FootfallTimeseriesPoint[];
  interval: FootfallInterval;
  selectedInterval: FootfallInterval | '';
  onIntervalChange: (interval: FootfallInterval | '') => void;
  isLoading?: boolean;
}

const formatBucketLabel = (
  isoString: string,
  interval: FootfallInterval,
): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  if (interval === 'hour') {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const formatTooltipTime = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const PersonFootfallChart: React.FC<PersonFootfallChartProps> = ({
  points,
  interval,
  selectedInterval,
  onIntervalChange,
  isLoading = false,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const maxValue = useMemo(() => {
    const highest = points.reduce(
      (max, point) =>
        Math.max(
          max,
          point.peak_count,
          Math.ceil(point.avg_occupancy),
          point.unique_track_count,
        ),
      0,
    );
    return Math.max(highest, 4);
  }, [points]);

  const ticks = useMemo(
    () => [
      maxValue,
      Math.round(maxValue * 0.75),
      Math.round(maxValue * 0.5),
      Math.round(maxValue * 0.25),
      0,
    ],
    [maxValue],
  );

  const hoveredPoint =
    hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex] : null;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-4 text-[#1b55f5]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Footfall &amp; Peak Occupancy
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peak concurrent count, average occupancy, and unique tracks
            </p>
          </div>
        </div>

        <select
          aria-label="Footfall chart interval"
          value={selectedInterval}
          onChange={(e) =>
            onIntervalChange(e.target.value as FootfallInterval | '')
          }
          className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300"
        >
          <option value="">Auto ({interval})</option>
          <option value="hour">Hourly</option>
          <option value="day">Daily</option>
          <option value="week">Weekly</option>
        </select>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#1b55f5]" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Peak Count
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-500" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Avg Occupancy
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-amber-500" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Unique Tracks
            </span>
          </div>
        </div>

        {hoveredPoint ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
            <span className="font-semibold">
              {formatTooltipTime(hoveredPoint.bucket_start)}
            </span>{' '}
            · Peak {hoveredPoint.peak_count} · Avg{' '}
            {hoveredPoint.avg_occupancy.toFixed(1)} · Unique{' '}
            {hoveredPoint.unique_track_count}
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex h-56 items-center justify-center text-xs text-slate-400">
          Loading footfall timeseries…
        </div>
      ) : points.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center dark:border-white/10 dark:bg-white/[0.02]">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            No footfall data for this period
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Detections will populate this chart as frames arrive.
          </p>
        </div>
      ) : (
        <div className="relative h-56 w-full select-none">
          {/* Y-Axis Gridlines */}
          <div className="absolute inset-0 flex flex-col justify-between pb-6 pt-1">
            {ticks.map((tick, index) => (
              <div key={`${tick}-${index}`} className="flex items-center gap-3">
                <span className="w-7 text-right font-mono text-[11px] font-medium text-slate-400">
                  {tick}
                </span>
                <div className="flex-1 border-t border-dashed border-slate-200 dark:border-white/10" />
              </div>
            ))}
          </div>

          {/* Bars */}
          <div className="absolute inset-0 ml-10 flex items-end justify-between gap-1.5 pb-6 pt-2">
            {points.map((point, index) => {
              const peakH = Math.max(
                point.peak_count > 0 ? 4 : 0,
                (point.peak_count / maxValue) * 100,
              );
              const avgH = Math.max(
                point.avg_occupancy > 0 ? 4 : 0,
                (point.avg_occupancy / maxValue) * 100,
              );
              const uniqH = Math.max(
                point.unique_track_count > 0 ? 4 : 0,
                (point.unique_track_count / maxValue) * 100,
              );
              const showLabel =
                points.length <= 12 ||
                index % Math.ceil(points.length / 8) === 0 ||
                index === points.length - 1;

              return (
                <div
                  key={point.bucket_start}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md px-0.5 transition-colors hover:bg-slate-100/70 dark:hover:bg-white/5"
                  title={`${formatTooltipTime(point.bucket_start)} | Peak: ${point.peak_count} | Avg: ${point.avg_occupancy.toFixed(1)} | Unique: ${point.unique_track_count}`}
                >
                  <div className="flex size-full max-w-10 items-end justify-center gap-0.5">
                    <div
                      className="w-2 rounded-t-sm bg-[#1b55f5] transition-all sm:w-2.5"
                      style={{ height: `${peakH}%` }}
                    />
                    <div
                      className="w-2 rounded-t-sm bg-emerald-500 transition-all sm:w-2.5"
                      style={{ height: `${avgH}%` }}
                    />
                    <div
                      className="w-2 rounded-t-sm bg-amber-500 transition-all sm:w-2.5"
                      style={{ height: `${uniqH}%` }}
                    />
                  </div>
                  <span className="absolute -bottom-5 whitespace-nowrap font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {showLabel
                      ? formatBucketLabel(point.bucket_start, interval)
                      : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
