import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { useDeviceRegistry } from '../api/get-devices';
import { useRemoveDevice } from '../api/remove-device';

export const DeviceRegistryTable = () => {
  const { data: devices, isLoading, isError } = useDeviceRegistry();
  const removeDeviceMutation = useRemoveDevice();

  if (isLoading) {
    return <div className="p-8 flex justify-center"><Spinner /></div>;
  }

  if (isError) {
    return <div className="p-4 text-red-500">Failed to load device registry.</div>;
  }

  if (!devices || devices.length === 0) {
    return <div className="p-4 text-slate-500">No devices found in the registry.</div>;
  }

  const handleRemove = (dns: string) => {
    if (window.confirm('Are you sure you want to remove this device?')) {
      removeDeviceMutation.mutate(`"${dns}"`); // Sending as a JSON string
    }
  };

  return (
    <div className="mt-2">
      <h3 className="font-bold text-lg mb-4 text-slate-900">Devices</h3>
      <div className="flex flex-col">
        {devices.map((device) => (
          <div key={device.dns || device.ip} className="py-4 border-b border-black flex justify-between items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="font-bold text-slate-900 break-words mb-1">
                {device.device_name}
              </div>
              <div className="text-slate-500 text-sm">
                {device.dns} - {device.ip}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {device.role && (
                <div className="bg-[#6b9ae0] text-white text-xs px-3 py-1 rounded-md font-medium capitalize shrink-0">
                  {device.role}
                </div>
              )}
              {device.role !== 'master' && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="text-red-600 border-red-200 hover:bg-red-50"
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
