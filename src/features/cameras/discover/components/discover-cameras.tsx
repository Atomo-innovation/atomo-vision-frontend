import React from 'react';

import { Button } from '@/components/ui/button';

export type DiscoveredCamera = {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  ip: string;
  provider: string;
  hidden: boolean;
};

type DiscoverCamerasProps = {
  devices: DiscoveredCamera[];
  showHidden: boolean;
  onShowHiddenChange: (show: boolean) => void;
  scanLabel: string;
  scanPercent: number;
  foundCount: number;
  elapsed: string;
  ipRange: string;
  isScanning: boolean;
  onScan: () => void;
  onConnect: (device: DiscoveredCamera) => void;
  onToggleHidden: (id: string) => void;
};

export const DiscoverCameras: React.FC<DiscoverCamerasProps> = ({
  devices,
  showHidden,
  onShowHiddenChange,
  scanLabel,
  scanPercent,
  foundCount,
  elapsed,
  ipRange,
  isScanning,
  onScan,
  onConnect,
  onToggleHidden,
}) => {
  const visible = devices.filter((d) => showHidden || !d.hidden);
  const hiddenCount = devices.filter((d) => d.hidden).length;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
        <div>
          <h2 className="text-base font-bold tracking-wide text-slate-900">
            Discover Network Cameras
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Scan your local subnet to discover ONVIF and RTSP video feeds.
          </p>
        </div>
        <Button
          type="button"
          onClick={onScan}
          disabled={isScanning}
          className="bg-slate-900 text-xs font-semibold text-white shadow-sm transition-all hover:bg-slate-800 active:scale-95"
        >
          {isScanning ? 'Scanning Network...' : 'Scan Network'}
        </Button>
      </header>

      {/* Progress & Stat Cards */}
      <div className="space-y-4 border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">{scanLabel}</span>
            <span className="font-mono font-bold text-slate-900">
              {scanPercent}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-300"
              style={{ width: `${scanPercent}%` }}
            />
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-[11px] font-semibold text-slate-500">
              IP Subnet
            </span>
            <strong className="font-mono text-sm text-slate-900">
              {ipRange}
            </strong>
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-[11px] font-semibold text-slate-500">
              Cameras Found
            </span>
            <strong className="font-mono text-sm text-emerald-600">
              {foundCount}
            </strong>
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-[11px] font-semibold text-slate-500">
              Scan Duration
            </span>
            <strong className="font-mono text-sm text-slate-700">
              {elapsed}
            </strong>
          </li>
        </ul>
      </div>

      {/* Discovered Cameras Table */}
      <div className="px-6 py-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold tracking-wide text-slate-900">
            Discovered Feed Results
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(e) => onShowHiddenChange(e.target.checked)}
              className="size-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            Show Hidden Devices
          </label>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">
                  Manufacturer / Model
                </th>
                <th className="px-4 py-3 font-semibold">IP Address</th>
                <th className="px-4 py-3 font-semibold">Protocol</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-xs font-medium text-slate-500"
                  >
                    No cameras discovered on this subnet. Click &ldquo;Scan
                    Network&rdquo; to probe network feeds.
                  </td>
                </tr>
              ) : (
                visible.map((device) => (
                  <tr
                    key={device.id}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-3.5 font-bold text-slate-900">
                      {device.name}
                      {device.hidden ? (
                        <span className="ml-2 font-mono text-[10px] font-normal text-slate-400">
                          (hidden)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <div className="font-semibold text-slate-800">
                        {device.manufacturer}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {device.model}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-medium text-slate-900">
                      {device.ip}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-emerald-700">
                      {device.provider}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onConnect(device)}
                          className="h-8 bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Connect
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onToggleHidden(device.id)}
                          className="h-8 border-slate-200 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          {device.hidden ? 'Unhide' : 'Hide'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="mt-3.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-slate-500">
          <span>Showing {visible.length} discovered devices</span>
          <span>{hiddenCount} devices hidden</span>
        </footer>
      </div>
    </section>
  );
};
