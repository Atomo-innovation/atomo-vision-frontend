import { Radio } from 'lucide-react';
import React from 'react';

export const StreamTelemetryHUD = React.memo(
  ({
    isVisible,
    protocolLabel,
  }: {
    isVisible: boolean;
    protocolLabel?: string;
  }) => {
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

      return () => {
        window.clearInterval(clockTimer);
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
        {protocolLabel ? (
          <div className="font-mono text-[11px] text-emerald-300 drop-shadow-sm">
            {protocolLabel}
          </div>
        ) : null}
      </div>
    );
  },
);
StreamTelemetryHUD.displayName = 'StreamTelemetryHUD';
