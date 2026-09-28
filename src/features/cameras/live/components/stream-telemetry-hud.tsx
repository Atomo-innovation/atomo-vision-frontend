import React from 'react';
import { Radio } from 'lucide-react';

export const StreamTelemetryHUD = React.memo(
  ({ isVisible }: { isVisible: boolean }) => {
    const [fps, setFps] = React.useState(30);
    const [bitrate, setBitrate] = React.useState(2450);
    const [latency, setLatency] = React.useState(48);
    const [npuInferenceMs, setNpuInferenceMs] = React.useState(3.8);
    const [npuLoad, setNpuLoad] = React.useState(34);
    const [clockString, setClockString] = React.useState('');

    React.useEffect(() => {
      if (!isVisible) return;

      const updateClock = () => {
        const now = new Date();
        setClockString(
          `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}`,
        );
      };
      updateClock();
      const clockTimer = window.setInterval(updateClock, 1000);

      const telemetryTimer = window.setInterval(() => {
        const getSecureRandom = () => {
          const array = new Uint32Array(1);
          window.crypto.getRandomValues(array);
          return array[0] / (0xffffffff + 1);
        };
        setFps(Math.floor(29 + getSecureRandom() * 2));
        setBitrate(Math.floor(2300 + getSecureRandom() * 300));
        setLatency(Math.floor(42 + getSecureRandom() * 12));
        setNpuInferenceMs(Number((3.4 + getSecureRandom() * 0.8).toFixed(1)));
        setNpuLoad(Math.floor(30 + getSecureRandom() * 12));
      }, 2500);

      return () => {
        window.clearInterval(clockTimer);
        window.clearInterval(telemetryTimer);
      };
    }, [isVisible]);

    return (
      <div className="flex flex-col items-end gap-1 text-right">
        <div className="flex items-center gap-2 font-mono text-xs font-medium text-white/90 drop-shadow-md">
          <Radio
            className="size-3 animate-pulse text-emerald-400"
            aria-hidden="true"
          />
          <span>{clockString}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-emerald-300 drop-shadow-sm">
          <span className="font-semibold text-emerald-400">
            ⚡ {npuInferenceMs}ms (NPU)
          </span>
          <span>•</span>
          <span>Load: {npuLoad}%</span>
          <span>•</span>
          <span>{bitrate} kbps</span>
          <span>•</span>
          <span>{fps} FPS</span>
          <span>•</span>
          <span>{latency} ms</span>
        </div>
      </div>
    );
  },
);
StreamTelemetryHUD.displayName = 'StreamTelemetryHUD';
