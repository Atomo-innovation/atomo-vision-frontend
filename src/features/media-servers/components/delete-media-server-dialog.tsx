import { Trash2 } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { useDeleteMediaServer } from '@/features/media-servers/api/manage-media-servers';
import type { MediaServerDTO } from '@/features/media-servers/types/media-server';

type DeleteMediaServerDialogProps = {
  open: boolean;
  server?: MediaServerDTO | null;
  onClose: () => void;
};

export const DeleteMediaServerDialog: React.FC<
  DeleteMediaServerDialogProps
> = ({ open, server, onClose }) => {
  const { addNotification } = useNotifications();
  const deleteMutation = useDeleteMediaServer();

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

  if (!open || !server) return null;

  const handleDelete = () => {
    deleteMutation.mutate(server.media_server_id, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'Media Server deleted',
          message: `${server.name} has been removed. Any linked cameras have had their media server unassigned.`,
        });
        onClose();
      },
      onError: () => {
        addNotification({
          type: 'error',
          title: 'Delete failed',
          message: 'Failed to delete media server. Please try again.',
        });
      },
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close delete media server dialog"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-media-server-title"
        className="relative z-10 w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#182030]"
      >
        <div className="p-5 pt-6">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
            <Trash2
              className="size-6 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
          </div>
          <h2
            id="delete-media-server-title"
            className="text-center text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Delete Media Server?
          </h2>
          <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {server.name}
            </span>
            ?
          </p>
          <p className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300">
            Cameras currently linked to this server will have their{' '}
            <code className="font-mono font-semibold">media_server_id</code>{' '}
            cleared and will stop streaming until reassigned.
          </p>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#111724]">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={deleteMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleDelete}
            isLoading={deleteMutation.isPending}
            className="border-transparent bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700"
          >
            Delete
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
};
