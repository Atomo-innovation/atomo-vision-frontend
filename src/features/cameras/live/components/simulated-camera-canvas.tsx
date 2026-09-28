import React from 'react';

export const SimulatedCameraCanvas = React.memo(
  ({ cameraName, roomName }: { cameraName: string; roomName?: string }) => {
    return (
      <div className="relative flex size-full select-none items-center justify-center overflow-hidden bg-slate-950">
        {/* CCTV Grid pattern */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #38bdf8 1px, transparent 0), linear-gradient(to right, #0f172a 1px, transparent 1px), linear-gradient(to bottom, #0f172a 1px, transparent 1px)',
            backgroundSize: '32px 32px, 64px 64px, 64px 64px',
          }}
        />

        {/* Perspective Grid Wireframe */}
        <div className="pointer-events-none absolute inset-x-8 bottom-0 h-48 border-t border-cyan-500/20 opacity-40 [transform:perspective(500px)_rotateX(60deg)]">
          <div
            className="size-full"
            style={{
              backgroundImage:
                'linear-gradient(to right, #0284c715 1px, transparent 1px), linear-gradient(to bottom, #0284c715 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        {/* Animated Scanline */}
        <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-b from-transparent via-cyan-500/5 to-transparent" />

        {/* CCTV Reticle Center */}
        <div className="pointer-events-none relative flex size-36 items-center justify-center opacity-70">
          <div className="absolute size-28 rounded-full border border-dashed border-cyan-500/30" />
          <div className="absolute size-14 rounded-full border border-emerald-500/40" />
          <div className="absolute size-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
          <div className="absolute h-full w-px bg-cyan-500/20" />
          <div className="absolute h-px w-full bg-cyan-500/20" />
        </div>

        {/* Camera Room & Channel Info */}
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-0.5 text-left drop-shadow">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
            {cameraName}
          </span>
          <span className="font-mono text-xs uppercase tracking-widest text-slate-400">
            {roomName || 'CHANNEL 01'} · LIVE STREAM
          </span>
        </div>
      </div>
    );
  },
);
SimulatedCameraCanvas.displayName = 'SimulatedCameraCanvas';
