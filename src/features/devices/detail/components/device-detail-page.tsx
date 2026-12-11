import { ArrowLeft, ChevronDown, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Skeleton } from '@/components/ui/skeleton';
import { paths } from '@/config/paths';
import { useAdoptedDevices } from '@/features/devices/adopted/api/get-adopted-devices';
import type { AdoptedDevice } from '@/features/devices/adopted/components/adopted-devices';
import {
  useCameraAssignments,
  useCamerasActiveModelsCount,
  useCamerasForAssignment,
  useCreateCameraAssignment,
  useDeleteCameraAssignment,
  useDeviceDesiredJobs,
  useUpdateCameraAssignment,
} from '@/features/devices/detail/api/camera-assignments';
import {
  useDeviceHealth,
  useIngestDeviceHealth,
} from '@/features/devices/detail/api/get-device-health';
import {
  useCreateModelSubscription,
  useModelSubscriptions,
  useUpdateModelSubscription,
} from '@/features/devices/detail/api/model-subscriptions';
import { cn } from '@/utils/cn';

type DeviceDetailPageProps = {
  device: AdoptedDevice;
  onClose?: () => void;
  onSwitchDevice?: (device: AdoptedDevice) => void;
};

const stubActions = ['Refresh', 'Restart', 'Diagnose'] as const;

const formatDate = (value: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
};

const formatDateTime = (value: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

const UsageBar = ({
  label,
  value,
  unit = '%',
}: {
  label: string;
  value: number;
  unit?: string;
}) => (
  <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5">
    <div className="flex items-baseline justify-between gap-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="text-lg font-semibold tracking-tight text-slate-900">
        {value.toFixed(1)}
        <span className="ml-0.5 text-xs font-medium text-slate-500">
          {unit}
        </span>
      </p>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
      <div
        className="h-full rounded-full bg-slate-800"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  </div>
);

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <li className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
    <span className="shrink-0 text-slate-500">{label}</span>
    <strong className="break-all text-right font-medium capitalize text-slate-900">
      {value}
    </strong>
  </li>
);

