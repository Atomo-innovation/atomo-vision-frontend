import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

import { useDeviceRegistry } from '../api/get-devices';
import { useRemoveDevice } from '../api/remove-device';

export const DeviceRegistryTable = () => {
  const { data: devices, isLoading, isError } = useDeviceRegistry();
  const removeDeviceMutation = useRemoveDevice();

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4 text-red-500">Failed to load device registry.</div>
    );
  }

  if (!devices || devices.length === 0) {
    return (
      <div className="p-4 text-slate-500">
        No devices found in the registry.
      </div>
    );
  }

  const handleRemove = (dns: string) => {
    if (window.confirm('Are you sure you want to remove this device?')) {
      removeDeviceMutation.mutate(`"${dns}"`); // Sending as a JSON string
    }
  };

  return (
    <div className="mt-2">
      <h3 className="mb-4 text-lg font-bold text-slate-900">Devices</h3>
      <div className="flex flex-col">
        {devices.map((device) => (
          <div
            key={device.dns || device.ip}
            className="flex items-center justify-between gap-4 border-b border-black py-4"
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1 break-words font-bold text-slate-900">
                {device.device_name}
              </div>
              <div className="text-sm text-slate-500">
                {device.dns} - {device.ip}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {device.role && (
                <div className="shrink-0 rounded-md bg-[#6b9ae0] px-3 py-1 text-xs font-medium capitalize text-white">
                  {device.role}
                </div>
              )}
              {device.role !== 'master' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-200 text-red-600 hover:bg-red-50"
                  onClick={() => handleRemove(device.dns)}
                  disabled={removeDeviceMutation.isPending}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
