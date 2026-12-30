import {
  AlertCircle,
  Film,
  GripVertical,
  Loader2,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { cn } from '@/utils/cn';

import { EMPTY_CAPTIONS_URL } from '../data/demo-videos';
import { useInViewport } from '../hooks/use-in-viewport';
import { DemoVideo } from '../types';
import { formatCategoryLabel, formatDuration } from '../utils/format';

type DemoVideoCardProps = {
  video: DemoVideo;
  isActive: boolean;
  canManage: boolean;
  isDeleting: boolean;
  isDraggable?: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart?: (id: string) => void;
  onDragOver?: (id: string) => void;
  onDragLeave?: (id: string) => void;
  onDrop?: (targetId: string) => void;
  onDragEnd?: () => void;
  onVisibilityChange: (id: string, isVisible: boolean) => void;
  onHoverChange: (id: string | null) => void;
  onSelect: (video: DemoVideo) => void;
  onEdit: (video: DemoVideo) => void;
  onDelete: (video: DemoVideo) => void;
};

export const DemoVideoCard: React.FC<DemoVideoCardProps> = ({
  video,
  isActive,
  canManage,
  isDeleting,
  isDraggable = false,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onVisibilityChange,
  onHoverChange,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const { ref, isInViewport } = useInViewport<HTMLDivElement>();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);

  // Reset media error flags whenever the backend returns fresh signed URLs.
  useEffect(() => {
    setPosterFailed(false);
  }, [video.posterUrl]);

  useEffect(() => {
    setPreviewFailed(false);
  }, [video.previewUrl]);

  useEffect(() => {
    onVisibilityChange(video.id, isInViewport);
    return () => {
      onVisibilityChange(video.id, false);
    };
  }, [isInViewport, onVisibilityChange, video.id]);

  const shouldMountVideo =
    video.status === 'ready' &&
    Boolean(video.previewUrl) &&
    isActive &&
    !previewFailed;

  const attemptPlay = (element: HTMLVideoElement | null) => {
    if (!element) return;
    element.muted = true;
    element.defaultMuted = true;
    element.loop = true;
    element.playsInline = true;
    const playPromise = element.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore autoplay rejections (e.g., browser power-saving policies).
      });
    }
  };

  useEffect(() => {
    const element = videoRef.current;
    if (!shouldMountVideo) {
      setIsVideoReady(false);
      return;
    }

    if (!element) return;

    attemptPlay(element);

    return () => {
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [shouldMountVideo]);

  const formattedDuration = formatDuration(video.durationSeconds);

  return (
    <div
      ref={ref}
      draggable={isDraggable}
      onDragStart={(event) => {
        if (!isDraggable) return;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', video.id);
        onDragStart?.(video.id);
      }}
      onDragOver={(event) => {
        if (!isDraggable) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        onDragOver?.(video.id);
      }}
      onDragLeave={() => {
        if (!isDraggable) return;
        onDragLeave?.(video.id);
      }}
      onDrop={(event) => {
        if (!isDraggable) return;
        event.preventDefault();
        onDrop?.(video.id);
      }}
      onDragEnd={() => {
        if (!isDraggable) return;
        onDragEnd?.();
      }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm transition-all hover:border-brand-blue/50 dark:border-white/10 dark:bg-brand-dark-card dark:hover:border-blue-400/50',
        isDraggable && 'cursor-grab active:cursor-grabbing',
        isDragging && 'scale-[0.98] opacity-50',
        isDragOver &&
          'border-brand-blue ring-2 ring-brand-blue/50 dark:border-blue-400 dark:ring-blue-400/50',
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(video)}
        onMouseEnter={() => onHoverChange(video.id)}
        onMouseLeave={() => onHoverChange(null)}
        onFocus={() => onHoverChange(video.id)}
        onBlur={() => onHoverChange(null)}
        aria-label={`Preview ${video.title} (${video.label})`}
        className="w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
          {video.status === 'processing' ? (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-4 text-center">
              <Loader2
                className="size-7 animate-spin text-amber-400"
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-amber-300">
                Compressing video...
              </span>
              <span className="text-[11px] text-slate-400">
                Generating poster & preview loop
              </span>
            </div>
          ) : video.status === 'failed' ? (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-red-950/60 via-slate-900 to-slate-950 p-4 text-center">
              <AlertCircle className="size-7 text-red-400" aria-hidden="true" />
              <span className="text-xs font-semibold text-red-300">
                Compression failed
              </span>
              <span className="line-clamp-2 max-w-full text-[11px] text-slate-400">
                {video.errorMessage || 'Check backend logs or re-upload'}
              </span>
            </div>
          ) : video.posterUrl && !posterFailed ? (
            <img
              src={video.posterUrl}
              alt={`${video.title} preview thumbnail`}
              loading="lazy"
              decoding="async"
              onError={() => setPosterFailed(true)}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-4 text-center">
              <div className="flex size-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300">
                <Film className="size-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-slate-300">
                {video.label} Demo
              </span>
            </div>
          )}

          {shouldMountVideo && video.previewUrl && (
            <video
              ref={videoRef}
              data-testid="grid-preview-video"
              src={video.previewUrl}
              poster={
                video.posterUrl && !posterFailed ? video.posterUrl : undefined
              }
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onCanPlay={(event) => {
                setIsVideoReady(true);
                if (event.currentTarget.paused) {
                  attemptPlay(event.currentTarget);
                }
              }}
              onPlaying={() => setIsVideoReady(true)}
              onEnded={(event) => {
                const el = event.currentTarget;
                el.currentTime = 0;
                attemptPlay(el);
              }}
              onError={() => {
                setIsVideoReady(false);
                setPreviewFailed(true);
              }}
              className={cn(
                'absolute inset-0 size-full object-cover transition-opacity duration-200',
                isVideoReady ? 'opacity-100' : 'opacity-0',
              )}
            >
              <track
                kind="captions"
                src={EMPTY_CAPTIONS_URL}
                srcLang="en"
                label="Captions"
              />
            </video>
          )}

          {/* Top row: detection label (left) aligned with category badge (right) */}
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
              <span
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  video.status === 'processing'
                    ? 'bg-amber-400'
                    : video.status === 'failed'
                      ? 'bg-red-400'
                      : isVideoReady
                        ? 'bg-emerald-400'
                        : 'bg-blue-400',
                )}
                aria-hidden="true"
              />
              <span className="truncate">{video.label}</span>
            </span>

            <div className="flex shrink-0 items-center gap-1.5">
              {!video.isActive && (
                <span className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                  Hidden
                </span>
              )}
              <span className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold text-slate-100">
                {formatCategoryLabel(video.category)}
              </span>
            </div>
          </div>

          {/* Duration badge */}
          {formattedDuration && video.status === 'ready' && (
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded bg-slate-950/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-100">
              {formattedDuration}
            </span>
          )}

          {/* Play indicator on hover */}
          {video.status === 'ready' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="flex size-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg">
                <Play
                  className="ml-0.5 size-5 fill-current"
                  aria-hidden="true"
                />
              </span>
            </div>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <div className="flex items-center gap-1.5">
          {isDraggable && (
            <GripVertical
              className="size-4 shrink-0 text-slate-400 opacity-60 transition-opacity group-hover:opacity-100 dark:text-slate-500"
              aria-hidden="true"
            />
          )}
          <button
            type="button"
            onClick={() => onSelect(video)}
            className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-slate-900 transition-colors hover:text-brand-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-slate-100 dark:hover:text-blue-400"
          >
            {video.title}
          </button>
          {canManage && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(video)}
                title="Edit video"
                aria-label={`Edit ${video.title}`}
                className="flex size-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onDelete(video)}
                title="Delete video"
                aria-label={`Delete ${video.title}`}
                className="flex size-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        {video.description && (
          <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
            {video.description}
          </p>
        )}
      </div>
    </div>
  );
};
