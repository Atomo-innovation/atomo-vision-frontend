import React, { memo, useCallback } from 'react';
import { Eye, MoreHorizontal, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

export type DeviceRole = 'standalone' | 'master' | 'slave';
export type DeviceStatus = 'Active' | 'Inactive' | 'Maintenance' | 'offline';

export type AdoptedDevice = {
  id: string;
  companyId: string;
  branchId: string;
  companyDeviceId: string;
  name: string;
  ip: string;
  dnsName: string;
  deviceRole: DeviceRole;
  status: DeviceStatus;
  approvalStatus: string;
  serialNo: string;
  macId: string;
  manufacturingDate: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  isSystemRecord: boolean;
  isDeleted: boolean;
};

type AdoptedDevicesProps = {
  devices: AdoptedDevice[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpenDetails: (device: AdoptedDevice) => void;
  onOpenDevice: (device: AdoptedDevice) => void;
  onAdd: () => void;
  onDelete: (device: AdoptedDevice) => void;
};

const statusClass: Record<DeviceStatus, string> = {
  Active:
    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-emerald-600/20 dark:ring-emerald-500/30',
  Inactive:
    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 ring-slate-500/20',
  Maintenance:
    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 ring-amber-600/20 dark:ring-amber-500/30',
  offline:
    'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 ring-red-600/20 dark:ring-red-500/30',
};

type DeviceRowProps = {
  device: AdoptedDevice;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onOpenDetails: (device: AdoptedDevice) => void;
  onOpenDevice: (device: AdoptedDevice) => void;
  onDelete: (device: AdoptedDevice) => void;
};

const DeviceRow = memo(
  ({
    device,
    isSelected,
    onSelect,
    onOpenDetails,
    onOpenDevice,
    onDelete,
  }: DeviceRowProps) => {
    const handleClick = useCallback(() => {
      onSelect(device.id);
      onOpenDetails(device);
    }, [device, onSelect, onOpenDetails]);

    const handleOpenDevice = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        onOpenDevice(device);
      },
      [device, onOpenDevice],
    );

    const handleDelete = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        onDelete(device);
      },
      [device, onDelete],
    );

    const handleMore = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        onSelect(device.id);
        onOpenDetails(device);
      },
      [device, onSelect, onOpenDetails],
    );

    return (
      <tr
        className={cn(
          'cursor-pointer transition-colors duration-150 hover:bg-slate-50 dark:hover:bg-[#182030]/60',
          isSelected && 'bg-slate-50 dark:bg-[#182030]/90 font-medium',
        )}
        onClick={handleClick}
      >
        <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-slate-100">
          {device.name}
        </td>
        <td className="px-5 py-3.5">
          <span
            className={cn(
              'inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ring-1 ring-inset',
              statusClass[device.status],
            )}
          >
            {device.status}
          </span>
        </td>
        <td className="px-5 py-3.5 capitalize text-slate-700 dark:text-slate-300">
          {device.deviceRole}
        </td>
        <td className="px-5 py-3.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
          {device.ip}
        </td>
        <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
          {device.serialNo}
        </td>
        <td className="px-5 py-3.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
          {device.macId}
        </td>
        <td className="px-5 py-3.5">
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="View"
              aria-label={`View ${device.name}`}
              onClick={handleOpenDevice}
              className="size-8 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <Eye className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Delete"
              aria-label={`Delete ${device.name}`}
              onClick={handleDelete}
              className="size-8 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="More"
              aria-label={`More details for ${device.name}`}
              onClick={handleMore}
              className="size-8 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </td>
      </tr>
    );
  },
);
DeviceRow.displayName = 'DeviceRow';

export const AdoptedDevices = memo(
  ({
    devices,
    selectedId,
    onSelect,
    onOpenDetails,
    onOpenDevice,
    onAdd,
    onDelete,
  }: AdoptedDevicesProps) => {
    const selectedDevice =
      devices.find((device) => device.id === selectedId) ?? null;

    return (
      <section className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#111724] shadow-sm transition-colors duration-150">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-[#182030]/60 px-5 py-4">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 font-heading">
              Adopted Devices
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              List of registered nodes and cameras.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (selectedDevice) onOpenDevice(selectedDevice);
              }}
              disabled={!selectedDevice}
              className="text-xs"
            >
              Open Device
            </Button>
            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={onAdd}
              className="text-xs"
            >
              + Add Device
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!selectedDevice}
              onClick={() => {
                if (selectedDevice) onDelete(selectedDevice);
              }}
              className="text-xs"
            >
              Delete
            </Button>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-[#182030]/80 border-b border-slate-200 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Device Name</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">IP</th>
                <th className="px-5 py-3.5">Serial No.</th>
                <th className="px-5 py-3.5">MAC ID</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {devices.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No devices yet. Add a device before adding cameras.
                  </td>
                </tr>
              ) : (
                devices.map((device) => (
                  <DeviceRow
                    key={device.id}
                    device={device}
                    isSelected={selectedId === device.id}
                    onSelect={onSelect}
                    onOpenDetails={onOpenDetails}
                    onOpenDevice={onOpenDevice}
                    onDelete={onDelete}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="border-t border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#182030]/60 px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
          Showing 1 to {devices.length} of {devices.length} devices
        </footer>
      </section>
    );
  },
);
AdoptedDevices.displayName = 'AdoptedDevices';
