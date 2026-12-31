import { Edit2, Info, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import type {
  AdoptedCamera,
  CameraStatus,
} from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { cn } from '@/utils/cn';

const statusBadgeClass: Record<CameraStatus, string> = {
  Online: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40',
  Connecting: 'bg-amber-950/80 text-amber-300 border-amber-500/40',
  Error: 'bg-red-950/80 text-red-300 border-red-500/40',
};

type CameraManagementCardProps = {
  camera: AdoptedCamera;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  isCameraVisible?: boolean;
  onToggleCameraVisibility?: (camera: AdoptedCamera) => void;
  onInfo: (camera: AdoptedCamera) => void;
  onEdit: (camera: AdoptedCamera) => void;
  onDelete: (camera: AdoptedCamera) => void;
};

export const CameraManagementCard: React.FC<CameraManagementCardProps> = ({
  camera,
  isSelected = false,
  onToggleSelect,
  isCameraVisible = true,
  onToggleCameraVisibility,
  onInfo,
  onEdit,
  onDelete,
}) => {
  return (
    <div
      role="article"
      aria-label={`Camera card: ${camera.name}`}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-white dark:bg-[#111724] shadow-sm transition-[transform,box-shadow,border-color] duration-150 ease-spring hover:-translate-y-0.5 hover:shadow-md',
        isSelected
          ? 'border-[#1b55f5] ring-2 ring-[#1b55f5]'
          : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20',
      )}
    >
      {/* Top Preview Surface */}
      <div className="relative aspect-video w-full select-none overflow-hidden bg-slate-950">
        <StreamPlayer
          camera={camera}
          isSubStream={true}
          showControls={false}
          showTopHud={false}
          showTelemetryHUD={false}
          showAiOverlay={false}
          enablePTZ={false}
          autoPlay={true}
          muted={true}
          className="pointer-events-none size-full"
        />

        {/* Top Overlay */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-3">
          {/* Multi-Select Checkbox */}
          {onToggleSelect ? (
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-black/60 px-2 py-1 backdrop-blur-sm transition-colors hover:bg-black/80">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(camera.id)}
                aria-label={`Select ${camera.name}`}
                className="size-4 cursor-pointer rounded border-white/40 bg-black/50 text-[#1b55f5] focus:ring-1 focus:ring-white"
              />
              <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                Select
              </span>
            </label>
          ) : (
            <div />
          )}

          {/* Status Badge */}
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md border',
              statusBadgeClass[camera.status],
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                camera.status === 'Online' && 'bg-emerald-400',
                camera.status === 'Connecting' && 'bg-amber-400',
                camera.status === 'Error' && 'bg-red-400',
              )}
              aria-hidden="true"
            />
            {camera.status}
          </span>
        </div>
      </div>

      {/* Card Content & Metadata */}
      <div className="flex flex-col gap-3 bg-white p-4 text-slate-900 transition-colors duration-150 dark:bg-[#111724] dark:text-slate-100">
        <div>
          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
            {camera.name}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {camera.room || camera.location || 'Default Room'}
            {camera.zone ? ` · ${camera.zone}` : ''}
          </p>
        </div>

        {/* Specs Line */}
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#182030]">
          <span className="truncate font-medium text-slate-600 dark:text-slate-300">
            {camera.manufacturer || 'Standard IP'}
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {camera.model || 'ONVIF S'}
          </span>
        </div>

        {/* Dashboard Visibility Toggle (Live Surveillance & Person Analytics) */}
        {onToggleCameraVisibility ? (
          <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#182030]/60">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Visibility
            </span>
            <div className="inline-flex items-center gap-2">
              <span
                className={cn(
                  'text-[11px] font-semibold',
                  isCameraVisible
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-400 dark:text-slate-500',
                )}
              >
                {isCameraVisible ? 'Shown' : 'Hidden'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isCameraVisible}
                aria-label={`Show ${camera.name} on Live Surveillance and Person Analytics`}
                title={
                  isCameraVisible
                    ? `Hide ${camera.name} from Live Surveillance & Person Analytics`
                    : `Show ${camera.name} on Live Surveillance & Person Analytics`
                }
                onClick={() => onToggleCameraVisibility(camera)}
                className={cn(
                  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] focus-visible:ring-offset-1',
                  isCameraVisible
                    ? 'bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-600',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none inline-block size-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
                    isCameraVisible ? 'translate-x-2' : '-translate-x-2',
                  )}
                />
              </button>
            </div>
          </div>
        ) : null}

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onInfo(camera)}
            title={`Info ${camera.name}`}
            aria-label={`Info ${camera.name}`}
            className="flex-1 border-slate-200 text-xs font-semibold text-slate-700 hover:border-[#1b55f5] hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-[#202b40]"
          >
            <Info className="mr-1.5 size-3.5" aria-hidden="true" />
            Info
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(camera)}
            title={`Edit ${camera.name}`}
            aria-label={`Edit ${camera.name}`}
            className="flex-1 border-slate-200 text-xs font-semibold text-slate-700 hover:border-[#1b55f5] hover:bg-[#1b55f5] hover:text-white dark:border-white/10 dark:text-slate-300"
          >
            <Edit2 className="mr-1.5 size-3.5" aria-hidden="true" />
            Edit
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => onDelete(camera)}
            title={`Delete ${camera.name}`}
            aria-label={`Delete ${camera.name}`}
            className="border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:border-red-600 hover:bg-red-600 hover:text-white dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
};
