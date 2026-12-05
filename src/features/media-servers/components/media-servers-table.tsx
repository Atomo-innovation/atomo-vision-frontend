import { Pencil, Server, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import {
  MEDIA_SERVER_TYPE_LABELS,
  type MediaServerDTO,
} from '@/features/media-servers/types/media-server';
import { cn } from '@/utils/cn';

type MediaServersTableProps = {
  servers: MediaServerDTO[];
  onEdit: (server: MediaServerDTO) => void;
  onDelete: (server: MediaServerDTO) => void;
  onAdd?: () => void;
};

export const MediaServersTable: React.FC<MediaServersTableProps> = ({
  servers,
  onEdit,
  onDelete,
  onAdd,
}) => {
  if (servers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center dark:border-white/10 dark:bg-[#0c121e]">
        <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm dark:bg-[#182030] dark:text-slate-300">
          <Server className="size-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          No media servers registered
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Register a MediaMTX or go2rtc gateway to stream RTSP cameras to the
          browser over WebRTC.
        </p>
        {onAdd ? (
          <Button type="button" size="sm" onClick={onAdd} className="mt-4">
            Add Media Server
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-[#0c121e]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#182030] dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Host</th>
              <th className="px-4 py-3">Ports (RTSP / HTTP / WebRTC)</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {servers.map((server) => (
              <tr
                key={server.media_server_id}
                className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#182030]/60"
              >
                <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                  {server.name}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold',
                      server.type === 'mediamtx'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-800/40 dark:bg-cyan-950/40 dark:text-cyan-300',
                    )}
                  >
                    {MEDIA_SERVER_TYPE_LABELS[server.type] ?? server.type}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                  {server.host}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      RTSP: {server.rtsp_port ?? '—'}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      HTTP: {server.http_port ?? '—'}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      WebRTC: {server.webrtc_port ?? '—'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  {server.username || '—'}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onEdit(server)}
                      title={`Edit ${server.name}`}
                      aria-label={`Edit ${server.name}`}
                      className="h-7 px-2.5 text-xs"
                    >
                      <Pencil className="mr-1 size-3" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onDelete(server)}
                      title={`Delete ${server.name}`}
                      aria-label={`Delete ${server.name}`}
                      className="h-7 border-red-200 bg-red-50 px-2.5 text-xs text-red-700 hover:border-red-600 hover:bg-red-600 hover:text-white dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <Trash2 className="mr-1 size-3" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
