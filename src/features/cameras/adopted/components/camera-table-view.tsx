import { Edit2, Info, Play, Server, Square, Trash2, Video } from 'lucide-react';
import React, { useEffect, useMemo, useRef } from 'react';

import { Button } from '@/components/ui/button';
import type {
  AdoptedCamera,
  CameraStatus,
} from '@/features/cameras/adopted/components/adopted-cameras';
import type { DeviceCameraAssignmentDto, MediaServerDTO } from '@/types/api';
import { cn } from '@/utils/cn';

const statusBadgeClass: Record<CameraStatus, string> = {
  Online:
    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40',
  Connecting:
    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/40',
  Error:
    'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/40',
};

type CameraTableViewProps = {
  cameras: AdoptedCamera[];
  mediaServers?: MediaServerDTO[];
  assignmentsByCameraId?: Map<string, DeviceCameraAssignmentDto>;
  togglingJobCameraId?: string | null;
  onToggleCameraJob?: (
    camera: AdoptedCamera,
    assignment?: DeviceCameraAssignmentDto,
  ) => void;
  isCameraVisible?: (cameraId: string) => boolean;
  onToggleCameraVisibility?: (camera: AdoptedCamera) => void;
  selectedCameraIds: Set<string>;
  onToggleSelectCamera: (id: string) => void;
  onToggleSelectAll: () => void;
  onInfoCamera: (camera: AdoptedCamera) => void;
  onEditCamera: (camera: AdoptedCamera) => void;
  onDeleteCamera: (camera: AdoptedCamera) => void;
  emptyMessage?: string;
  onAddCamera?: () => void;
};

