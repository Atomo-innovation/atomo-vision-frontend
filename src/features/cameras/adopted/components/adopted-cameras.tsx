import { Eye, Trash2 } from 'lucide-react';
import React, { Fragment, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CameraCardGrid } from '@/features/cameras/adopted/components/camera-card-grid';
import {
  CameraFilterBar,
  type GroupByOption,
  type StatusFilterOption,
  type ViewModeOption,
} from '@/features/cameras/common/components/camera-filter-bar';
import { CameraMatrixGrid } from '@/features/cameras/matrix/components/camera-matrix-grid';
import { useDebounce } from '@/hooks/use-debounce';
import { cn } from '@/utils/cn';

export type CameraStatus = 'Online' | 'Connecting' | 'Error';

export type AdoptedCamera = {
  id: string;
  name: string;
  status: CameraStatus;
  cameraStatus: string;
  companyDeviceId: string;
  mediaServerId?: string | null;
  cameraType: string;
  manufacturer: string;
  model: string;
  room: string;
  location: string;
  zoneId?: string | null;
  zone: string;
  department: string;
  cameraGroup: string;
  provider: string;
  lastSeen: string;
  rtspUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  errorMessage?: string;
};

type AdoptedCamerasProps = {
  cameras: AdoptedCamera[];
  selectedId: string | null;
  canAdd?: boolean;
  emptyMessage?: string;
  onSelect: (id: string) => void;
  onOpenDetails: (camera: AdoptedCamera) => void;
  onOpenCamera: (camera: AdoptedCamera) => void;
  onAdd: () => void;
  onDelete: (camera: AdoptedCamera) => void;
};

const statusClass: Record<CameraStatus, string> = {
  Online: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Connecting: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Error: 'bg-red-50 text-red-700 ring-red-600/20',
};

export const AdoptedCameras = ({
  cameras,
  selectedId,
  canAdd = true,
  emptyMessage = 'No cameras on this device.',
  onSelect,
  onOpenDetails,
  onOpenCamera,
  onAdd,
  onDelete,
}: AdoptedCamerasProps) => {
  const [viewMode, setViewMode] = useState<ViewModeOption>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('All');
  const [groupBy, setGroupBy] = useState<GroupByOption>('none');

  const selectedCamera = useMemo(
    () => cameras.find((camera) => camera.id === selectedId) ?? null,
    [cameras, selectedId],
  );

  const counts = useMemo(() => {
    let online = 0;
    let connecting = 0;
    let error = 0;
    for (const cam of cameras) {
      if (cam.status === 'Online') online += 1;
      else if (cam.status === 'Connecting') connecting += 1;
      else if (cam.status === 'Error') error += 1;
    }
    return {
      all: cameras.length,
      online,
      connecting,
      error,
    };
  }, [cameras]);

  const filteredCameras = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    return cameras.filter((cam) => {
      if (statusFilter !== 'All' && cam.status !== statusFilter) {
        return false;
      }
      if (q) {
        const matchName = cam.name?.toLowerCase().includes(q);
        const matchRoom = cam.room?.toLowerCase().includes(q);
        const matchZone = cam.zone?.toLowerCase().includes(q);
        const matchDept = cam.department?.toLowerCase().includes(q);
        const matchProv = cam.provider?.toLowerCase().includes(q);
        const matchMfr = cam.manufacturer?.toLowerCase().includes(q);
        const matchModel = cam.model?.toLowerCase().includes(q);
        const matchLoc = cam.location?.toLowerCase().includes(q);
        const matchRtsp = cam.rtspUrl?.toLowerCase().includes(q);
        if (
          !matchName &&
          !matchRoom &&
          !matchZone &&
          !matchDept &&
          !matchProv &&
          !matchMfr &&
          !matchModel &&
          !matchLoc &&
          !matchRtsp
        ) {
          return false;
        }
      }
      return true;
    });
  }, [cameras, statusFilter, debouncedSearchQuery]);

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Camera Management
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Adopted cameras with real-time video surveillance and multi-view
            grid.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (selectedCamera) onOpenCamera(selectedCamera);
            }}
            disabled={!selectedCamera}
          >
            Open Camera
          </Button>
          <Button type="button" onClick={onAdd} disabled={!canAdd}>
            + Add Camera
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!selectedCamera}
            onClick={() => {
              if (selectedCamera) onDelete(selectedCamera);
            }}
          >
            Delete
          </Button>
        </div>
      </header>

      {/* Filter and View Mode Toolbar */}
      <CameraFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        counts={counts}
        totalFiltered={filteredCameras.length}
      />

      {/* Main View Area: Card Grid, Surveillance Matrix, or Table */}
      {viewMode === 'grid' ? (
        <CameraCardGrid
          cameras={filteredCameras}
          selectedId={selectedId}
          groupBy={groupBy}
          onSelect={onSelect}
          onOpenDetails={onOpenDetails}
          onOpenCamera={onOpenCamera}
          onDelete={onDelete}
        />
      ) : viewMode === 'matrix' ? (
        <CameraMatrixGrid
          cameras={filteredCameras}
          onOpenDetails={onOpenDetails}
          onOpenLiveDialog={onOpenCamera}
          emptyStateLabel={
            cameras.length === 0
              ? emptyMessage
              : 'No cameras match your search or filter.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Camera Name</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Manufacturer / Model</th>
                <th className="px-5 py-3">Room</th>
                <th className="px-5 py-3">Provider</th>
                <th className="px-5 py-3">Last Seen</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCameras.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {cameras.length === 0
                      ? emptyMessage
                      : 'No cameras match your search or filter.'}
                  </td>
                </tr>
              ) : (
                filteredCameras.map((camera) => (
                  <Fragment key={camera.id}>
                    <tr
                      className={cn(
                        'cursor-pointer transition-colors hover:bg-slate-50',
                        selectedId === camera.id && 'bg-slate-50',
                      )}
                      onClick={() => {
                        onSelect(camera.id);
                        onOpenDetails(camera);
                      }}
                    >
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {camera.name}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
                            statusClass[camera.status],
                          )}
                        >
                          {camera.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        <div className="font-medium">{camera.manufacturer}</div>
                        <div className="text-xs text-slate-500">
                          {camera.model}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {camera.room}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {camera.provider}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {camera.lastSeen}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="View"
                            aria-label={`View ${camera.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCamera(camera);
                            }}
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Delete"
                            aria-label={`Delete ${camera.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(camera);
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {camera.status === 'Error' && camera.errorMessage ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="bg-red-50 px-5 py-2 text-sm text-red-700"
                        >
                          Error: {camera.errorMessage}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <footer className="border-t border-slate-200 pt-3 text-sm text-slate-500">
        Showing {filteredCameras.length} of {cameras.length} cameras
      </footer>
    </section>
  );
};
