import { AlertTriangle, MapPin, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';

type DeleteCameraDialogProps = {
  camera: AdoptedCamera | null;
  open: boolean;
  isDeleting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export const DeleteCameraDialog = ({
  camera,
  open,
  isDeleting = false,
  onClose,
  onConfirm,
}: DeleteCameraDialogProps) => {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDeleting, onClose, open]);

  if (!open || !camera) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close delete confirmation"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
        disabled={isDeleting}
        onClick={onClose}
      />
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-camera-title"
        aria-describedby="delete-camera-description"
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={isDeleting}
            onClick={onClose}
            className="-mr-1 -mt-1 inline-flex size-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3">
          <h2
            id="delete-camera-title"
            className="text-lg font-semibold text-slate-900"
          >
            Delete camera?
          </h2>
          <p
            id="delete-camera-description"
            className="mt-1 text-sm leading-6 text-slate-600"
          >
            This removes the camera and its configured stream sources. This
            action cannot be undone.
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="font-medium text-slate-900">{camera.name}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {camera.location || camera.room || camera.zone || 'No location'}
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
              {camera.status}
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
            className="gap-2"
          >
            {isDeleting ? <Spinner size="sm" /> : null}
            {isDeleting ? 'Deleting...' : 'Delete Camera'}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
};
