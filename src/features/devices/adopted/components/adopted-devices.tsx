import { Eye, MoreHorizontal, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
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

export const isMasterDevice = (device?: AdoptedDevice | null): boolean => {
  if (!device) return false;
  return (device.deviceRole || '').toLowerCase().trim() === 'master';
};

export const AdoptedDevices = ({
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

  const { data: currentDevice } = useCurrentDevice({});
  const isCurrentNodeMaster =
    (currentDevice?.deviceRole || '').toLowerCase().trim() === 'master';

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Adopted Devices
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            List of added devices.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (selectedDevice) onOpenDevice(selectedDevice);
            }}
            disabled={!selectedDevice}
          >
            Open Device
          </Button>
          <Button type="button" onClick={onAdd}>
            + Add Device
          </Button>
          {isCurrentNodeMaster && (
            <Button
              type="button"
              variant="destructive"
              disabled={!selectedDevice || isMasterDevice(selectedDevice)}
              title={
                isMasterDevice(selectedDevice)
                  ? 'Master device cannot be deleted'
                  : undefined
              }
              onClick={() => {
                if (selectedDevice && !isMasterDevice(selectedDevice))
                  onDelete(selectedDevice);
              }}
            >
              Delete
            </Button>
          )}
        </div>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Device Name</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">IP</th>
              <th className="px-5 py-3">Serial No.</th>
              <th className="px-5 py-3">MAC ID</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {devices.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-5 py-10 text-center text-sm text-slate-500"
                >
                  No devices yet. Add a device before adding cameras.
                </td>
              </tr>
            ) : (
              devices.map((device) => (
                <tr
                  key={device.id}
                  className={cn(
                    'cursor-pointer transition-colors hover:bg-slate-50',
                    selectedId === device.id && 'bg-slate-50',
                  )}
                  onClick={() => {
                    onSelect(device.id);
                    onOpenDetails(device);
                  }}
                >
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {device.name}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={cn(
                        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
                        statusClass[device.status],
                      )}
                    >
                      {device.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 capitalize text-slate-700">
                    {device.deviceRole}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-700">
                    {device.ip}
                  </td>
                  <td className="px-5 py-3 text-slate-700">
                    {device.serialNo}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-700">
                    {device.macId}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="View"
                        aria-label={`View ${device.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDevice(device);
                        }}
                      >
                        <Eye className="size-4" aria-hidden="true" />
                      </Button>
                      {isCurrentNodeMaster && !isMasterDevice(device) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Delete"
                          aria-label={`Delete ${device.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(device);
                          }}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="More"
                        aria-label={`More details for ${device.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(device.id);
                          onOpenDetails(device);
                        }}
                      >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <footer className="border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-500 dark:border-white/10 dark:bg-[#182030]/60 dark:text-slate-400">
        Showing 1 to {devices.length} of {devices.length} devices
      </footer>
    </section>
  );
};

AdoptedDevices.displayName = 'AdoptedDevices';
