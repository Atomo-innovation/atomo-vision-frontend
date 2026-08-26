import {
  Camera,
  Download,
  Eye,
  Image as ImageIcon,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import {
  clearAllStoredSnapshots,
  deleteStoredSnapshot,
  downloadSnapshotFile,
  getStoredSnapshots,
  type CameraSnapshot,
} from '@/features/cameras/live/api/snapshot-service';

type SnapshotGalleryModalProps = {
  open: boolean;
  onClose: () => void;
};

export const SnapshotGalleryModal: React.FC<SnapshotGalleryModalProps> = ({
  open,
  onClose,
}) => {
  const [snapshots, setSnapshots] = useState<CameraSnapshot[]>([]);
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<CameraSnapshot | null>(null);

  const loadSnapshots = () => {
    setSnapshots(getStoredSnapshots());
  };

  useEffect(() => {
    if (open) {
      loadSnapshots();
    }
  }, [open]);

  useEffect(() => {
    const handleUpdate = () => {
      loadSnapshots();
    };
    window.addEventListener('atomo-snapshot-updated', handleUpdate);
    return () => {
      window.removeEventListener('atomo-snapshot-updated', handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedSnapshot) {
          setSelectedSnapshot(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, selectedSnapshot]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 duration-150 animate-in fade-in-0 sm:p-6">
      <button
        type="button"
        aria-label="Close snapshot gallery"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Evidence Snapshot Gallery"
        className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.25)] duration-150 animate-in zoom-in-95"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-[0_1px_3px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.16)]">
              <Camera className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                Forensic Snapshot Gallery
              </h2>
              <p className="text-xs font-medium text-slate-500">
                {snapshots.length} captured frame
                {snapshots.length === 1 ? '' : 's'} stored in local evidence
                archive
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {snapshots.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (window.confirm('Clear all stored evidence snapshots?')) {
                    clearAllStoredSnapshots();
                    setSnapshots([]);
                    setSelectedSnapshot(null);
                  }
                }}
                className="h-8 border-red-200 bg-red-50/70 text-xs font-bold text-red-700 hover:bg-red-100 hover:text-red-800 active:scale-[0.97]"
              >
                <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
                Clear All
              </Button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-500 shadow-sm transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 active:scale-[0.95]"
              title="Close gallery"
              aria-label="Close gallery"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/40 p-6">
          {snapshots.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                <ImageIcon className="size-8" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-800">
                No snapshots captured yet
              </h3>
              <p className="mt-1 max-w-sm text-xs font-medium text-slate-500">
                Click the camera icon on any live stream tile or inside the Live
                View dialog to capture instant evidence frames.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                    <img
                      src={snap.dataUrl}
                      alt={`Snapshot from ${snap.cameraName}`}
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 opacity-80" />

                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <span className="rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400 shadow-sm backdrop-blur-sm">
                        {snap.cameraName}
                      </span>
                    </div>

                    <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between text-[11px] text-slate-200">
                      <span className="font-semibold text-white">
                        {snap.room}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-300">
                        {snap.timestamp}
                      </span>
                    </div>

                    {/* Quick action buttons on hover */}
                    <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => setSelectedSnapshot(snap)}
                        title="Enlarge preview"
                        aria-label={`Enlarge snapshot from ${snap.cameraName}`}
                        className="flex size-8 items-center justify-center rounded-lg bg-slate-800/90 text-white shadow-lg transition-[transform,background-color] duration-150 hover:scale-110 hover:bg-slate-700 active:scale-[0.95]"
                      >
                        <Eye className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSnapshotFile(snap)}
                        title="Download image"
                        aria-label={`Download snapshot from ${snap.cameraName}`}
                        className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-lg transition-[transform,background-color] duration-150 hover:scale-110 hover:bg-emerald-500 active:scale-[0.95]"
                      >
                        <Download className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStoredSnapshot(snap.id)}
                        title="Delete snapshot"
                        aria-label={`Delete snapshot from ${snap.cameraName}`}
                        className="flex size-8 items-center justify-center rounded-lg bg-red-600/90 text-white shadow-lg transition-[transform,background-color] duration-150 hover:scale-110 hover:bg-red-600 active:scale-[0.95]"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Large Preview Overlay */}
        {selectedSnapshot ? (
          <div className="absolute inset-0 z-30 flex flex-col bg-slate-950/95 p-6 backdrop-blur-md duration-150 animate-in fade-in-0">
            <div className="flex items-center justify-between pb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  {selectedSnapshot.cameraName} — {selectedSnapshot.room}
                </h3>
                <p className="font-mono text-xs tabular-nums text-slate-400">
                  Captured at {selectedSnapshot.timestamp}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => downloadSnapshotFile(selectedSnapshot)}
                  aria-label="Download full frame image"
                  className="bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500 active:scale-[0.97]"
                >
                  <Download className="mr-1.5 size-3.5" aria-hidden="true" />
                  Download Frame
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedSnapshot(null)}
                  title="Close enlarged preview"
                  aria-label="Close enlarged preview"
                  className="flex size-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-black p-2 ring-1 ring-white/10">
              <img
                src={selectedSnapshot.dataUrl}
                alt={`Enlarged snapshot captured from ${selectedSnapshot.cameraName} at ${selectedSnapshot.timestamp}`}
                className="max-h-full max-w-full rounded object-contain shadow-2xl"
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
};
