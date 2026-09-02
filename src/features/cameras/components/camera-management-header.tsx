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
    <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Top Row: Title, Stats, and Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Branding & Status Counter */}
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <Camera className="size-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  Camera Management
                </h1>
                {/* Clean Status Pill */}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  <span className="tabular-nums">
                    {alertCount > 0
                      ? `${onlineCount}/${cameraCount} Online (${alertCount} Alert)`
                      : `${onlineCount} of ${cameraCount} Online`}
                  </span>
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500">
                Configure, adopt, and manage camera endpoints
              </p>
            </div>
          </div>
        </div>

        {/* Right: Device Dropdown & View Mode Switcher & Add Camera */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Selector */}
          {devices.length > 0 ? (
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span className="hidden text-slate-500 sm:inline">Device:</span>
              <select
                value={selectedDeviceId}
                onChange={(e) => onDeviceChange(e.target.value)}
                aria-label="Filter cameras by device"
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 shadow-sm outline-none transition-colors hover:border-slate-300 focus-visible:border-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900/20"
              >
                {devices.map((d) => (
                  <option key={d.companyDeviceId} value={d.companyDeviceId}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {/* Dual View Mode Segmented Capsule Switcher */}
          <div
            className="flex rounded-xl border border-slate-200 bg-slate-100/90 p-1 shadow-sm"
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
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50',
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
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                viewMode === 'table'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50',
              )}
            >
              <List className="size-3.5" aria-hidden="true" />
              <span>Tabular View</span>
            </button>
          </div>

          {/* Add Camera Button */}
          <Button
            type="button"
            size="default"
            onClick={onAddCamera}
            className="h-9 bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 active:scale-[0.96]"
          >
            <Plus className="mr-1 size-3.5" aria-hidden="true" />
            Add Camera
          </Button>
        </div>
      </div>

      {/* Bottom Filter Strip: Search and Room Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex min-w-[280px] flex-1 flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative max-w-md flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by camera name, IP, room, or model..."
              aria-label="Search cameras"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-8 text-xs font-medium text-slate-900 transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 focus-visible:border-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-700"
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
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 shadow-sm outline-none transition-colors hover:border-slate-300 focus-visible:border-slate-900"
            >
              <option value="">All Rooms &amp; Zones</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="text-xs font-medium tabular-nums text-slate-500">
          Total:{' '}
          <span className="font-semibold text-slate-900">{cameraCount}</span>{' '}
          cameras
        </div>
      </div>
    </header>
  );
};
