import { Camera, Grid2X2, List, Plus, Search, X } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

export type ManagementViewMode = 'cards' | 'table';

type CameraManagementHeaderProps = {
  cameraCount: number;
  onlineCount: number;
  alertCount: number;
  viewMode: ManagementViewMode;
  onViewModeChange: (mode: ManagementViewMode) => void;
  selectedDeviceId: string;
  onDeviceChange: (id: string) => void;
  devices: Array<{ companyDeviceId: string; name: string }>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedRoom: string;
  onRoomChange: (room: string) => void;
  rooms: string[];
  onAddCamera: () => void;
};

export const CameraManagementHeader: React.FC<CameraManagementHeaderProps> = ({
  cameraCount,
  onlineCount,
  alertCount,
  viewMode,
  onViewModeChange,
  selectedDeviceId,
  onDeviceChange,
  devices,
  searchQuery,
  onSearchChange,
  selectedRoom,
  onRoomChange,
  rooms,
  onAddCamera,
}) => {
  return (
    <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-white dark:bg-[#111724] p-4 shadow-sm sm:p-5 transition-colors duration-150">
      {/* Top Row: Title, Stats, and Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Branding & Status Counter */}
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 dark:bg-[#1b55f5] text-white shadow-sm">
              <Camera className="size-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
                  Camera Management
                </h1>
                {/* Clean Status Pill */}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {alertCount > 0
                      ? `${onlineCount}/${cameraCount} Online (${alertCount} Alert)`
                      : `${onlineCount} of ${cameraCount} Online`}
                  </span>
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Configure, adopt, and manage camera endpoints
              </p>
            </div>
          </div>
        </div>

        {/* Right: Device Dropdown & View Mode Switcher & Add Camera */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Selector */}
          {devices.length > 0 ? (
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="hidden text-slate-500 dark:text-slate-400 sm:inline">
                Device:
              </span>
              <select
                value={selectedDeviceId}
                onChange={(e) => onDeviceChange(e.target.value)}
                aria-label="Filter cameras by device"
                className="h-9 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50 dark:bg-[#0c121e] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-sm outline-none transition-colors hover:border-slate-300 dark:hover:border-white/20 focus-visible:border-[#1b55f5] focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20"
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

          {/* Dual View Mode Segmented Capsule Switcher */}
          <div
            className="flex rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-[#0c121e] p-1 shadow-sm"
            role="group"
            aria-label="Camera view mode switcher"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              title="Camera View (Grid Cards)"
              aria-label="Camera View (Grid Cards)"
              aria-pressed={viewMode === 'cards'}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]',
                viewMode === 'cards'
                  ? 'bg-white dark:bg-[#182030] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10',
              )}
            >
              <Grid2X2 className="size-3.5" aria-hidden="true" />
              <span>Camera View</span>
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              title="Tabular View (Data Table)"
              aria-label="Tabular View (Data Table)"
              aria-pressed={viewMode === 'table'}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]',
                viewMode === 'table'
                  ? 'bg-[#1b55f5] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10',
              )}
            >
              <List className="size-3.5" aria-hidden="true" />
              <span>Tabular View</span>
            </button>
          </div>

          {/* Add Camera Button */}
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

      {/* Bottom Filter Strip: Search and Room Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-white/10 pt-3">
        <div className="flex min-w-[280px] flex-1 flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative max-w-md flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by camera name, IP, room, or model..."
              aria-label="Search cameras"
              className="h-9 w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0c121e] px-8 text-xs font-medium text-slate-900 dark:text-slate-100 transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:border-[#1b55f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Room Filter Dropdown */}
          {rooms.length > 0 ? (
            <select
              value={selectedRoom}
              onChange={(e) => onRoomChange(e.target.value)}
              aria-label="Filter by room or zone"
              className="h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0c121e] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-sm outline-none transition-colors hover:border-slate-300 dark:hover:border-white/20 focus-visible:border-[#1b55f5]"
            >
              <option value="" className="dark:bg-[#111724]">
                All Rooms &amp; Zones
              </option>
              {rooms.map((r) => (
                <option key={r} value={r} className="dark:bg-[#111724]">
                  {r}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
          Total:{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {cameraCount}
          </span>{' '}
          cameras
        </div>
      </div>
    </header>
  );
};
