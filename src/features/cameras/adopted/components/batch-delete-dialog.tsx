import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';

type BatchDeleteDialogProps = {
  open: boolean;
  cameras: AdoptedCamera[];
  onClose: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
};

export const BatchDeleteDialog: React.FC<BatchDeleteDialogProps> = ({
  open,
  cameras,
  onClose,
  onConfirm,
  isDeleting = false,
}) => {
  useEffect(() => {
    if (!open || isDeleting) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isDeleting, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 duration-150 animate-in fade-in-0 sm:p-6">
      <button
        type="button"
        aria-label="Close batch delete dialog"
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
        disabled={isDeleting}
      />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Confirm Batch Deletion"
        className="relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-red-200 bg-white p-6 shadow-2xl duration-150 animate-in zoom-in-95"
      >
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold tracking-tight text-slate-900">
              Delete {cameras.length} Selected Camera
              {cameras.length === 1 ? '' : 's'}?
            </h3>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
              Are you sure you want to delete the following cameras? This action
              cannot be undone and will remove all associated stream
              configurations and surveillance feeds.
            </p>

            {/* List of camera names */}
            <div className="mt-4 max-h-48 divide-y divide-slate-200/60 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              {cameras.map((camera) => (
                <div
                  key={camera.id}
                  className="flex items-center justify-between py-1.5 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {camera.name}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {camera.room || camera.location || 'Default Room'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            aria-label="Close dialog"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isDeleting}
            className="text-xs font-semibold"
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onConfirm}
            disabled={isDeleting}
            className="bg-red-600 text-xs font-semibold transition-transform hover:bg-red-700 active:scale-[0.97]"
          >
            {isDeleting ? (
              <>
                <Loader2
                  className="mr-1.5 size-3.5 animate-spin"
                  aria-hidden="true"
                />
                Deleting {cameras.length} Cameras…
              </>
            ) : (
              <>
                <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
                Confirm Deletion ({cameras.length})
              </>
            )}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