export const DeviceDetailPage = ({
  device,
  onClose,
  onSwitchDevice,
}: DeviceDetailPageProps) => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const devicesQuery = useAdoptedDevices();
  const healthQuery = useDeviceHealth({ deviceId: device.id });
  const ingestHealth = useIngestDeviceHealth();
  const subscriptionsQuery = useModelSubscriptions({ deviceId: device.id });
  const assignmentsQuery = useCameraAssignments({ deviceId: device.id });
  const desiredJobsQuery = useDeviceDesiredJobs({ deviceId: device.id });
  const camerasQuery = useCamerasForAssignment();
  const createSubscription = useCreateModelSubscription();
  const updateSubscription = useUpdateModelSubscription();
  const createAssignment = useCreateCameraAssignment();
  const updateAssignment = useUpdateCameraAssignment();
  const deleteAssignment = useDeleteCameraAssignment();

  const [assignCameraId, setAssignCameraId] = useState('');
  const [assignConfidence, setAssignConfidence] = useState('0.5');
  const [assignStatus, setAssignStatus] = useState<
    'running' | 'stopped' | 'paused'
  >('running');
  const [assignStartDate, setAssignStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [assignEndDate, setAssignEndDate] = useState('');

  const assignments = useMemo(
    () => (assignmentsQuery.data ?? []).filter((item) => !item.is_deleted),
    [assignmentsQuery.data],
  );
  const assignedCameraIds = useMemo(
    () => assignments.map((a) => a.camera_id),
    [assignments],
  );
  const { countByCameraId: activeModelsCountByCameraId } =
    useCamerasActiveModelsCount(assignedCameraIds);

  const camerasById = useMemo(
    () => new Map((camerasQuery.data ?? []).map((cam) => [cam.id, cam])),
    [camerasQuery.data],
  );

  const desiredJobsEntries = useMemo(
    () => Object.entries(desiredJobsQuery.data?.jobs ?? {}),
    [desiredJobsQuery.data],
  );

  const desiredCameraIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const [key, job] of desiredJobsEntries) {
      if (job?.camera_id) set.add(String(job.camera_id));
      else if (key) set.add(key);
    }
    return set;
  }, [desiredJobsEntries]);

  const devices = devicesQuery.data ?? [];
  const deviceOptions = devices.some((item) => item.id === device.id)
    ? devices
    : [device, ...devices];
  const health = healthQuery.data;

  const handleBack = () => {
    if (onClose) {
      onClose();
      return;
    }
    navigate(paths.app.devices.getHref());
  };

  const switchDevice = (nextId: string) => {
    if (nextId === device.id) return;
    const next = deviceOptions.find((item) => item.id === nextId);
    if (!next) return;
    if (onSwitchDevice) {
      onSwitchDevice(next);
      return;
    }
    navigate(paths.app.deviceDetail.getHref(next.id), { replace: true });
  };

  return (
    <div className="space-y-4 p-5 pr-12 sm:p-6 sm:pr-14">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          title="Back to devices"
          onClick={handleBack}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <p className="shrink-0 text-xs font-medium uppercase tracking-wide text-slate-500">
          Device analytics
        </p>
        <div className="relative min-w-0 max-w-full flex-1 sm:max-w-xs">
          <label htmlFor="device-select" className="sr-only">
            Select device
          </label>
          <select
            id="device-select"
            value={device.id}
            onChange={(e) => switchDevice(e.target.value)}
            className="w-full appearance-none truncate rounded-md border border-slate-200 bg-white py-1.5 pl-3 pr-9 text-sm font-semibold tracking-tight text-slate-900 shadow-sm outline-none transition-colors hover:border-slate-300 focus:border-slate-400 focus:ring-1 focus:ring-slate-400"
          >
            {deviceOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-500"
            aria-hidden
          />
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {device.name}
              </h2>
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-xs font-medium',
                  device.status === 'Active' &&
                    'bg-emerald-50 text-emerald-700',
                  device.status === 'Inactive' && 'bg-slate-100 text-slate-600',
                  device.status === 'Maintenance' &&
                    'bg-amber-50 text-amber-700',
                  device.status === 'offline' && 'bg-red-50 text-red-700',
                )}
              >
                {device.status}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {device.ip} ·{' '}
              <span className="capitalize">{device.deviceRole}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {stubActions.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() =>
                  addNotification({
                    type: 'info',
                    title: label,
                    message: 'Stub action for now.',
                  })
                }
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {healthQuery.isLoading ? (
        <section className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {['CPU USAGE', 'NPU USAGE', 'RAM', 'TEMPERATURE'].map(
            (label, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5"
              >
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {label}
                </p>
                <div className="flex items-baseline justify-between">
                  <Skeleton width={55} height={22} />
                  <Skeleton width={35} height={14} />
                </div>
                <Skeleton height={6} borderRadius={4} />
              </div>
            ),
          )}
        </section>
      ) : health ? (
        <section className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <UsageBar label="CPU usage" value={health.cpuUsage} />
          <UsageBar label="NPU usage" value={health.npuUsage} />
          <UsageBar label="RAM" value={health.ram} />
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Temperature
            </p>
            <p className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
              {health.temperature.toFixed(1)}
              <span className="ml-0.5 text-xs font-medium text-slate-500">
                °C
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500">device_health</p>
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
          Health data unavailable
        </div>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Device</h3>
          <ul className="divide-y divide-slate-100">
            <DetailRow label="Device ID" value={device.id} />
            <DetailRow label="Company ID" value={device.companyId} />
            <DetailRow label="Branch ID" value={device.branchId} />
            <DetailRow label="IP" value={device.ip} />
            <DetailRow label="Role" value={device.deviceRole} />
            <DetailRow label="Serial no." value={device.serialNo || '—'} />
            <DetailRow label="MAC ID" value={device.macId || '—'} />
            <DetailRow
              label="Manufacturing date"
              value={formatDate(device.manufacturingDate)}
            />
            <DetailRow
              label="Created at"
              value={formatDateTime(device.createdAt)}
            />
            <DetailRow label="Created by" value={device.createdBy} />
            <DetailRow
              label="Updated at"
              value={formatDateTime(device.updatedAt)}
            />
            <DetailRow label="Updated by" value={device.updatedBy} />
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            Health record
          </h3>
          {healthQuery.isLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex justify-between py-1">
                  <Skeleton width={80} height={14} />
                  <Skeleton width={120} height={14} />
                </div>
              ))}
            </div>
          ) : health ? (
            <ul className="divide-y divide-slate-100">
              <DetailRow label="Health ID" value={health.deviceHealthId} />
              <DetailRow
                label="Updated at"
                value={formatDateTime(health.updatedAt)}
              />
              <DetailRow label="Updated by" value={health.updatedBy} />
              <DetailRow
                label="Created at"
                value={formatDateTime(health.createdAt)}
              />
              <DetailRow label="Created by" value={health.createdBy} />
              <DetailRow
                label="System record"
                value={health.isSystemRecord ? 'Yes' : 'No'}
              />
              <DetailRow
                label="Deleted"
                value={health.isDeleted ? 'Yes' : 'No'}
              />
            </ul>
          ) : (
            <p className="py-6 text-sm text-slate-500">No health record</p>
          )}
          <form
            className="mt-3 grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const numberValue = (name: string) =>
                Number(
                  (form.elements.namedItem(name) as HTMLInputElement).value,
                );
              ingestHealth.mutate({
                deviceId: device.id,
                data: {
                  cpu_usage: numberValue('cpu_usage'),
                  npu_usage: numberValue('npu_usage'),
                  ram: numberValue('ram'),
                  temperature: numberValue('temperature'),
                },
              });
            }}
          >
            <input
              name="cpu_usage"
              type="number"
              step="0.1"
              placeholder="CPU %"
              aria-label="CPU usage percentage"
              className="h-8 rounded-md border border-slate-200 px-2 text-sm"
            />
            <input
              name="npu_usage"
              type="number"
              step="0.1"
              placeholder="NPU %"
              aria-label="NPU usage percentage"
              className="h-8 rounded-md border border-slate-200 px-2 text-sm"
            />
            <input
              name="ram"
              type="number"
              step="0.1"
              placeholder="RAM %"
              aria-label="RAM usage percentage"
              className="h-8 rounded-md border border-slate-200 px-2 text-sm"
            />
            <input
              name="temperature"
              type="number"
              step="0.1"
              placeholder="Temp °C"
              aria-label="Temperature in Celsius"
              className="h-8 rounded-md border border-slate-200 px-2 text-sm"
            />
            <Button type="submit" size="sm" isLoading={ingestHealth.isPending}>
              Submit health
            </Button>
          </form>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 px-4 py-3">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          Model subscriptions
        </h3>
        <ul className="divide-y divide-slate-100 text-sm">
          {(subscriptionsQuery.data ?? []).map((item) => (
            <li
              key={item.subscription_id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span>
                {item.model_id} · {item.is_enabled ? 'enabled' : 'disabled'}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateSubscription.mutate({
                    subscriptionId: item.subscription_id,
                    data: { is_enabled: !item.is_enabled },
                  })
                }
              >
                {item.is_enabled ? 'Disable' : 'Enable'}
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const modelId = (
              form.elements.namedItem('model_id') as HTMLInputElement
            ).value.trim();
            const key = (
              form.elements.namedItem('subscription_key') as HTMLInputElement
            ).value.trim();
            if (!modelId || !key) return;
            createSubscription.mutate({
              deviceId: device.id,
              data: {
                model_id: modelId,
                subscription_key: key,
                start_date: new Date().toISOString().slice(0, 10),
              },
            });
            form.reset();
          }}
        >
          <input
            name="model_id"
            placeholder="model id (person)"
            aria-label="Model ID"
            className="h-8 flex-1 rounded-md border border-slate-200 px-2 text-sm"
          />
          <input
            name="subscription_key"
            placeholder="subscription key"
            aria-label="Subscription key"
            className="h-8 flex-1 rounded-md border border-slate-200 px-2 text-sm"
          />
          <Button type="submit" size="sm">
            Add
          </Button>
        </form>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Camera assignments
            </h3>
            <p className="text-xs text-slate-500">
              Assign cameras to this device ({device.id.slice(0, 8)}…) and
              control inference job execution.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void assignmentsQuery.refetch();
              void desiredJobsQuery.refetch();
            }}
          >
            <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {assignmentsQuery.isLoading ? (
          <p className="py-4 text-xs text-slate-500">Loading assignments…</p>
        ) : assignments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
            No camera assignments yet. Assign a camera below to start inference.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Camera</th>
                  <th className="px-3 py-2.5">Job Status</th>
                  <th className="px-3 py-2.5">Runtime / Sync</th>
                  <th className="px-3 py-2.5">Threshold</th>
                  <th className="px-3 py-2.5">Dates</th>
                  <th className="px-3 py-2.5">Desired Jobs</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((item) => {
                  const cameraInfo = camerasById.get(item.camera_id);
                  const cameraLabel =
                    cameraInfo?.name || `${item.camera_id.slice(0, 8)}…`;
                  const isInDesiredJobs = desiredCameraIdSet.has(
                    item.camera_id,
                  );

                  const diagnostics: string[] = [];
                  if (!isInDesiredJobs) {
                    if (
                      device.approvalStatus &&
                      device.approvalStatus.toLowerCase() !== 'approved'
                    ) {
                      diagnostics.push('Device Not Approved');
                    }
                    if (item.status !== 'running') {
                      diagnostics.push('Assignment Stopped');
                    }
                    if (cameraInfo && !cameraInfo.zoneId && !cameraInfo.zone) {
                      diagnostics.push('Missing Zone');
                    }
                    if (cameraInfo && !cameraInfo.rtspUrl) {
                      diagnostics.push('Missing RTSP URL');
                    }
                    const modelCount = activeModelsCountByCameraId.get(
                      item.camera_id,
                    );
                    if (modelCount === 0) {
                      diagnostics.push('Missing Model');
                    }
                  }

                  return (
                    <tr key={item.model_assign_id} className="align-top">
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        <div>{cameraLabel}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {item.camera_id.slice(0, 8)}…
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize',
                            item.status === 'running'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'paused'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-700',
                          )}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="space-y-1">
                          <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                            {item.runtime_status || 'pending'}
                          </span>
                          {item.last_synced_at ? (
                            <p className="text-[10px] text-slate-400">
                              Synced: {formatDateTime(item.last_synced_at)}
                            </p>
                          ) : null}
                          {item.last_error ? (
                            <p className="max-w-[200px] text-[10px] font-medium text-red-600">
                              {item.last_error}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">
                        {item.confidence_threshold}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div>{item.start_date}</div>
                        {item.end_date ? (
                          <div className="text-[10px] text-slate-400">
                            → {item.end_date}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        {isInDesiredJobs ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Active in Desired Jobs
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {diagnostics.length > 0 ? (
                              diagnostics.map((reason) => (
                                <span
                                  key={reason}
                                  className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                                >
                                  {reason}
                                </span>
                              ))
                            ) : (
                              <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                Not Dispatched
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1">
                          {item.status !== 'running' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateAssignment.mutate({
                                  assignmentId: item.model_assign_id,
                                  data: { status: 'running' },
                                })
                              }
                            >
                              Start
                            </Button>
                          ) : (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateAssignment.mutate({
                                    assignmentId: item.model_assign_id,
                                    data: { status: 'paused' },
                                  })
                                }
                              >
                                Pause
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateAssignment.mutate({
                                    assignmentId: item.model_assign_id,
                                    data: { status: 'stopped' },
                                  })
                                }
                              >
                                Stop
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              deleteAssignment.mutate(item.model_assign_id)
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <form
          className="grid gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 sm:grid-cols-2 lg:grid-cols-6"
          onSubmit={(e) => {
            e.preventDefault();
            const chosenCameraId =
              assignCameraId || camerasQuery.data?.[0]?.id || '';
            if (!chosenCameraId) return;

            const parsedConfidence = Number(assignConfidence);
            const confidenceThreshold =
              Number.isFinite(parsedConfidence) &&
              parsedConfidence >= 0 &&
              parsedConfidence <= 1
                ? parsedConfidence
                : 0.5;

            createAssignment.mutate(
              {
                deviceId: device.id,
                data: {
                  camera_id: chosenCameraId,
                  confidence_threshold: confidenceThreshold,
                  status: assignStatus,
                  start_date:
                    assignStartDate || new Date().toISOString().slice(0, 10),
                  end_date: assignEndDate.trim() || null,
                },
              },
              {
                onSuccess: () => {
                  addNotification({
                    type: 'success',
                    title: 'Camera assigned',
                    message: `Assigned camera with status "${assignStatus}".`,
                  });
                },
                onError: (err: any) => {
                  addNotification({
                    type: 'error',
                    title: 'Failed to assign camera',
                    message:
                      err?.response?.data?.detail ||
                      err?.message ||
                      'Could not assign camera to device.',
                  });
                },
              },
            );
          }}
        >
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-medium text-slate-600">Camera</span>
            <select
              name="camera_id"
              aria-label="Camera"
              value={assignCameraId || camerasQuery.data?.[0]?.id || ''}
              onChange={(e) => setAssignCameraId(e.target.value)}
              className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900"
            >
              {(camerasQuery.data ?? []).map((camera) => (
                <option key={camera.id} value={camera.id}>
                  {camera.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Confidence</span>
            <input
              name="confidence_threshold"
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={assignConfidence}
              onChange={(e) => setAssignConfidence(e.target.value)}
              aria-label="Confidence threshold"
              className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Initial status</span>
            <select
              name="status"
              aria-label="Initial job status"
              value={assignStatus}
              onChange={(e) =>
                setAssignStatus(
                  e.target.value as 'running' | 'stopped' | 'paused',
                )
              }
              className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900"
            >
              <option value="running">running</option>
              <option value="stopped">stopped</option>
              <option value="paused">paused</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Start date</span>
            <input
              name="start_date"
              type="date"
              value={assignStartDate}
              onChange={(e) => setAssignStartDate(e.target.value)}
              aria-label="Start date"
              className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">End date</span>
            <input
              name="end_date"
              type="date"
              value={assignEndDate}
              onChange={(e) => setAssignEndDate(e.target.value)}
              aria-label="End date"
              className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900"
            />
          </label>

          <div className="flex items-end sm:col-span-2 lg:col-span-6">
            <Button
              type="submit"
              size="sm"
              isLoading={createAssignment.isPending}
              disabled={(camerasQuery.data ?? []).length === 0}
            >
              Assign camera
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Desired Jobs Preview ({desiredJobsEntries.length})
            </h3>
            <p className="text-xs text-slate-500">
              Live jobs computed by SlaveJobSyncService for{' '}
              <span className="font-medium text-slate-700">
                {desiredJobsQuery.data?.device_name || device.name}
              </span>
              {desiredJobsQuery.data?.updated_at
                ? ` · Updated ${formatDateTime(desiredJobsQuery.data.updated_at)}`
                : ''}
            </p>
          </div>
          {device.approvalStatus ? (
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
                device.approvalStatus.toLowerCase() === 'approved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800',
              )}
            >
              Approval: {device.approvalStatus}
            </span>
          ) : null}
        </div>

        {desiredJobsQuery.isLoading ? (
          <p className="text-xs text-slate-500">Loading desired jobs…</p>
        ) : desiredJobsEntries.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
            No active desired jobs will be synced to this device yet. Check
            diagnostics above for any camera missing Zone, Model, RTSP URL, or
            Running status.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {desiredJobsEntries.map(([jobKey, job]) => {
              const cameraName =
                job.camera_name ||
                camerasById.get(job.camera_id)?.name ||
                jobKey;
              return (
                <div
                  key={jobKey}
                  className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-900">{cameraName}</strong>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                      DISPATCHED
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Zone:{' '}
                    <span className="font-medium text-slate-800">
                      {job.zone_name || job.zone_id || '—'}
                    </span>
                  </p>
                  {Array.isArray(job.models) && job.models.length > 0 ? (
                    <p className="mt-0.5 text-slate-600">
                      Models:{' '}
                      <span className="font-medium text-slate-800">
                        {job.models
                          .map((m) => m.model_name || m.model_id)
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
