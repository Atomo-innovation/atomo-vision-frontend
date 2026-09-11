import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { DeviceGridSkeleton } from '@/components/ui/skeleton';
import { useAddDevice } from '@/features/devices/add/api/add-device';
import { AddDeviceDialog } from '@/features/devices/add/components/add-device-dialog';
import type { AddDeviceInput } from '@/features/devices/add/components/add-device-form';
import { useDeleteDevice } from '@/features/devices/adopted/api/delete-device';
import {
  useApproveDevice,
  useRejectDevice,
} from '@/features/devices/adopted/api/device-actions';
import { useAdoptedDevices } from '@/features/devices/adopted/api/get-adopted-devices';
import { usePendingDevices } from '@/features/devices/adopted/api/get-pending-devices';
import {
  AdoptedDevices,
  type AdoptedDevice,
  type DeviceRole,
} from '@/features/devices/adopted/components/adopted-devices';
import { DeviceDetailsDrawer } from '@/features/devices/adopted/components/device-details-drawer';
import { DeviceDetailDialog } from '@/features/devices/detail/components/device-detail-dialog';
import { useScanDevices } from '@/features/devices/discover/api/scan-devices';
import {
  DiscoverDevices,
  type DiscoveredDevice,
} from '@/features/devices/discover/components/discover-devices';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { readSetupState } from '@/features/setup/config';

const formatElapsed = (seconds: number) => {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
};

type AddDefaults = {
  name: string;
  ip: string;
  deviceRole: DeviceRole;
  serialNo: string;
  macId: string;
};

const emptyAddDefaults: AddDefaults = {
  name: '',
  ip: '',
  deviceRole: 'standalone',
  serialNo: '',
  macId: '',
};

