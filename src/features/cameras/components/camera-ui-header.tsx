import {
  Camera,
  Grid2X2,
  LayoutGrid,
  Maximize2,
  Plus,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getStoredSnapshots } from '@/features/cameras/live/api/snapshot-service';
import { cn } from '@/utils/cn';

export type CameraDensityMode = 'comfortable' | 'compact' | 'matrix';

type CameraUIHeaderProps = {
  cameraCount: number;
  onlineCount: number;
  alertCount: number;
  densityMode: CameraDensityMode;
  onDensityModeChange: (mode: CameraDensityMode) => void;
  isGlobalMuted: boolean;
  onToggleGlobalMute: () => void;
  onOpenSnapshotGallery: () => void;
  onAddCamera: () => void;
  onScanNetwork: () => void;
  selectedDeviceId: string;
  onDeviceChange: (id: string) => void;
  devices: Array<{ companyDeviceId: string; name: string }>;
};

export const CameraUIHeader: React.FC<CameraUIHeaderProps> = ({
  cameraCount,
  onlineCount,
  alertCount,
  densityMode,
  onDensityModeChange,
  isGlobalMuted,
  onToggleGlobalMute,
  onOpenSnapshotGallery,
  onAddCamera,
  selectedDeviceId,
  onDeviceChange,
  devices,
}) => {
  const [snapshotCount, setSnapshotCount] = useState(0);

  useEffect(() => {
    const updateCount = () => {
      setSnapshotCount(getStoredSnapshots().length);
    };
    updateCount();
    window.addEventListener('atomo-snapshot-updated', updateCount);
    return () =>
      window.removeEventListener('atomo-snapshot-updated', updateCount);
  }, []);

  return (
    <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-white dark:bg-[#111724] p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] sm:p-5 transition-colors duration-150">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: App Title & Subtitle */}
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 dark:bg-[#1b55f5] text-white shadow-[0_1px_3px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.16)]">
              <Video className="size-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
                  Live Surveillance
                </h1>
                {/* Clean Status Indicator */}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 shadow-sm">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {alertCount > 0
                      ? `${onlineCount}/${cameraCount} LIVE (${alertCount} Alert)`
                      : `${onlineCount} / ${cameraCount} ONLINE`}
                  </span>
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                WebRTC real-time surveillance feeds and edge neural telemetry
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Switcher */}
          {devices.length > 0 ? (
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span className="hidden text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:inline">
                Node:
              </span>
              <select
                value={selectedDeviceId}
                onChange={(e) => onDeviceChange(e.target.value)}
                aria-label="Filter cameras by device"
                className="h-9 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50 dark:bg-[#0c121e] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] outline-none transition-colors hover:border-slate-300 dark:hover:border-white/20 focus-visible:border-[#1b55f5] focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20"
              >
                {devices.map((d) => (
                  <option
                    key={d.companyDeviceId}
                    value={d.companyDeviceId}
                    className="dark:bg-[#111724] dark:text-slate-200"
                  >
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {/* Audio Mute Toggle */}
          <button
            type="button"
            onClick={onToggleGlobalMute}
            title={
              isGlobalMuted
                ? 'Audio: Muted (Click to Unmute)'
                : 'Audio: Live (Click to Mute)'
            }
            aria-label={
              isGlobalMuted ? 'Unmute all cameras' : 'Mute all cameras'
            }
            className={cn(
              'flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-[transform,background-color,border-color,color] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]',
              isGlobalMuted
                ? 'border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#202b40] hover:border-slate-300 dark:hover:border-white/20'
                : 'border-cyan-300 dark:border-cyan-800/50 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 shadow-sm',
            )}
          >
            {isGlobalMuted ? (
              <VolumeX
                className="size-4 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
            ) : (
              <Volume2
                className="size-4 text-cyan-600 dark:text-cyan-400"
                aria-hidden="true"
              />
            )}
            <span className="hidden sm:inline">
              {isGlobalMuted ? 'Muted' : 'Audio Live'}
            </span>
          </button>

          {/* Snapshots Gallery Shortcut */}
          <button
            type="button"
            onClick={onOpenSnapshotGallery}
            title="Open Snapshot Gallery"
            aria-label="Open Snapshot Gallery"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-[transform,background-color,border-color,color] duration-150 ease-spring hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50 dark:hover:bg-[#202b40] hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.98]"
          >
            <Camera
              className="size-4 text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Snapshots</span>
            {snapshotCount > 0 ? (
              <span className="rounded-md bg-slate-900 dark:bg-[#1b55f5] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-white shadow-sm">
                {snapshotCount}
              </span>
            ) : null}
          </button>

          {/* Density Layout Toggle Capsule */}
          <div
            className="flex rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-100/90 dark:bg-[#0c121e] p-1 shadow-inner"
            role="group"
            aria-label="Layout density presets"
          >
            <button
              type="button"
              onClick={() => onDensityModeChange('comfortable')}
              title="Comfortable Grid"
              aria-label="Comfortable Grid"
              aria-pressed={densityMode === 'comfortable'}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1b55f5]',
                densityMode === 'comfortable'
                  ? 'bg-white dark:bg-[#182030] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10',
              )}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Comfortable</span>
            </button>

            <button
              type="button"
              onClick={() => onDensityModeChange('compact')}
              title="Compact Grid"
              aria-label="Compact Grid"
              aria-pressed={densityMode === 'compact'}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1b55f5]',
                densityMode === 'compact'
                  ? 'bg-white dark:bg-[#182030] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10',
              )}
            >
              <Grid2X2 className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Compact</span>
            </button>

            <button
              type="button"
              onClick={() => onDensityModeChange('matrix')}
              title="Matrix Wall"
              aria-label="Matrix Wall"
              aria-pressed={densityMode === 'matrix'}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1b55f5]',
                densityMode === 'matrix'
                  ? 'bg-[#1b55f5] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10',
              )}
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Matrix Wall</span>
            </button>
          </div>

          {/* Add Camera Action */}
          <Button
            type="button"
            variant="brand"
            size="default"
            onClick={onAddCamera}
            className="h-9 px-3.5 text-xs font-semibold active:scale-[0.98]"
          >
            <Plus className="mr-1 size-3.5" aria-hidden="true" />
            Add Camera
          </Button>
        </div>
      </div>
    </header>
  );
};
