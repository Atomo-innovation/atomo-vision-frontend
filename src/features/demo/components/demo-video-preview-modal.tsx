import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Film,
  Loader2,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { EMPTY_CAPTIONS_URL } from '../data/demo-videos';
import { DemoVideo } from '../types';
import {
  formatCategoryLabel,
  formatDuration,
  formatFileSize,
} from '../utils/format';

type DemoVideoPreviewModalProps = {
  video: DemoVideo | null;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
};

export const DemoVideoPreviewModal: React.FC<DemoVideoPreviewModalProps> = ({
  video,
  currentIndex,
  totalCount,
  onClose,
  onPrevious,
  onNext,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [sourceStage, setSourceStage] = useState<'full' | 'preview' | 'error'>(
    'full',
  );

  useEffect(() => {
    setSourceStage('full');
  }, [video?.id, video?.fullVideoUrl, video?.previewUrl]);

  useEffect(() => {
    if (!video) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft' && totalCount > 1) {
        onPrevious();
      } else if (event.key === 'ArrowRight' && totalCount > 1) {
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, onNext, onPrevious, totalCount, video]);

  useEffect(() => {
    const element = videoRef.current;
    return () => {
      if (!element) return;
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [sourceStage, video?.id]);

  if (!video) return null;

  const isPlayable = video.status === 'ready';
  const activeSrc = !isPlayable
    ? null
    : sourceStage === 'full'
      ? video.fullVideoUrl || video.previewUrl
      : sourceStage === 'preview'
        ? video.previewUrl
        : null;

  const handleVideoError = () => {
    setSourceStage((stage) =>
      stage === 'full' && video.previewUrl && video.fullVideoUrl
        ? 'preview'
        : 'error',
    );
  };

  const formattedDuration = formatDuration(video.durationSeconds);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-preview-modal-title"
    >
      <button
        type="button"
        aria-label="Close video preview backdrop"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <section className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-brand-dark-card">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-3.5 dark:border-white/10 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="demo-preview-modal-title"
                className="truncate text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg"
              >
                {video.title}
              </h2>
              <span className="rounded-md bg-brand-blue/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-brand-blue dark:bg-blue-400/15 dark:text-blue-300">
                {video.label}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                {formatCategoryLabel(video.category)}
              </span>
            </div>
            {video.description && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                {video.description}
              </p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-1 items-center justify-center bg-slate-950">
          {video.status === 'processing' ? (
            <div className="flex aspect-video max-h-[65vh] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
              <Loader2
                className="size-10 animate-spin text-amber-400"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-white">
                Video is still compressing
              </p>
              <p className="max-w-md text-xs text-slate-400">
                The page updates automatically every few seconds and will enable
                playback once compression completes.
              </p>
            </div>
          ) : video.status === 'failed' ? (
            <div className="flex aspect-video max-h-[65vh] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
              <AlertCircle
                className="size-10 text-red-400"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-white">
                Compression failed
              </p>
              <p className="max-w-md text-xs text-slate-400">
                {video.errorMessage ||
                  'Unable to process this video file. Please delete it and try uploading another clip.'}
              </p>
            </div>
          ) : activeSrc ? (
            <video
              key={`${video.id}-${sourceStage}`}
              ref={videoRef}
              src={activeSrc}
              poster={video.posterUrl ?? undefined}
              controls
              autoPlay
              muted
              playsInline
              preload="metadata"
              onError={handleVideoError}
              className="aspect-video max-h-[65vh] w-full bg-black object-contain"
            >
              <track
                kind="captions"
                src={EMPTY_CAPTIONS_URL}
                srcLang="en"
                label="Captions"
              />
            </video>
          ) : (
            <div className="flex aspect-video max-h-[65vh] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
              <div className="flex size-14 items-center justify-center rounded-full border border-white/10 bg-white/5">
                <Film className="size-7 text-slate-400" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-white">
                Unable to load video preview
              </p>
              <p className="max-w-md text-xs text-slate-400">
                The signed media link may have expired or the file is
                unavailable. Refresh the page and try again.
              </p>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-white/10 sm:px-5">
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Demo {currentIndex + 1} of {totalCount}
            {formattedDuration ? ` • ${formattedDuration}` : ''}
            {video.compressedSizeBytes
              ? ` • ${formatFileSize(video.compressedSizeBytes)}`
              : ''}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={totalCount <= 1}
              onClick={onPrevious}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={totalCount <= 1}
              onClick={onNext}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              Next
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
};
