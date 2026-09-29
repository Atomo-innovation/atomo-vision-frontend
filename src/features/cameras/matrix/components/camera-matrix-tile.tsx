import { ChevronDown, Expand, Info, Tv, X } from 'lucide-react';
import React, { useState } from 'react';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { cn } from '@/utils/cn';

type CameraMatrixTileProps = {
  slotIndex: number;
  camera: AdoptedCamera | null;
  allCameras: AdoptedCamera[];
  onSelectCamera: (slotIndex: number, cameraId: string) => void;
  onClearSlot: (slotIndex: number) => void;
  onFocusSlot: (camera: AdoptedCamera) => void;
  onOpenDetails: (camera: AdoptedCamera) => void;
  onOpenLiveDialog?: (camera: AdoptedCamera) => void;
  isFocused?: boolean;
  className?: string;
  aspectRatioClass?: string;
};

const CameraMatrixTileComponent: React.FC<CameraMatrixTileProps> = ({
  slotIndex,
  camera,
  allCameras,
  onSelectCamera,
  onClearSlot,
  onFocusSlot,
  onOpenDetails,
  onOpenLiveDialog,
  isFocused = false,
  className,
  aspectRatioClass,
}) => {
  const [showPicker, setShowPicker] = useState(false);

  if (!camera) {
    return (
      <div
        className={cn(
          'group relative flex size-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#111724] p-4 text-center transition-all duration-200 hover:border-slate-400 dark:hover:border-white/20 hover:bg-slate-100 dark:hover:bg-[#182030]',
          aspectRatioClass || 'aspect-video',
          className,
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-xl bg-slate-200 text-slate-600 transition-colors group-hover:bg-slate-300 group-hover:text-slate-900 dark:bg-[#182030] dark:text-slate-400 dark:group-hover:bg-[#202b40] dark:group-hover:text-white">
          <Tv className="size-5" aria-hidden="true" />
        </div>
        <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
          Slot {slotIndex + 1} Unassigned
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Choose a camera to monitor
        </p>

        <div className="mt-3">
          <select
            aria-label={`Assign camera to slot ${slotIndex + 1}`}
            value=""
            onChange={(e) => {
              if (e.target.value) {
                onSelectCamera(slotIndex, e.target.value);
              }
            }}
            className="h-8 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 outline-none transition-colors hover:border-slate-400 focus:border-[#1b55f5] focus:ring-1 focus:ring-[#1b55f5] dark:border-white/10 dark:bg-[#182030] dark:text-slate-200 dark:hover:border-white/20"
          >
            <option value="" disabled className="dark:bg-[#111724]">
              + Assign camera
            </option>
            {allCameras.map((cam) => (
              <option key={cam.id} value={cam.id} className="dark:bg-[#111724]">
                {cam.name} ({cam.room || cam.location || 'Default'})
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      aria-label={`Camera slot ${slotIndex + 1}: ${camera.name}`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onOpenLiveDialog) {
            onOpenLiveDialog(camera);
          } else {
            onFocusSlot(camera);
          }
        }
      }}
      onDoubleClick={() => onOpenLiveDialog?.(camera)}
      className={cn(
        'group relative flex size-full flex-col overflow-hidden rounded-2xl bg-slate-950 shadow-md ring-1 ring-slate-200 dark:ring-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-[#1b55f5] hover:shadow-lg',
        aspectRatioClass || 'aspect-video',
        isFocused && 'ring-2 ring-emerald-500',
        className,
      )}
    >
      <StreamPlayer
        camera={camera}
        isSubStream={!isFocused}
        aspectRatio="fill"
        showControls={false}
        showTopHud={false}
        showTelemetryHUD={false}
        enablePTZ={isFocused}
        autoPlay={true}
      />

      {/* Top Left Slot Tag & Swap Dropdown */}
      <div className="absolute left-2.5 top-2.5 z-20 flex items-center gap-1.5 opacity-90 transition-opacity group-hover:opacity-100">
        <span className="flex size-5 items-center justify-center rounded bg-black/70 text-[10px] font-bold text-slate-300 backdrop-blur-sm">
          {slotIndex + 1}
        </span>

        {showPicker ? (
          <div className="relative">
            <select
              aria-label={`Switch camera for slot ${slotIndex + 1}`}
              value={camera.id}
              onChange={(e) => {
                onSelectCamera(slotIndex, e.target.value);
                setShowPicker(false);
              }}
              onBlur={() => setShowPicker(false)}
              className="h-6 rounded bg-slate-900/90 pl-1.5 pr-6 text-[11px] font-medium text-white shadow-lg outline-none ring-1 ring-white/20 backdrop-blur"
            >
              {allCameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm hover:bg-black/80"
            title="Switch slot camera"
            aria-label={`Switch camera for slot ${slotIndex + 1}. Currently assigned to ${camera.name}`}
          >
            <span className="max-w-[90px] truncate">{camera.name}</span>
            <ChevronDown className="size-3 text-slate-400" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Top Right Slot Controls */}
      <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={() =>
            onOpenLiveDialog ? onOpenLiveDialog(camera) : onFocusSlot(camera)
          }
          className="flex size-6 items-center justify-center rounded bg-black/70 text-white backdrop-blur-sm transition-colors hover:bg-black hover:text-emerald-400"
          title="Open Full Live Stream & Gateway Config"
          aria-label={`Open full live stream dialog for ${camera.name}`}
        >
          <Expand className="size-3" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDetails(camera)}
          className="flex size-6 items-center justify-center rounded bg-black/70 text-white backdrop-blur-sm transition-colors hover:bg-black hover:text-sky-400"
          title="Inspect Camera Details"
          aria-label={`Inspect camera details for ${camera.name}`}
        >
          <Info className="size-3" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onClearSlot(slotIndex)}
          className="flex size-6 items-center justify-center rounded bg-black/70 text-white backdrop-blur-sm transition-colors hover:bg-red-600/90"
          title="Unassign Slot"
          aria-label={`Unassign slot ${slotIndex + 1}`}
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export const CameraMatrixTile = React.memo(CameraMatrixTileComponent);
