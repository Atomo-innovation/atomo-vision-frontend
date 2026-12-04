import { Cable, LayoutGrid, Puzzle, Settings, X, Loader2 } from 'lucide-react';
import { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';

import { useCameraModelAssignments } from '@/features/cameras/adopted/api/get-camera-model-assignments';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { useMediaServers } from '@/features/media-servers/api/manage-media-servers';
import { useModels } from '@/features/models/api/get-models';
import { getModelIcon } from '@/features/models/utils/icons';
import { cn } from '@/utils/cn';

export type DrawerTab = 'overview' | 'sources' | 'settings' | 'plugins';

type CameraDetailsDrawerProps = {
  camera: AdoptedCamera | null;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
};

const tabs: { id: DrawerTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'sources', label: 'Sources', icon: Cable },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'plugins', label: 'Plugins', icon: Puzzle },
];

const statusClass = {
  Online: 'bg-emerald-500/15 text-emerald-700',
  Connecting: 'bg-amber-500/15 text-amber-700',
  Error: 'bg-red-500/15 text-red-700',
} as const;

export const CameraDetailsDrawer = ({
  camera,
  open,
  onClose,
}: CameraDetailsDrawerProps) => {
  const [tab, setTab] = useState<DrawerTab>('overview');

  const { data: allModels = [], isLoading: isLoadingModels } = useModels();
  const { data: mediaServers = [] } = useMediaServers({
    queryConfig: { enabled: open },
  });
  const assignedMediaServer = useMemo(
    () =>
      camera?.mediaServerId
        ? mediaServers.find((s) => s.media_server_id === camera.mediaServerId)
        : undefined,
    [mediaServers, camera?.mediaServerId],
  );
  const { data: assignments = [], isLoading: isLoadingAssignments } =
    useCameraModelAssignments({
      cameraId: camera?.id ?? '',
      config: { enabled: open && !!camera && tab === 'plugins' } as any,
    });

  const assignedModelIds = useMemo(() => {
    return new Set(
      assignments.filter((a: any) => !a.is_deleted).map((a: any) => a.model_id),
    );
  }, [assignments]);

  useEffect(() => {
    if (!open || !camera) return;
    setTab('overview');
  }, [open, camera]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open || !camera) return null;

  const now = new Date().toLocaleString();
  const liveCount = camera.rtspUrl ? 1 : 0;
  const sourcesCount = liveCount + 1; // plus snapshot

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <button
        type="button"
        aria-label="Close camera details"
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-150"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-drawer-title"
        className="absolute inset-y-0 right-0 flex h-dvh w-full max-w-md flex-col border-l border-slate-200/80 bg-white text-slate-900 shadow-2xl duration-200 animate-in slide-in-from-right dark:border-white/10 dark:bg-[#111724] dark:text-slate-100"
      >
        <div className="shrink-0 border-b border-slate-200/80 bg-slate-50/50 dark:border-white/10 dark:bg-[#182030]/50">
          <header className="flex items-center gap-3 px-6 py-4">
            <h2
              id="camera-drawer-title"
              className="min-w-0 flex-1 truncate text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {camera.name}
            </h2>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-400 shadow-sm transition-[background-color,color,transform] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.95] dark:border-white/10 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40] dark:hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>

          <nav className="flex px-3" aria-label="Camera drawer tabs">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex flex-1 flex-col items-center gap-1.5 px-2 pb-3 pt-1.5 text-xs font-semibold tracking-tight transition-[color,border-color] duration-150',
                    active
                      ? 'border-b-2 border-[#1b55f5] text-[#1b55f5] dark:text-[#3b82f6]'
                      : 'border-b-2 border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'overview' ? (
            <div className="space-y-5">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-950 shadow-inner">
                <StreamPlayer
                  camera={camera}
                  protocol="WebRTC"
                  quality="High"
                  showControls={false}
                  showTelemetry={false}
                  autoPlay={true}
                  muted={true}
                  className="size-full"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/20" />
                <span className="pointer-events-none absolute left-3 top-3 text-xs text-white/90 drop-shadow-md">
                  {now}
                </span>
                <span className="pointer-events-none absolute bottom-3 left-3 text-sm font-semibold tracking-wide text-white drop-shadow-md">
                  {camera.manufacturer.toLowerCase().includes('tp-link')
                    ? 'tapo'
                    : camera.manufacturer}
                </span>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Overview
                </p>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Status</span>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-medium',
                        statusClass[camera.status],
                      )}
                    >
                      {camera.status}
                    </span>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Sources</span>
                    <strong className="text-slate-900">{sourcesCount}</strong>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Live streams</span>
                    <strong className="text-slate-900">{liveCount}</strong>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Location</span>
                    <strong className="text-slate-900">
                      {camera.location || '—'}
                    </strong>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Zone</span>
                    <strong className="text-slate-900">
                      {camera.zone || '—'}
                    </strong>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Department</span>
                    <strong className="text-slate-900">
                      {camera.department || '—'}
                    </strong>
                  </li>
                  <li className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-500">Group</span>
                    <strong className="text-slate-900">
                      {camera.cameraGroup || '—'}
                    </strong>
                  </li>
                  <li className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="text-slate-500">Media Server</span>
                    <strong className="text-right text-slate-900">
                      {assignedMediaServer
                        ? `${assignedMediaServer.name} (${assignedMediaServer.type})`
                        : camera.mediaServerId || 'Not assigned'}
                    </strong>
                  </li>
                </ul>
              </div>

              <p className="text-center text-sm text-slate-500">
                No sensors available
              </p>
            </div>
          ) : null}

          {tab === 'sources' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Configured Sources
                </h3>
                <p className="text-xs text-slate-500">
                  Read-only view of the camera&apos;s active streams.
                </p>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-900">
                    High stream
                  </p>
                  <span className="rounded border bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    high
                  </span>
                </div>
                <p className="break-all text-sm text-slate-600">
                  {camera.rtspUrl || 'No RTSP URL configured'}
                </p>
              </div>
            </div>
          ) : null}

          {tab === 'settings' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Camera Details
                </h3>
                <p className="text-xs text-slate-500">
                  Read-only view of the camera&apos;s settings. Edit these in
                  the Edit Camera page.
                </p>
              </div>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Name
                  </span>
                  <strong className="text-slate-900">{camera.name}</strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Status
                  </span>
                  <strong className="text-slate-900">
                    {camera.cameraStatus || camera.status}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Location
                  </span>
                  <strong className="text-slate-900">
                    {camera.location || '—'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Zone
                  </span>
                  <strong className="text-slate-900">
                    {camera.zone || '—'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Department
                  </span>
                  <strong className="text-slate-900">
                    {camera.department || '—'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Group
                  </span>
                  <strong className="text-slate-900">
                    {camera.cameraGroup || '—'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Camera Type
                  </span>
                  <strong className="text-slate-900">
                    {camera.cameraType || 'RTSP'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Media Server
                  </span>
                  <strong className="text-slate-900">
                    {assignedMediaServer
                      ? `${assignedMediaServer.name} (${assignedMediaServer.type} · ${assignedMediaServer.host})`
                      : camera.mediaServerId || 'Not assigned'}
                  </strong>
                </li>
                <li className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Device Link
                  </span>
                  <strong className="break-all font-mono text-xs text-slate-900">
                    {camera.companyDeviceId || '—'}
                  </strong>
                </li>
              </ul>
            </div>
          ) : null}

          {tab === 'plugins' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Assigned Models
                </h3>
                <p className="text-xs text-slate-500">
                  Read-only view of the AI models running on this camera.
                </p>
              </div>

              {isLoadingModels || isLoadingAssignments ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="size-5 animate-spin text-slate-400" />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {allModels
                    .filter((model) => assignedModelIds.has(model.model_id))
                    .map((model) => {
                      const Icon = getModelIcon(model.model_name);

                      return (
                        <div
                          key={model.model_id}
                          className="relative flex w-full items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left transition-all"
                        >
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 p-2 text-slate-600 shadow-sm">
                            <Icon className="size-6" aria-hidden="true" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-900">
                              {model.model_name}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                                Confidence:{' '}
                                {(model.confidence_threshold * 100).toFixed(0)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {assignedModelIds.size === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center">
                      <Puzzle className="mx-auto mb-2 size-6 text-slate-400" />
                      <p className="text-sm font-medium text-slate-500">
                        No models assigned
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Use the Edit Camera menu to assign models.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </aside>
    </div>,
    document.body,
  );
};
