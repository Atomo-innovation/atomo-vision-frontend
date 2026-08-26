import { CheckCircle2, Pause, Play, RotateCcw, X, Zap } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import type { CameraLiveEvent } from '@/features/cameras/live/api/get-camera-events';

type IncidentReplayModalProps = {
  event: CameraLiveEvent | null;
  cameraName: string;
  onClose: () => void;
};

export const IncidentReplayModal: React.FC<IncidentReplayModalProps> = ({
  event,
  cameraName,
  onClose,
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [progressSec, setProgressSec] = useState(0);

  const duration = event?.durationSec || 15;

  useEffect(() => {
    if (!event) return;
    setProgressSec(0);
    setIsPlaying(true);
  }, [event]);

  useEffect(() => {
    if (!isPlaying || !event) return;
    const interval = setInterval(() => {
      setProgressSec((prev) => {
        if (prev >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, event, duration]);

  useEffect(() => {
    if (!event) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [event, onClose]);

  if (!event) return null;

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label="Close replay"
        className="absolute inset-0 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Incident Replay: ${event.label}`}
        className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.7)] duration-150 animate-in zoom-in-95"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ring-1 ring-amber-500/30">
              <Zap className="size-[18px]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold tracking-tight text-white">
                  {event.label}
                </h3>
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300 shadow-sm ring-1 ring-cyan-500/40">
                  {event.confidence}% AI Confidence
                </span>
              </div>
              <p className="text-xs font-medium text-slate-400">
                {cameraName} · {event.zone} ·{' '}
                <span className="font-mono tabular-nums">{event.time}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Close replay dialog"
            aria-label="Close replay dialog"
            className="flex size-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-400 transition-[background-color,color,transform] duration-150 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.96]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Video Canvas Area */}
        <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
          {/* Simulated Surveillance Pattern */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, #38bdf8 1px, transparent 0), linear-gradient(to right, #0f172a 1px, transparent 1px), linear-gradient(to bottom, #0f172a 1px, transparent 1px)',
              backgroundSize: '32px 32px, 64px 64px, 64px 64px',
            }}
          />

          {/* Optical Lens Corner Reticles */}
          <div className="pointer-events-none absolute inset-3 z-10 opacity-50">
            <svg
              className="absolute left-0 top-0 size-3.5 text-white/60"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 13V1H13" />
            </svg>
            <svg
              className="absolute right-0 top-0 size-3.5 text-white/60"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M13 13V1H1" />
            </svg>
            <svg
              className="absolute bottom-0 left-0 size-3.5 text-white/60"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 1V13H13" />
            </svg>
            <svg
              className="absolute bottom-0 right-0 size-3.5 text-white/60"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M13 1V13H1" />
            </svg>
          </div>

          {/* AI Bounding Box Overlay */}
          <div
            style={{
              top: '25%',
              left: `${20 + progressSec * 2}%`,
              width: '22%',
              height: '52%',
            }}
            className="absolute rounded-xl border-2 border-amber-400 bg-amber-400/10 shadow-[0_0_15px_rgba(245,158,11,0.3)] transition-all duration-1000"
          >
            <div className="absolute -top-5 left-0 flex items-center gap-1 rounded-md bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 shadow-md ring-1 ring-amber-400/40">
              <Zap className="size-2.5 fill-amber-400" aria-hidden="true" />
              <span>{event.kind}</span>
              <span>{event.confidence}%</span>
            </div>
          </div>

          {/* Top HUD */}
          <div className="absolute left-3 top-3 flex items-center gap-2">
            <span className="rounded-md bg-red-600/85 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
              REC EVENT
            </span>
            <span className="font-mono text-xs text-white/90 drop-shadow">
              {event.zone}
            </span>
          </div>

          <div className="absolute right-3 top-3 font-mono text-xs font-bold text-emerald-400 drop-shadow">
            TRACKING NPU #4
          </div>
        </div>

        {/* Playback Controls & Scrubber */}
        <div className="flex flex-col gap-3 border-t border-slate-800 bg-[#111827] p-4">
          {/* Progress bar */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-400">
              00:{String(progressSec).padStart(2, '0')}
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Replay progress scrubber"
              aria-valuemin={0}
              aria-valuemax={duration}
              aria-valuenow={progressSec}
              aria-valuetext={`${progressSec} of ${duration} seconds`}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setProgressSec((p) => Math.min(duration, p + 1));
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setProgressSec((p) => Math.max(0, p - 1));
                }
              }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pos = Math.max(
                  0,
                  Math.min(1, (e.clientX - rect.left) / rect.width),
                );
                setProgressSec(Math.floor(pos * duration));
              }}
              className="relative h-2 flex-1 cursor-pointer rounded-full bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <div
                style={{ width: `${(progressSec / duration) * 100}%` }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
              />
              <div
                style={{ left: `${(progressSec / duration) * 100}%` }}
                className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-cyan-400 shadow"
              />
            </div>
            <span className="font-mono text-xs text-slate-400">
              00:{String(duration).padStart(2, '0')}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={
                  isPlaying ? 'Pause video replay' : 'Play video replay'
                }
                className="border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
              >
                {isPlaying ? (
                  <Pause className="mr-1.5 size-4" aria-hidden="true" />
                ) : (
                  <Play className="mr-1.5 size-4" aria-hidden="true" />
                )}
                {isPlaying ? 'Pause' : 'Play'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setProgressSec(0);
                  setIsPlaying(true);
                }}
                aria-label="Replay clip from beginning"
                className="border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                <RotateCcw className="mr-1 size-3.5" aria-hidden="true" />
                Replay
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Evidence Logged
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
