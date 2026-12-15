import { Video } from 'lucide-react';
import React from 'react';
import { useNavigate } from 'react-router';

import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { CameraUICard } from '@/features/cameras/components/camera-ui-card';

import type { CameraLiveOccupancyDTO } from '../types/person-analytics';

interface PersonLiveSurveillanceProps {
  cameras: AdoptedCamera[];
  selectedCameraId: string;
  onCameraChange: (cameraId: string) => void;
  liveCameras?: CameraLiveOccupancyDTO[];
}

export const PersonLiveSurveillance: React.FC<PersonLiveSurveillanceProps> = ({
  cameras,
  selectedCameraId,
  onCameraChange,
  liveCameras = [],
}) => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();

  const activeCamera =
    cameras.find((cam) => cam.id === selectedCameraId) ?? cameras[0] ?? null;

  const liveInfo = activeCamera
    ? liveCameras.find((item) => item.camera_id === activeCamera.id)
    : undefined;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="size-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Live Person Surveillance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live camera stream with Person model bounding boxes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {liveInfo ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300">
              {liveInfo.current_count}{' '}
              {liveInfo.current_count === 1 ? 'person' : 'people'}
            </span>
          ) : null}

          {cameras.length > 0 ? (
            <select
              aria-label="Surveillance camera"
              value={activeCamera?.id ?? ''}
              onChange={(e) => onCameraChange(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {activeCamera ? (
        <CameraUICard
          key={activeCamera.id}
          camera={activeCamera}
          density="comfortable"
          allowedClasses={['person']}
          onOpenLive={(cam) => navigate(paths.app.cameraLive.getHref(cam.id))}
          onOpenDetails={() => navigate(paths.app.cameras.getHref())}
          onDelete={(cam) => {
            addNotification({
              type: 'info',
              title: 'Manage in Cameras',
              message: `Open Cameras to edit or remove ${cam.name}.`,
            });
          }}
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400 dark:border-white/10 dark:bg-white/[0.02]">
          No adopted camera feeds match the current Person model filter.
        </div>
      )}
    </div>
  );
};
