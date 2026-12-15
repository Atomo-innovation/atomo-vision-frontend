import { TrendingUp } from 'lucide-react';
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
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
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

  const svgCoords = useMemo(() => {
    const width = 640;
    const height = 180;
    const padX = 20;
    const padY = 12;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const getX = (index: number) => {
      if (points.length <= 1) return width / 2;
      return padX + (index / (points.length - 1)) * usableW;
    };
    const getY = (val: number) =>
      padY + usableH - Math.min(1, Math.max(0, val / maxValue)) * usableH;

    const mapped = points.map((pt, idx) => ({
      x: getX(idx),
      peakY: getY(pt.peak_count),
      avgY: getY(pt.avg_occupancy),
      uniqY: getY(pt.unique_track_count),
      point: pt,
    }));

    const buildLine = (key: 'peakY' | 'avgY' | 'uniqY') =>
      mapped
        .map((item, idx) => `${idx === 0 ? 'M' : 'L'} ${item.x} ${item[key]}`)
        .join(' ');

    const buildArea = (key: 'peakY' | 'avgY' | 'uniqY') => {
      if (mapped.length === 0) return '';
      const baseY = padY + usableH;
      return `${buildLine(key)} L ${mapped[mapped.length - 1].x} ${baseY} L ${mapped[0].x} ${baseY} Z`;
    };

    return {
      width,
      height,
      mapped,
      peakPath: buildLine('peakY'),
      avgPath: buildLine('avgY'),
      uniqPath: buildLine('uniqY'),
      peakArea: buildArea('peakY'),
      avgArea: buildArea('avgY'),
    };
  }, [points, maxValue]);

  const hoveredPoint =
    hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex] : null;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-[#1b55f5]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Footfall &amp; Occupancy Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peak concurrent count, average occupancy, and unique tracks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-white/10 dark:bg-[#0c121e]">
            <button
              type="button"
              onClick={() => setChartType('line')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                chartType === 'line'
                  ? 'bg-[#1b55f5] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Line
            </button>
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                chartType === 'bar'
                  ? 'bg-[#1b55f5] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Bar
            </button>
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
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#1b55f5]" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Peak Count
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-500" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Avg Occupancy
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-violet-500" />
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
        <div className="flex h-52 items-center justify-center text-xs text-slate-400">
          Loading footfall timeseries…
        </div>
      ) : points.length === 0 ? (
        <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center dark:border-white/10 dark:bg-white/[0.02]">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            No footfall data for this period
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Detections will populate this chart as frames arrive.
          </p>
        </div>
      ) : chartType === 'line' ? (
        <div className="relative flex h-52 w-full select-none flex-col justify-between">
          <div className="relative flex-1">
            {/* Y-Axis Gridlines */}
            <div className="absolute inset-0 flex flex-col justify-between py-1">
              {ticks.map((tick, index) => (
                <div
                  key={`${tick}-${index}`}
                  className="flex items-center gap-3"
                >
                  <span className="w-7 text-right font-mono text-[11px] font-medium text-slate-400">
                    {tick}
                  </span>
                  <div className="flex-1 border-t border-dashed border-slate-200 dark:border-white/10" />
                </div>
              ))}
            </div>

            {/* SVG Line Chart */}
            <div className="absolute inset-0 ml-10">
              <svg
                viewBox={`0 0 ${svgCoords.width} ${svgCoords.height}`}
                preserveAspectRatio="none"
                className="size-full overflow-visible"
              >
                <defs>
                  <linearGradient id="peakGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1b55f5" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#1b55f5" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="avgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {svgCoords.mapped.length > 1 ? (
                  <>
                    <path d={svgCoords.peakArea} fill="url(#peakGrad)" />
                    <path d={svgCoords.avgArea} fill="url(#avgGrad)" />
                    <path
                      d={svgCoords.uniqPath}
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={svgCoords.peakPath}
                      fill="none"
                      stroke="#1b55f5"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={svgCoords.avgPath}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : null}

                {svgCoords.mapped.map((item, idx) => (
                  <g
                    key={item.point.bucket_start}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={item.x - 14}
                      y={0}
                      width={28}
                      height={svgCoords.height}
                      fill="transparent"
                    />
                    <circle
                      cx={item.x}
                      cy={item.uniqY}
                      r={hoveredIndex === idx ? 5 : 3.5}
                      fill="#8b5cf6"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={item.x}
                      cy={item.peakY}
                      r={hoveredIndex === idx ? 5 : 3.5}
                      fill="#1b55f5"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={item.x}
                      cy={item.avgY}
                      r={hoveredIndex === idx ? 5 : 3.5}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* X-axis Labels */}
          <div className="ml-10 flex items-center justify-between pt-2 font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {points.map((point, index) => {
              const showLabel =
                points.length <= 10 ||
                index % Math.ceil(points.length / 8) === 0 ||
                index === points.length - 1;
              return (
                <span key={point.bucket_start} className="truncate text-center">
                  {showLabel
                    ? formatBucketLabel(point.bucket_start, interval)
                    : ''}
                </span>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="relative h-52 w-full select-none">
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
                      className="w-2 rounded-t-sm bg-violet-500 transition-all sm:w-2.5"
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
