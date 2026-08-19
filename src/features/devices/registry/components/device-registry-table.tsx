import { Spinner } from '@/components/ui/spinner';
import { useDeviceRegistry } from '../api/get-devices';

export const DeviceRegistryTable = () => {
  const { data: devices, isLoading, isError } = useDeviceRegistry();

  if (isLoading) {
    return <div className="p-8 flex justify-center"><Spinner /></div>;
  }

  if (isError) {
    return <div className="p-4 text-red-500">Failed to load device registry.</div>;
  }

  if (!devices || devices.length === 0) {
    return <div className="p-4 text-slate-500">No devices found in the registry.</div>;
  }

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
            {device.role && (
              <div className="bg-[#6b9ae0] text-white text-xs px-3 py-1 rounded-md font-medium capitalize shrink-0">
                {device.role}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
