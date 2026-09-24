import { Tv } from 'lucide-react';
import React, { useCallback, useMemo } from 'react';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import type { GroupByOption } from '@/features/cameras/common/components/camera-filter-bar';
import { CameraUICard } from '@/features/cameras/components/camera-ui-card';
import { cn } from '@/utils/cn';

type CameraCardGridProps = {
  cameras: AdoptedCamera[];
  selectedId?: string | null;
  groupBy: GroupByOption;
  onSelect: (id: string) => void;
  onOpenDetails: (camera: AdoptedCamera) => void;
  onOpenCamera: (camera: AdoptedCamera) => void;
  onDelete: (camera: AdoptedCamera) => void;
  density?: 'comfortable' | 'compact';
  isGlobalMuted?: boolean;
};

const CameraCardGridComponent: React.FC<CameraCardGridProps> = ({
  cameras,
  groupBy,
  onSelect,
  onOpenDetails,
  onOpenCamera,
  onDelete,
  density = 'comfortable',
  isGlobalMuted = true,
}) => {
  // Memoize handlers to prevent re-renders in CameraUICard
  const handleOpenLive = useCallback(
    (cam: AdoptedCamera) => onOpenCamera(cam),
    [onOpenCamera],
  );
  const handleOpenDetails = useCallback(
    (cam: AdoptedCamera) => {
      onSelect(cam.id);
      onOpenDetails(cam);
    },
    [onSelect, onOpenDetails],
  );
  const handleDelete = useCallback(
    (cam: AdoptedCamera) => onDelete(cam),
    [onDelete],
  );
  // Group cameras if grouping is active
  const groupedData = useMemo(() => {
    if (groupBy === 'none') {
      return [{ groupName: 'All Cameras', items: cameras }];
    }

    const map = new Map<string, AdoptedCamera[]>();
    for (const camera of cameras) {
      let key = 'Unassigned';
      if (groupBy === 'zone') key = camera.zone?.trim() || 'No Zone';
      else if (groupBy === 'department')
        key = camera.department?.trim() || 'No Department';
      else if (groupBy === 'provider')
        key = camera.provider?.trim() || camera.cameraType || 'Other';

      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(camera);
    }

    return Array.from(map.entries()).map(([groupName, items]) => ({
      groupName,
      items,
    }));
  }, [cameras, groupBy]);

  if (cameras.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-14 text-center text-slate-900 shadow-sm dark:border-white/10 dark:bg-[#111724] dark:text-white">
        <Tv
          className="size-10 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          No matching cameras
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Try adjusting your search query or status filter.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groupedData.map(({ groupName, items }) => (
        <section key={groupName} className="space-y-3">
          {groupBy !== 'none' ? (
            <div className="flex items-center gap-2 border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold tracking-wide text-white">
                {groupName}
              </h3>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-400 ring-1 ring-white/10">
                {items.length}
              </span>
            </div>
          ) : null}

          <div
            className={cn(
              'grid gap-4.5',
              density === 'comfortable'
                ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
            )}
          >
            {items.map((camera) => (
              <CameraUICard
                key={camera.id}
                camera={camera}
                density={density}
                isGlobalMuted={isGlobalMuted}
                onOpenLive={handleOpenLive}
                onOpenDetails={handleOpenDetails}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export const CameraCardGrid = React.memo(CameraCardGridComponent);