export const DevicesPage = () => {
  const { addNotification } = useNotifications();
  const adoptedQuery = useAdoptedDevices();
  const scanDevices = useScanDevices();
  const addDevice = useAddDevice();
  const deleteDevice = useDeleteDevice();
  const approveDevice = useApproveDevice();
  const rejectDevice = useRejectDevice();
  const branchId = adoptedQuery.data?.[0]?.branchId ?? '';
  const pendingQuery = usePendingDevices({ branchId });

  const devices = (adoptedQuery.data ?? []).filter(
    (d) => d.approvalStatus !== 'pending_approval',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsDevice, setDetailsDevice] = useState<AdoptedDevice | null>(
    null,
  );
  const [openDevice, setOpenDevice] = useState<AdoptedDevice | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredDevice[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [scanLabel, setScanLabel] = useState('Idle');
  const [scanPercent, setScanPercent] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ipRange, setIpRange] = useState('192.168.1.1 – 255');
  const [isScanning, setIsScanning] = useState(false);
  const [addDefaults, setAddDefaults] = useState<AddDefaults>(emptyAddDefaults);

  const scanTimer = useRef<number | null>(null);
  const elapsedTimer = useRef<number | null>(null);

  useEffect(() => {
    const firstDeviceId = devices[0]?.id;
    if (!selectedId && firstDeviceId) {
      setSelectedId(firstDeviceId);
    }
  }, [devices, selectedId]);

  const clearScanTimers = () => {
    if (scanTimer.current) window.clearInterval(scanTimer.current);
    if (elapsedTimer.current) window.clearInterval(elapsedTimer.current);
    scanTimer.current = null;
    elapsedTimer.current = null;
  };

  useEffect(() => () => clearScanTimers(), []);

  const openAdd = (defaults?: Partial<AddDefaults>) => {
    setAddDefaults({ ...emptyAddDefaults, ...defaults });
    setAddOpen(true);
  };

  const startScan = () => {
    clearScanTimers();
    setIsScanning(true);
    setScanLabel('Scanning');
    setScanPercent(0);
    setFoundCount(0);
    setElapsedSec(0);
    setDiscovered([]);

    elapsedTimer.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    let pct = 0;
    scanTimer.current = window.setInterval(() => {
      pct = Math.min(pct + 10, 90);
      setScanPercent(pct);
    }, 200);

    scanDevices.mutate(
      {},
      {
        onSuccess: (result) => {
          clearScanTimers();
          setDiscovered(result.devices);
          setFoundCount(result.devices.length);
          setIpRange(result.ipRange);
          setScanPercent(100);
          setScanLabel('Complete');
          setIsScanning(false);
        },
        onError: () => {
          clearScanTimers();
          setScanPercent(0);
          setScanLabel('Failed');
          setIsScanning(false);
        },
      },
    );
  };

  const handleSave = (values: AddDeviceInput) => {
    addDevice.mutate(values, {
      onSuccess: (device) => {
        setSelectedId(device.id);
        addNotification({
          type: 'success',
          title:
            device.approvalStatus === 'pending_approval'
              ? 'Device pending approval'
              : 'Device saved',
          message:
            device.approvalStatus === 'pending_approval'
              ? `${device.name} was registered and is waiting for approval.`
              : `${device.name} was added.`,
        });
        setAddOpen(false);
      },
    });
  };

  const { data: roleStatus } = useDeviceRoleStatus();
  const setupState = readSetupState();
  const currentRole = (roleStatus?.role || setupState.device?.deviceRole || '').toLowerCase().trim();
  const isCurrentNodeMaster = currentRole === 'master';

  const handleDelete = (device: AdoptedDevice) => {
    if (!isCurrentNodeMaster) {
      addNotification({
        type: 'error',
        title: 'Action Prohibited',
        message: 'Slave devices cannot delete devices. Deletions must be performed from the Master node.',
      });
      return;
    }
    if ((device.deviceRole || '').toLowerCase().trim() === 'master') {
      addNotification({
        type: 'error',
        title: 'Action Prohibited',
        message: 'Master device cannot be deleted.',
      });
      return;
    }
    if (!window.confirm(`Delete ${device.name}?`)) return;
    deleteDevice.mutate(device.id, {
      onSuccess: () => {
        if (selectedId === device.id) setSelectedId(null);
        if (detailsDevice?.id === device.id) setDetailsDevice(null);
        addNotification({
          type: 'success',
          title: 'Device deleted',
          message: `${device.name} was removed.`,
        });
      },
    });
  };

  const pendingSlaves = (pendingQuery.data ?? [])
    .filter((d) => d.deviceRole === 'slave')
    .map((d) => ({
      id: d.id,
      name: d.name,
      ip: d.ip,
      deviceRole: d.deviceRole,
      serialNo: d.serialNo,
      macId: d.macId,
      hidden: false,
      isPending: true,
    }));
  const allDiscovered = [...discovered, ...pendingSlaves];

  if (adoptedQuery.isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-white dark:bg-[#111724] p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] sm:p-5 transition-colors duration-150">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg font-heading">
                  Connected Devices & Edge Nodes
                </h1>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Manage NVR clusters, IP gateways, and hardware cameras
              </p>
            </div>
          </div>
        </div>
        <DeviceGridSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-white dark:bg-[#111724] p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] sm:p-5 transition-colors duration-150">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg font-heading">
                Connected Devices & Edge Nodes
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#182030] px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300 shadow-sm">
                {devices.length} Nodes
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Manage NVR clusters, IP gateways, and hardware cameras
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <AdoptedDevices
          devices={devices}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpenDetails={setDetailsDevice}
          onOpenDevice={setOpenDevice}
          onAdd={() => openAdd()}
          onDelete={handleDelete}
        />
        <DiscoverDevices
          devices={allDiscovered}
          showHidden={showHidden}
          onShowHiddenChange={setShowHidden}
          scanLabel={scanLabel}
          scanPercent={scanPercent}
          foundCount={foundCount}
          elapsed={formatElapsed(elapsedSec)}
          ipRange={ipRange}
          isScanning={isScanning || scanDevices.isPending}
          onScan={startScan}
          onApproveDevice={(id) => approveDevice.mutate(id)}
          onRejectDevice={(id) => rejectDevice.mutate(id)}
          onAddDevice={(device) =>
            openAdd({
              name: device.name,
              ip: device.ip,
              deviceRole: device.deviceRole,
              serialNo: device.serialNo,
              macId: device.macId,
            })
          }
          onToggleHidden={(id) =>
            setDiscovered((prev) =>
              prev.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d)),
            )
          }
        />
      </div>

      <DeviceDetailsDrawer
        device={detailsDevice}
        open={Boolean(detailsDevice)}
        onClose={() => setDetailsDevice(null)}
        onDeleted={() => setDetailsDevice(null)}
      />

      <AddDeviceDialog
        open={addOpen}
        initialName={addDefaults.name}
        initialIp={addDefaults.ip}
        initialDeviceRole={addDefaults.deviceRole}
        initialSerialNo={addDefaults.serialNo}
        initialMacId={addDefaults.macId}
        onClose={() => setAddOpen(false)}
        onSave={handleSave}
      />

      <DeviceDetailDialog
        open={Boolean(openDevice)}
        device={openDevice}
        onClose={() => setOpenDevice(null)}
        onSwitchDevice={setOpenDevice}
      />
    </div>
  );
};
