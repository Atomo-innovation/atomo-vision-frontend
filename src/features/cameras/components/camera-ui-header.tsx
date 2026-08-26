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
    <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: App Title & Subtitle */}
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-[0_1px_3px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.16)]">
              <Video className="size-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  Live Surveillance
                </h1>
                {/* Clean Status Indicator */}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 shadow-sm">
                  <span className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
                  <span className="font-mono text-[11px] tabular-nums">
                    {alertCount > 0
                      ? `${onlineCount}/${cameraCount} LIVE (${alertCount} Alert)`
                      : `${onlineCount} / ${cameraCount} ONLINE`}
                  </span>
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500">
                WebRTC real-time surveillance feeds and edge neural telemetry
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Switcher */}
          {devices.length > 0 ? (
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <span className="hidden text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:inline">
                Node:
              </span>
              <select
                value={selectedDeviceId}
                onChange={(e) => onDeviceChange(e.target.value)}
                aria-label="Filter cameras by device"
                className="h-9 rounded-xl border border-slate-200/90 bg-slate-50 px-3 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] outline-none transition-colors hover:border-slate-300 focus-visible:border-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900/20"
              >
                {devices.map((d) => (
                  <option key={d.companyDeviceId} value={d.companyDeviceId}>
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
              'flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
              isGlobalMuted
                ? 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                : 'border-cyan-300 bg-cyan-50 text-cyan-800 shadow-sm',
            )}
          >
            {isGlobalMuted ? (
              <VolumeX className="size-4 text-slate-500" aria-hidden="true" />
            ) : (
              <Volume2 className="size-4 text-cyan-600" aria-hidden="true" />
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
            className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] transition-[transform,background-color,border-color,color] duration-150 ease-out hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 active:scale-[0.97]"
          >
            <Camera className="size-4 text-slate-600" aria-hidden="true" />
            <span className="hidden sm:inline">Snapshots</span>
            {snapshotCount > 0 ? (
              <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-white shadow-sm">
                {snapshotCount}
              </span>
            ) : null}
          </button>

          {/* Density Layout Toggle Capsule */}
          <div
            className="flex rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 shadow-inner"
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
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900',
                densityMode === 'comfortable'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50',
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
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900',
                densityMode === 'compact'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50',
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
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900',
                densityMode === 'matrix'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50',
              )}
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Matrix Wall</span>
            </button>
          </div>

          {/* Add Camera Action */}
          <Button
            type="button"
            size="default"
            onClick={onAddCamera}
            className="h-9 px-3.5 text-xs font-semibold active:scale-[0.97]"
          >
            <Plus className="mr-1 size-3.5" aria-hidden="true" />
            Add Camera
          </Button>
        </div>
      </div>
    </header>
  );
};
