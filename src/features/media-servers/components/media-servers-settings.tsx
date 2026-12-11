import { Plus, RefreshCw } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaServers } from '@/features/media-servers/api/manage-media-servers';
import { DeleteMediaServerDialog } from '@/features/media-servers/components/delete-media-server-dialog';
import { MediaServerFormDialog } from '@/features/media-servers/components/media-server-form-dialog';
import { MediaServersTable } from '@/features/media-servers/components/media-servers-table';
import type { MediaServerDTO } from '@/features/media-servers/types/media-server';

export const MediaServersSettings: React.FC = () => {
  const { data: servers = [], isLoading, isError, refetch } = useMediaServers();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<MediaServerDTO | null>(
    null,
  );
  const [deletingServer, setDeletingServer] = useState<MediaServerDTO | null>(
    null,
  );

  const handleOpenAdd = () => {
    setEditingServer(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (server: MediaServerDTO) => {
    setEditingServer(server);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Media Servers
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure MediaMTX or go2rtc streaming gateways used for live WebRTC
            camera playback.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          icon={<Plus className="size-4" />}
          onClick={handleOpenAdd}
        >
          Add Media Server
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <Skeleton height={36} className="w-full" />
          <Skeleton height={36} className="w-full" />
          <Skeleton height={36} className="w-full" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 p-6 text-center dark:border-red-900/40 dark:bg-red-950/20">
          <p className="text-sm font-medium text-red-700 dark:text-red-300">
            Failed to load media servers.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="mt-3"
          >
            <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <MediaServersTable
          servers={servers}
          onEdit={handleOpenEdit}
          onDelete={setDeletingServer}
          onAdd={handleOpenAdd}
        />
      )}

      <MediaServerFormDialog
        open={isFormOpen}
        server={editingServer}
        onClose={() => {
          setIsFormOpen(false);
          setEditingServer(null);
        }}
      />

      <DeleteMediaServerDialog
        open={Boolean(deletingServer)}
        server={deletingServer}
        onClose={() => setDeletingServer(null)}
      />
    </div>
  );
};
