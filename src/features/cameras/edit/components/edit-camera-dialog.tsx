import { Loader2, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';

import type { CameraDeviceOption } from '@/features/cameras/add/api/get-camera-devices';
import { useCameraModelAssignments } from '@/features/cameras/adopted/api/get-camera-model-assignments';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import {
  EditCameraForm,
  type EditCameraInput,
} from '@/features/cameras/edit/components/edit-camera-form';
import { useMediaServers } from '@/features/media-servers/api/manage-media-servers';
import { useModels } from '@/features/models/api/get-models';

type EditCameraDialogProps = {
  open: boolean;
  camera: AdoptedCamera | null;
  devices: CameraDeviceOption[];
  onClose: () => void;
  onSave: (values: EditCameraInput) => void;
};

export const EditCameraDialog = ({
  open,
  camera,
  devices,
  onClose,
  onSave,
}: EditCameraDialogProps) => {
  const { data: models = [], isLoading: isLoadingModels } = useModels({
    queryConfig: { enabled: open },
  });
  const { data: mediaServers = [], isLoading: isLoadingMediaServers } =
    useMediaServers({
      queryConfig: { enabled: open },
    });

  const { data: assignments = [], isLoading: isLoadingAssignments } =
    useCameraModelAssignments({
      cameraId: camera?.id ?? '',
      config: { enabled: open && !!camera } as any,
    });

  const initialAssignedModelIds = useMemo(() => {
    return new Set(
      assignments.filter((a) => !a.is_deleted).map((a) => a.model_id),
    );
  }, [assignments]);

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

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close edit camera dialog"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-camera-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2
              id="edit-camera-title"
              className="text-base font-semibold text-slate-900"
            >
              Edit camera
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Update camera identity, media server, placement, models and
              streams.
            </p>
          </div>
          <button
            type="button"
            title="Close"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:px-6">
          {isLoadingAssignments ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="size-8 animate-spin text-indigo-600" />
            </div>
          ) : (
            <EditCameraForm
              key={camera.id}
              camera={camera}
              devices={devices}
              mediaServers={mediaServers}
              isLoadingMediaServers={isLoadingMediaServers}
              models={models}
              initialAssignedModelIds={initialAssignedModelIds}
              isLoadingModels={isLoadingModels}
              onBack={onClose}
              onSave={onSave}
            />
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
};
