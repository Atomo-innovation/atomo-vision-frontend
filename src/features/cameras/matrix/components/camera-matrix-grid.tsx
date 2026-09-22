import {
  Building2,
  Grid2X2,
  Grid3X3,
  LayoutDashboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  StopCircle,
  Tv,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Button } from '@/components/ui/button';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { CameraMatrixTile } from '@/features/cameras/matrix/components/camera-matrix-tile';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { cn } from '@/utils/cn';

export type MatrixLayout =
  | '1x1'
  | '2x2'
  | '3x3'
  | '4x4'
  | '1-hero-5-sub'
  | 'auto';

type CameraMatrixGridProps = {
  cameras: AdoptedCamera[];
  onOpenDetails: (camera: AdoptedCamera) => void;
  onOpenLiveDialog?: (camera: AdoptedCamera) => void;
  emptyStateLabel?: string;
  onSwitchToAllDevices?: () => void;
  onManageCameras?: () => void;
};

const layoutSlots: Record<Exclude<MatrixLayout, 'auto'>, number> = {
  '1x1': 1,
  '2x2': 4,
  '3x3': 9,
  '4x4': 16,
  '1-hero-5-sub': 6,
};

const CameraMatrixGridComponent: React.FC<CameraMatrixGridProps> = ({
  cameras,
  onOpenDetails,
  onOpenLiveDialog,
  emptyStateLabel,
  onSwitchToAllDevices,
  onManageCameras,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useLocalStorage<MatrixLayout>(
    'atomo_matrix_layout',
    '2x2',
  );
  const [assignedIds, setAssignedIds] = useLocalStorage<(string | null)[]>(
    'atomo_matrix_slots',
    [],
  );
  const [isKiosk, setIsKiosk] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourIntervalSec, setTourIntervalSec] = useState(15);
  const [tourCountdown, setTourCountdown] = useState(tourIntervalSec);
  const [, setTourOffset] = useState(0);

  const slotCount = useMemo(() => {
    if (layout === 'auto')
      return Math.max(1, Math.min(16, cameras.length || 4));
    return layoutSlots[layout] ?? 4;
  }, [cameras.length, layout]);

  // Automatically load available cameras into slots on load / camera updates
  useEffect(() => {
    if (cameras.length === 0) return;

    setAssignedIds((previous) => {
      const next: (string | null)[] = [];
      for (let index = 0; index < slotCount; index += 1) {
        const previousId = previous[index];
        // If a valid camera is already assigned, keep it
        if (previousId && cameras.some((camera) => camera.id === previousId)) {
          next.push(previousId);
        } else {
          // Automatically assign available camera at index
          const autoCam = cameras[index] ?? null;
          next.push(autoCam?.id ?? null);
        }
      }
      const isSame =
        previous.length === next.length &&
        previous.every((val, idx) => val === next[idx]);
      return isSame ? previous : next;
    });
  }, [cameras, setAssignedIds, slotCount]);

  useEffect(() => {
    if (!isTourActive || cameras.length <= slotCount) {
      setTourCountdown(tourIntervalSec);
      return;
    }

    setTourCountdown(tourIntervalSec);
    const interval = window.setInterval(() => {
      setTourCountdown((previous) => {
        if (previous > 1) return previous - 1;

        setTourOffset((currentOffset) => {
          const nextOffset = (currentOffset + slotCount) % cameras.length;
          setAssignedIds(
            Array.from(
              { length: slotCount },
              (_, index) =>
                cameras[(nextOffset + index) % cameras.length]?.id ?? null,
            ),
          );
          return nextOffset;
        });
        return tourIntervalSec;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [cameras, isTourActive, setAssignedIds, slotCount, tourIntervalSec]);

  const handleSelectCamera = useCallback(
    (slotIndex: number, cameraId: string) => {
      setAssignedIds((previous) => {
        const next = [...previous];
        next[slotIndex] = cameraId;
        return next;
      });
    },
    [setAssignedIds],
  );

  const handleClearSlot = useCallback(
    (slotIndex: number) => {
      setAssignedIds((previous) => {
        const next = [...previous];
        next[slotIndex] = null;
        return next;
      });
    },
    [setAssignedIds],
  );

  const fillAllSlots = useCallback(() => {
    setAssignedIds(
      Array.from(
        { length: slotCount },
        (_, index) => cameras[index]?.id ?? null,
      ),
    );
  }, [cameras, setAssignedIds, slotCount]);

  const clearAllSlots = useCallback(() => {
    setAssignedIds(new Array(slotCount).fill(null));
  }, [setAssignedIds, slotCount]);

  const handleFocusSlot = useCallback(
    (camera: AdoptedCamera) => {
      setLayout('1x1');
      setAssignedIds([camera.id]);
    },
    [setAssignedIds, setLayout],
  );

  // Memoize callbacks for CameraMatrixTile to prevent re-renders
  const handleOpenDetailsCallback = useCallback(
    (camera: AdoptedCamera) => onOpenDetails(camera),
    [onOpenDetails],
  );
  const handleOpenLiveDialogCallback = useCallback(
    (camera: AdoptedCamera) => onOpenLiveDialog?.(camera),
    [onOpenLiveDialog],
  );

  const toggleKiosk = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      void container.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsKiosk(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const gridClass = useMemo(() => {
    if (layout === '1x1') return 'grid-cols-1';
    if (layout === '2x2') return 'grid-cols-1 md:grid-cols-2';
    if (layout === '3x3') return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    if (layout === '1-hero-5-sub') return 'grid-cols-1 lg:grid-cols-3';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  }, [layout]);

  const layouts: {
    value: MatrixLayout;
    label: string;
    title: string;
    icon: typeof Square;
  }[] = [
    { value: '1x1', label: '1×1', title: '1x1 Single Focus', icon: Square },
    { value: '2x2', label: '2×2', title: '2x2 Quad View', icon: Grid2X2 },
    { value: '3x3', label: '3×3', title: '3x3 9-Grid Wall', icon: Grid3X3 },
    {
      value: '1-hero-5-sub',
      label: '1+5',
      title: '1-Hero + 5-Subordinate Wall',
      icon: LayoutDashboard,
    },
    { value: '4x4', label: '4×4', title: '4x4 16-Grid Wall', icon: LayoutGrid },
    {
      value: 'auto',
      label: 'Auto',
      title: 'Dynamic Auto Grid',
      icon: LayoutGrid,
    },
  ];

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111724] p-4 text-slate-900 dark:text-slate-100 shadow-sm transition-all',
        isKiosk &&
          'fixed inset-0 z-[150] size-full overflow-y-auto rounded-none border-none bg-slate-950 p-4 sm:p-6 text-white',
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-900 dark:text-white">
              Surveillance Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {cameras.length} cameras available · {slotCount} slot
              {slotCount === 1 ? '' : 's'} active
            </p>
          </div>
          {isTourActive ? (
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              Touring: {tourCountdown}s
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-[#182030]"
            role="group"
            aria-label="Surveillance matrix layout presets"
          >
            {layouts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={item.title}
                  aria-label={item.title}
                  aria-pressed={layout === item.value}
                  onClick={() => setLayout(item.value)}
                  className={cn(
                    'flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                    layout === item.value
                      ? 'bg-white dark:bg-[#111724] text-slate-900 dark:text-white shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsTourActive((value) => !value)}
            disabled={cameras.length <= slotCount}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40',
              isTourActive
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100'
                : 'bg-slate-100 dark:bg-[#182030] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#202b40]',
            )}
            title={
              cameras.length <= slotCount
                ? 'Need more cameras than active slots to tour'
                : 'Auto-cycle cameras on a timer'
            }
            aria-label={isTourActive ? 'Stop guard tour' : 'Start guard tour'}
          >
            {isTourActive ? (
              <StopCircle className="size-3.5" aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            {isTourActive ? 'Stop Tour' : 'Guard Tour'}
          </button>

          {isTourActive ? (
            <select
              aria-label="Guard tour cycle interval"
              value={tourIntervalSec}
              onChange={(event) =>
                setTourIntervalSec(Number(event.target.value))
              }
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800 outline-none hover:border-slate-400 dark:border-white/10 dark:bg-[#182030] dark:text-slate-200 dark:hover:border-white/20"
            >
              {[10, 15, 30, 60].map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds}s
                </option>
              ))}
            </select>
          ) : null}

          <button
            type="button"
            onClick={fillAllSlots}
            title="Auto-fill all slots"
            aria-label="Auto-fill all slots"
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40]"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Fill</span>
          </button>
          <button
            type="button"
            onClick={clearAllSlots}
            title="Clear all slots"
            aria-label="Clear all slots"
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Clear</span>
          </button>
          <button
            type="button"
            onClick={toggleKiosk}
            title="Toggle Kiosk Fullscreen Mode"
            aria-label={
              isKiosk ? 'Exit Kiosk Fullscreen' : 'Enter Kiosk Fullscreen'
            }
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40]"
          >
            {isKiosk ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isKiosk ? 'Exit Kiosk' : 'Kiosk'}
            </span>
          </button>
        </div>
      </header>

      {cameras.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Tv
            className="size-12 text-slate-400 dark:text-slate-600"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
            {emptyStateLabel
              ? `No cameras connected to ${emptyStateLabel}`
              : 'No cameras available for monitoring'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Adopt or discover cameras to populate the surveillance wall.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {onSwitchToAllDevices ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onSwitchToAllDevices}
                className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#182030] dark:text-slate-200 dark:hover:bg-[#202b40]"
              >
                <Building2 className="mr-1.5 size-3.5" aria-hidden="true" />
                Switch to All Devices
              </Button>
            ) : null}
            {onManageCameras ? (
              <Button type="button" size="sm" onClick={onManageCameras}>
                Manage Cameras
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={cn('grid min-h-[420px] gap-3.5', gridClass)}>
          {Array.from({ length: slotCount }).map((_, index) => {
            const cameraId = assignedIds[index];
            const camera = cameraId
              ? cameras.find((item) => item.id === cameraId) ?? null
              : null;
            const isHero = layout === '1-hero-5-sub' && index === 0;
            return (
              <CameraMatrixTile
                key={`slot-${index}-${cameraId ?? 'empty'}`}
                slotIndex={index}
                camera={camera}
                allCameras={cameras}
                onSelectCamera={handleSelectCamera}
                onClearSlot={handleClearSlot}
                onFocusSlot={handleFocusSlot}
                onOpenDetails={handleOpenDetailsCallback}
                onOpenLiveDialog={handleOpenLiveDialogCallback}
                isFocused={layout === '1x1'}
                className={isHero ? 'lg:col-span-2 lg:row-span-2' : undefined}
                aspectRatioClass={isHero ? 'aspect-[16/10]' : 'aspect-video'}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CameraMatrixGrid = React.memo(CameraMatrixGridComponent);