export const CameraTableView: React.FC<CameraTableViewProps> = ({
  cameras,
  mediaServers = [],
  assignmentsByCameraId,
  togglingJobCameraId,
  onToggleCameraJob,
  isCameraVisible,
  onToggleCameraVisibility,
  selectedCameraIds,
  onToggleSelectCamera,
  onToggleSelectAll,
  onInfoCamera,
  onEditCamera,
  onDeleteCamera,
  emptyMessage = 'No cameras configured.',
  onAddCamera,
}) => {
  const masterCheckboxRef = useRef<HTMLInputElement>(null);

  const mediaServerById = useMemo(
    () =>
      new Map(mediaServers.map((server) => [server.media_server_id, server])),
    [mediaServers],
  );

  const hasVisibilityColumn = Boolean(onToggleCameraVisibility);
  const allSelected =
    cameras.length > 0 && cameras.every((c) => selectedCameraIds.has(c.id));
  const someSelected =
    cameras.some((c) => selectedCameraIds.has(c.id)) && !allSelected;

  useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors duration-150 dark:border-white/10 dark:bg-[#111724]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[840px] text-left text-xs">
          {/* Table Header */}
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#182030]/80 dark:text-slate-400">
            <tr>
              <th className="w-12 px-4 py-3.5 text-center">
                <input
                  ref={masterCheckboxRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Select all cameras in table"
                  className="size-4 cursor-pointer rounded-md border-slate-300 bg-white text-[#1b55f5] transition-colors focus:ring-[#1b55f5] focus:ring-offset-0 dark:border-white/20 dark:bg-[#0c121e]"
                />
              </th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Camera Name</th>
              <th className="px-4 py-3.5">RTSP / Stream Endpoint</th>
              <th className="px-4 py-3.5">Media Server</th>
              <th className="px-4 py-3.5">AI Job</th>
              <th className="px-4 py-3.5">Type / Model</th>
              <th className="px-4 py-3.5">Department</th>
              {hasVisibilityColumn ? (
                <th className="whitespace-nowrap px-4 py-3.5">Visibility</th>
              ) : null}
              <th className="px-4 py-3.5 pr-6 text-right">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {cameras.length === 0 ? (
              <tr>
                <td
                  colSpan={hasVisibilityColumn ? 10 : 9}
                  className="py-16 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  <div className="flex flex-col items-center justify-center">
                    <Video
                      className="mb-2 size-8 text-slate-300 dark:text-slate-600"
                      aria-hidden="true"
                    />
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {emptyMessage}
                    </p>
                    {onAddCamera ? (
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        onClick={onAddCamera}
                        className="mt-3 text-xs font-semibold"
                      >
                        + Add Camera
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              cameras.map((camera) => {
                const isSelected = selectedCameraIds.has(camera.id);
                const assignedServer = camera.mediaServerId
                  ? mediaServerById.get(camera.mediaServerId)
                  : undefined;
                const assignment = assignmentsByCameraId?.get(camera.id);
                const jobStatus = (assignment?.status || '').toLowerCase();
                const isJobRunning = jobStatus === 'running';
                const isTogglingJob = togglingJobCameraId === camera.id;

                return (
                  <tr
                    key={camera.id}
                    className={cn(
                      'group transition-[background-color] duration-150 ease-out hover:bg-slate-50 dark:hover:bg-[#182030]/60',
                      isSelected &&
                        'bg-slate-50 dark:bg-[#182030]/90 font-medium',
                    )}
                  >
                    {/* Checkbox */}
                    <td className="px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectCamera(camera.id)}
                        aria-label={`Select camera ${camera.name}`}
                        className="size-4 cursor-pointer rounded-md border-slate-300 bg-white text-[#1b55f5] transition-colors focus:ring-[#1b55f5] focus:ring-offset-0 dark:border-white/20 dark:bg-[#0c121e]"
                      />
                    </td>

                    {/* Status */}
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold border',
                          statusBadgeClass[camera.status],
                        )}
                      >
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            camera.status === 'Online' && 'bg-emerald-500',
                            camera.status === 'Connecting' && 'bg-amber-500',
                            camera.status === 'Error' && 'bg-red-500',
                          )}
                        />
                        {camera.status}
                      </span>
                    </td>

                    {/* Camera Name & Room */}
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {camera.name}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {camera.room || camera.location || 'General Room'}
                        {camera.zone ? ` · ${camera.zone}` : ''}
                      </div>
                    </td>

                    {/* RTSP / Stream URL */}
                    <td className="px-4 py-3.5">
                      <span className="rounded-md border border-slate-200/80 bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300">
                        {camera.rtspUrl ? (
                          camera.rtspUrl.replace(/:\/\/.*@/, '://***@')
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            No RTSP URL
                          </span>
                        )}
                      </span>
                    </td>

                    {/* Media Server */}
                    <td className="px-4 py-3.5">
                      {assignedServer ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800/40 dark:bg-blue-950/40 dark:text-blue-300">
                          <Server className="size-3" aria-hidden="true" />
                          <span>{assignedServer.name}</span>
                          <span className="font-mono text-[10px] opacity-75">
                            ({assignedServer.type})
                          </span>
                        </span>
                      ) : camera.mediaServerId ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">
                          {camera.mediaServerId.slice(0, 8)}…
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* AI Job */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize',
                              isJobRunning
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : jobStatus === 'paused'
                                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                                  : assignment
                                    ? 'border-slate-200 bg-slate-100 text-slate-700'
                                    : 'border-dashed border-slate-200 bg-slate-50 text-slate-500',
                            )}
                          >
                            {assignment
                              ? jobStatus === 'running'
                                ? 'Running'
                                : jobStatus === 'paused'
                                  ? 'Paused'
                                  : 'Stopped'
                              : 'Unassigned'}
                          </span>
                          {assignment?.runtime_status ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              {assignment.runtime_status}
                            </span>
                          ) : null}
                          {onToggleCameraJob ? (
                            <button
                              type="button"
                              disabled={isTogglingJob}
                              onClick={() =>
                                onToggleCameraJob(camera, assignment)
                              }
                              aria-label={
                                isJobRunning
                                  ? `Stop Job for ${camera.name}`
                                  : `Start Job for ${camera.name}`
                              }
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-50',
                                isJobRunning
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
                              )}
                            >
                              {isJobRunning ? (
                                <>
                                  <Square
                                    className="size-2.5"
                                    aria-hidden="true"
                                  />
                                  Stop Job
                                </>
                              ) : (
                                <>
                                  <Play
                                    className="size-2.5"
                                    aria-hidden="true"
                                  />
                                  Start Job
                                </>
                              )}
                            </button>
                          ) : null}
                        </div>
                        {assignment?.last_error ? (
                          <span
                            title={assignment.last_error}
                            className="max-w-[200px] truncate text-[10px] font-medium text-red-600"
                          >
                            {assignment.last_error}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Type & Model */}
                    <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {camera.cameraType || camera.manufacturer || 'RTSP'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {camera.model || '—'}
                      </div>
                    </td>

                    {/* Department */}
                    <td className="px-4 py-3.5 font-medium text-slate-600 dark:text-slate-300">
                      {camera.department || 'Security'}
                    </td>

                    {/* Dashboard Visibility Toggle (Live Surveillance & Person Analytics) */}
                    {onToggleCameraVisibility ? (
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {(() => {
                          const isShown = isCameraVisible?.(camera.id) ?? true;
                          return (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isShown}
                                aria-label={`Show ${camera.name} on Live Surveillance and Person Analytics`}
                                title={
                                  isShown
                                    ? `Hide ${camera.name} from Live Surveillance & Person Analytics`
                                    : `Show ${camera.name} on Live Surveillance & Person Analytics`
                                }
                                onClick={() => onToggleCameraVisibility(camera)}
                                className={cn(
                                  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] focus-visible:ring-offset-1',
                                  isShown
                                    ? 'bg-emerald-500'
                                    : 'bg-slate-300 dark:bg-slate-600',
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'pointer-events-none inline-block size-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
                                    isShown
                                      ? 'translate-x-2'
                                      : '-translate-x-2',
                                  )}
                                />
                              </button>
                              <span
                                className={cn(
                                  'text-[11px] font-semibold',
                                  isShown
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-slate-400 dark:text-slate-500',
                                )}
                              >
                                {isShown ? 'Shown' : 'Hidden'}
                              </span>
                            </div>
                          );
                        })()}
                      </td>
                    ) : null}

                    {/* Action Buttons: High-Visibility Tactile Action Pills */}
                    <td className="whitespace-nowrap px-4 py-3.5 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Info Button Pill */}
                        <button
                          type="button"
                          onClick={() => onInfoCamera(camera)}
                          title={`View ${camera.name} info`}
                          aria-label={`View ${camera.name} info`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-[transform,background-color,border-color,color] duration-150 ease-spring hover:border-[#1b55f5] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.98] dark:border-white/10 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40]"
                        >
                          <Info className="size-3.5" aria-hidden="true" />
                          <span>Info</span>
                        </button>

                        {/* Edit Button Pill */}
                        <button
                          type="button"
                          onClick={() => onEditCamera(camera)}
                          title={`Edit ${camera.name}`}
                          aria-label={`Edit ${camera.name}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-[transform,background-color,border-color,color] duration-150 ease-spring hover:border-[#1b55f5] hover:bg-[#1b55f5] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.98] dark:border-white/10 dark:bg-[#182030] dark:text-slate-300"
                        >
                          <Edit2 className="size-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        {/* Delete Button Pill */}
                        <button
                          type="button"
                          onClick={() => onDeleteCamera(camera)}
                          title={`Delete ${camera.name}`}
                          aria-label={`Delete ${camera.name}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 transition-[transform,background-color,border-color,color] duration-150 ease-spring hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 active:scale-[0.98] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-500 dark:border-white/10 dark:bg-[#182030]/60 dark:text-slate-400">
        <div>
          Showing{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {cameras.length}
          </span>{' '}
          camera endpoints
        </div>
        {selectedCameraIds.size > 0 ? (
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {selectedCameraIds.size} selected for batch actions
          </div>
        ) : null}
      </footer>
    </div>
  );
};
