import React, { useCallback } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import type { HomeCamera } from '@/features/home/api/get-home-cameras';
import { cn } from '@/utils/cn';

type CameraFeedGridProps = {
  cameras: HomeCamera[];
  isLoading?: boolean;
  onRefresh: () => void;
};

type CameraFeedCardProps = {
  camera: HomeCamera;
  onRefresh: () => void;
  onOpen: (id: string) => void;
  onOptions: () => void;
};

const CameraFeedCard = React.memo(
  ({ camera, onRefresh, onOpen, onOptions }: CameraFeedCardProps) => {
    return (
      <article className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
        <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
          <StreamPlayer
            camera={camera}
            protocol="WebRTC"
            quality="Mid"
            showControls={false}
            showTelemetry={false}
            showAiOverlay={false}
            enablePTZ={false}
            isSubStream={true}
            autoPlay={true}
            muted={true}
            className="size-full"
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/30" />

          <span
            className={cn(
              'absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-medium backdrop-blur-md ring-1 ring-inset',
              camera.status === 'Online' &&
                'bg-emerald-500/20 text-emerald-200 ring-emerald-500/30',
              camera.status === 'Connecting' &&
                'bg-amber-500/20 text-amber-200 ring-amber-500/30',
              camera.status === 'Error' &&
                'bg-red-500/20 text-red-200 ring-red-500/30',
            )}
          >
            {camera.status}
          </span>

          <div className="pointer-events-none absolute bottom-3 left-3 text-white drop-shadow-md">
            <p className="text-sm font-semibold">{camera.name}</p>
            <p className="text-xs text-white/75">{camera.snapshotLabel}</p>
          </div>
        </div>

        <div className="space-y-3 p-3">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{camera.lastSeen}</span>
            <span>{camera.latencyMs} ms</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRefresh}
            >
              Refresh
            </Button>
            <Button type="button" size="sm" onClick={() => onOpen(camera.id)}>
              Open
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onOptions}>
              Options
            </Button>
          </div>
        </div>
      </article>
    );
  },
);
CameraFeedCard.displayName = 'CameraFeedCard';

export const CameraFeedGrid = ({
  cameras,
  isLoading,
  onRefresh,
}: CameraFeedGridProps) => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();

  const handleOpen = useCallback(
    (id: string) => {
      navigate(paths.app.cameraLive.getHref(id));
    },
    [navigate],
  );

  const handleOptions = useCallback(() => {
    addNotification({
      type: 'info',
      title: 'Options',
      message: 'Stub action for now.',
    });
  }, [addNotification]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Cameras</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Snapshot cards from your adopted cameras.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onRefresh}>
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => navigate(paths.app.cameras.getHref())}
          >
            More
          </Button>
        </div>
      </header>

      {isLoading ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">
          Loading cameras…
        </p>
      ) : cameras.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">
          No cameras yet. Add one from Cameras.
        </p>
      ) : (
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
          {cameras.map((camera) => (
            <CameraFeedCard
              key={camera.id}
              camera={camera}
              onRefresh={onRefresh}
              onOpen={handleOpen}
              onOptions={handleOptions}
            />
          ))}
        </div>
      )}
    </section>
  );
};
