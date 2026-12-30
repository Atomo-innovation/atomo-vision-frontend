import {
  AlertCircle,
  CheckCircle2,
  Film,
  Loader2,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import React from 'react';

import { DemoVideo } from '../types';
import {
  formatCategoryLabel,
  formatDuration,
  formatFileSize,
  getCompressionSavingsPercent,
} from '../utils/format';

type DemoVideosTableProps = {
  videos: DemoVideo[];
  canManage: boolean;
  deletingId: string | null;
  onSelect: (video: DemoVideo) => void;
  onEdit: (video: DemoVideo) => void;
  onDelete: (video: DemoVideo) => void;
};

const StatusPill = ({ video }: { video: DemoVideo }) => {
  if (video.status === 'processing') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        Compressing
      </span>
    );
  }
  if (video.status === 'failed') {
    return (
      <span
        title={video.errorMessage ?? 'Compression failed'}
        className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300"
      >
        <AlertCircle className="size-3" aria-hidden="true" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
      <CheckCircle2 className="size-3" aria-hidden="true" />
      Ready
    </span>
  );
};

export const DemoVideosTable: React.FC<DemoVideosTableProps> = ({
  videos,
  canManage,
  deletingId,
  onSelect,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
              <th className="px-4 py-3">Video</th>
              <th className="px-4 py-3">Label</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Size (Raw → Compressed)</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
            {videos.map((video) => {
              const duration = formatDuration(video.durationSeconds);
              const savings = getCompressionSavingsPercent(
                video.originalSizeBytes,
                video.compressedSizeBytes,
              );
              return (
                <tr
                  key={video.id}
                  className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelect(video)}
                        aria-label={`Preview ${video.title}`}
                        className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {video.posterUrl ? (
                          <img
                            src={video.posterUrl}
                            alt={`${video.title} thumbnail`}
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover"
                          />
                        ) : (
                          <Film
                            className="size-4 text-slate-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {video.title}
                        </p>
                        <p className="truncate font-mono text-xs text-slate-400">
                          {video.originalFilename || video.id}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-brand-blue/10 px-2 py-0.5 text-xs font-semibold text-brand-blue dark:bg-blue-400/15 dark:text-blue-300">
                      {video.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatCategoryLabel(video.category)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill video={video} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {duration ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                    <span>{formatFileSize(video.originalSizeBytes)}</span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span>{formatFileSize(video.compressedSizeBytes)}</span>
                    {savings !== null && (
                      <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        -{savings}%
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelect(video)}
                        title="Preview video"
                        aria-label={`Play ${video.title}`}
                        className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Play className="size-3.5" aria-hidden="true" />
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(video)}
                            title="Edit video"
                            aria-label={`Edit ${video.title}`}
                            className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === video.id}
                            onClick={() => onDelete(video)}
                            title="Delete video"
                            aria-label={`Delete ${video.title}`}
                            className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:border-red-900/50 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
