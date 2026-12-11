import { Plus, Server } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { ZoneSelectorField } from '@/components/zones/zone-selector-field';
import { paths } from '@/config/paths';
import type { CameraDeviceOption } from '@/features/cameras/add/api/get-camera-devices';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import {
  type CameraSourceDraft,
  createCameraSource,
} from '@/features/cameras/adopted/components/camera-sources-editor';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { MediaServerFormDialog } from '@/features/media-servers/components/media-server-form-dialog';
import type { DetectionModel } from '@/features/models/types';
import { getModelIcon } from '@/features/models/utils/icons';
import { useUser } from '@/lib/auth';
import { useZones } from '@/services/zones.service';
import type { MediaServerDTO } from '@/types/api';
import { cn } from '@/utils/cn';
import {
  editCameraFieldsSchema,
  type EditCameraFields,
} from '@/utils/validations';

type SourceRole = 'high' | 'mid' | 'low' | 'snapshot';

export type EditCameraInput = {
  name: string;
  cameraType: 'RTSP' | 'USB' | 'MIPI';
  mediaServerId?: string | null;
  companyDeviceId: string;
  location: string;
  zoneId?: string | null;
  zone?: string;
  department?: string;
  cameraGroup?: string;
  latitude?: number;
  longitude?: number;
  cameraStatus: 'online' | 'offline' | 'disconnected';
  sources: CameraSourceDraft[];
  selectedModelIds: string[];
};

type EditCameraFormProps = {
  camera: AdoptedCamera;
  devices: CameraDeviceOption[];
  mediaServers: MediaServerDTO[];
  isLoadingMediaServers?: boolean;
  models: DetectionModel[];
  initialAssignedModelIds: Set<string>;
  isLoadingModels?: boolean;
  onBack: () => void;
  onSave: (values: EditCameraInput) => void;
};

const newSource = (): CameraSourceDraft =>
  createCameraSource({
    name: 'Main stream',
    role: 'high',
    url: '',
  });

const defaultSourcesForCamera = (
  camera: AdoptedCamera,
): CameraSourceDraft[] => [
  createCameraSource({
    name: 'High stream',
    role: 'high',
    url: camera.rtspUrl?.trim() || '',
  }),
];

const toApiStatus = (
  status: AdoptedCamera['status'] | string | undefined,
): EditCameraFields['cameraStatus'] => {
  const value = (status || '').toLowerCase();
  if (value === 'online') return 'online';
  if (value === 'disconnected' || value === 'error') return 'disconnected';
  return 'offline';
};

const toCameraType = (
  value: string | undefined,
): EditCameraInput['cameraType'] => {
  const upper = (value || 'RTSP').toUpperCase();
  if (upper === 'USB' || upper === 'MIPI') return upper;
  return 'RTSP';
};

export const EditCameraForm = ({
  camera,
  devices,
  mediaServers,
  isLoadingMediaServers,
  models,
  initialAssignedModelIds,
  isLoadingModels,
  onBack,
  onSave,
}: EditCameraFormProps) => {
  const { addNotification } = useNotifications();
  const { data: currentUser } = useUser();
  const { data: currentDevice } = useCurrentDevice();

  const [sources, setSources] = useState<CameraSourceDraft[]>(
    defaultSourcesForCamera(camera),
  );
  const [sourcesError, setSourcesError] = useState<string | null>(null);

  const activeModels = useMemo(
    () => models.filter((m) => !m.is_deleted),
    [models],
  );
  const activeModelIds = useMemo(
    () => new Set(activeModels.map((m) => m.model_id)),
    [activeModels],
  );

  const [selectedModelIds, setSelectedModelIds] = useState<Set<string>>(
    initialAssignedModelIds,
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState(
    camera.companyDeviceId || devices[0]?.companyDeviceId || '',
  );
  const [isAddServerOpen, setIsAddServerOpen] = useState(false);

  useEffect(() => {
    if (activeModels.length === 0) {
      setSelectedModelIds(new Set(initialAssignedModelIds));
      return;
    }
    setSelectedModelIds(
      new Set(
        [...initialAssignedModelIds].filter((id) => activeModelIds.has(id)),
      ),
    );
  }, [initialAssignedModelIds, activeModels.length, activeModelIds]);

  const activeDevice = useMemo(
    () =>
      devices.find((d) => d.companyDeviceId === selectedDeviceId) ?? devices[0],
    [devices, selectedDeviceId],
  );

  const companyId =
    activeDevice?.companyId ||
    currentUser?.company_id ||
    currentDevice?.companyId ||
    '';
  const branchId = activeDevice?.branchId || currentDevice?.branchId || '';

  const { data: zones = [] } = useZones({
    companyId,
    branchId,
  });

  const visibleSelectedModelIds = useMemo(() => {
    if (activeModels.length === 0) return [...selectedModelIds];
    return activeModels
      .filter((m) => selectedModelIds.has(m.model_id))
      .map((m) => m.model_id);
  }, [activeModels, selectedModelIds]);

  const toggleModel = (modelId: string) => {
    setSelectedModelIds((prev) => {
      const next = new Set(prev);
      if (next.has(modelId)) {
        next.delete(modelId);
      } else {
        next.add(modelId);
      }
      return next;
    });
  };

  return (
    <Form
      schema={editCameraFieldsSchema}
      onSubmit={(values: EditCameraFields) => {
        const hasMediaServer = Boolean(values.mediaServerId?.trim());
        const requiresLiveStream =
          hasMediaServer || values.cameraType === 'RTSP';

        const nonEmptySources = sources.filter(
          (s) => s.url.trim() || sources.length === 1,
        );
        const hasLive = sources.some(
          (s) => s.url.trim() && s.role !== 'snapshot',
        );
        const incomplete = nonEmptySources.some(
          (s) => s.url.trim() && !s.name.trim(),
        );

        if (incomplete) {
          setSourcesError('Each source with a URL needs a name.');
          return;
        }
        if (hasMediaServer && !hasLive) {
          setSourcesError(
            'RTSP URL is required when a Media Server is selected.',
          );
          return;
        }
        if (requiresLiveStream && !hasLive) {
          setSourcesError('Add at least one live stream (not only snapshot).');
          return;
        }
        setSourcesError(null);
        onSave({
          ...values,
          zoneId: values.zoneId?.trim() || null,
          cameraType: values.cameraType ?? 'RTSP',
          mediaServerId: values.mediaServerId?.trim() || null,
          sources: sources.filter((s) => s.url.trim()),
          selectedModelIds: visibleSelectedModelIds,
        });
      }}
      options={{
        defaultValues: {
          name: camera.name,
          companyDeviceId:
            camera.companyDeviceId || devices[0]?.companyDeviceId || '',
          cameraType: toCameraType(camera.cameraType),
          mediaServerId: camera.mediaServerId || '',
          location: camera.location || '',
          zoneId: camera.zoneId || '',
          zone: camera.zone || '',
          department: camera.department || '',
          cameraGroup: camera.cameraGroup || '',
          latitude: camera.latitude ?? undefined,
          longitude: camera.longitude ?? undefined,
          cameraStatus: toApiStatus(camera.cameraStatus || camera.status),
        },
      }}
    >
      {({ register, formState, watch, setValue }) => {
        const name = watch('name');
        const cameraType = watch('cameraType') ?? 'RTSP';
        const mediaServerId = watch('mediaServerId') ?? '';
        const location = watch('location');
        const zoneId = watch('zoneId');
        const department = watch('department');
        const cameraGroup = watch('cameraGroup');
        const watchedDeviceId = watch('companyDeviceId');

        if (watchedDeviceId && watchedDeviceId !== selectedDeviceId) {
          setSelectedDeviceId(watchedDeviceId);
        }

        const selectedServer = mediaServers.find(
          (s) => s.media_server_id === mediaServerId,
        );
        const requiresRtsp =
          Boolean(mediaServerId?.trim()) || cameraType === 'RTSP';

        const nameOk = Boolean(name?.trim());
        const locationOk = Boolean(location?.trim());
        const streamOk = sources.some(
          (s) => s.url.trim() && s.role !== 'snapshot',
        );

        return (
          <>
            <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
              <div className="space-y-5">
                <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Camera
                  </p>
                  <Input
                    label="Name"
                    error={formState.errors['name']}
                    registration={register('name')}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Device"
                      error={formState.errors['companyDeviceId']}
                      registration={register('companyDeviceId')}
                      options={devices.map((device) => ({
                        label: device.name,
                        value: device.companyDeviceId,
                      }))}
                    />
                    <Select
                      label="Status"
                      error={formState.errors['cameraStatus']}
                      registration={register('cameraStatus')}
                      options={[
                        { label: 'online', value: 'online' },
                        { label: 'offline', value: 'offline' },
                        { label: 'disconnected', value: 'disconnected' },
                      ]}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Camera Type"
                      error={formState.errors['cameraType']}
                      registration={register('cameraType')}
                      options={[
                        { label: 'RTSP', value: 'RTSP' },
                        { label: 'USB', value: 'USB' },
                        { label: 'MIPI', value: 'MIPI' },
                      ]}
                    />
                    <Select
                      label="Media Server"
                      disabled={isLoadingMediaServers}
                      error={formState.errors['mediaServerId']}
                      registration={register('mediaServerId')}
                      options={[
                        { label: 'None (No Media Server)', value: '' },
                        ...mediaServers.map((server) => ({
                          label: `${server.name} (${server.type} · ${server.host})`,
                          value: server.media_server_id,
                        })),
                      ]}
                    />
                  </div>

                  {!isLoadingMediaServers && mediaServers.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                      <div className="flex items-center gap-2">
                        <Server className="size-4 shrink-0 text-amber-700" />
                        <span>
                          No media servers registered yet. Add a MediaMTX or
                          go2rtc server for live streaming.
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setIsAddServerOpen(true)}
                          className="h-7 border-amber-300 bg-white px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <Plus className="mr-1 size-3" />
                          Quick Add Server
                        </Button>
                        <Link
                          to={`${paths.app.settings.getHref()}?tab=media-servers`}
                          className="font-semibold text-amber-800 underline hover:text-amber-950"
                        >
                          Settings
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </section>

                <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Placement
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Location is required. Zone, department, and group are
                      optional.
                    </p>
                  </div>
                  <Input
                    label="Location"
                    error={formState.errors['location']}
                    registration={register('location')}
                    placeholder="Lobby, Gate 2…"
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Latitude"
                      type="number"
                      step="any"
                      error={formState.errors['latitude']}
                      registration={register('latitude')}
                      placeholder="23.0225"
                    />
                    <Input
                      label="Longitude"
                      type="number"
                      step="any"
                      error={formState.errors['longitude']}
                      registration={register('longitude')}
                      placeholder="72.5714"
                    />
                    <div className="sm:col-span-2">
                      <ZoneSelectorField
                        companyId={companyId}
                        branchId={branchId}
                        value={zoneId}
                        initialZoneId={camera.zoneId}
                        initialZoneName={camera.zone}
                        error={formState.errors['zoneId']}
                        registration={register('zoneId')}
                        onSelectZoneId={(nextZoneId) => {
                          setValue('zoneId', nextZoneId, { shouldDirty: true });
                        }}
                      />
                    </div>
                    <Input
                      label="Department"
                      error={formState.errors['department']}
                      registration={register('department')}
                    />
                    <Input
                      label="Camera group"
                      error={formState.errors['cameraGroup']}
                      registration={register('cameraGroup')}
                    />
                  </div>
                </section>

                <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Detection Models
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Select models to run on this camera. This is optional.
                    </p>
                  </div>

                  {isLoadingModels ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="h-16 animate-pulse rounded-lg border border-slate-100 bg-slate-50"
                        />
                      ))}
                    </div>
                  ) : activeModels.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No models available.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {activeModels.map((model) => {
                        const isSelected = selectedModelIds.has(model.model_id);
                        const Icon = getModelIcon(model.model_name);
                        return (
                          <button
                            key={model.model_id}
                            type="button"
                            onClick={() => toggleModel(model.model_id)}
                            className={cn(
                              'flex items-center gap-3 rounded-lg border p-3 text-left transition-all',
                              isSelected
                                ? 'border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                            )}
                          >
                            <div
                              className={cn(
                                'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                                isSelected
                                  ? 'border-indigo-200 bg-indigo-100 text-indigo-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-500',
                              )}
                            >
                              <Icon className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  'text-sm font-medium',
                                  isSelected
                                    ? 'text-indigo-900'
                                    : 'text-slate-900',
                                )}
                              >
                                {model.model_name}
                              </p>
                              <p className="text-xs text-slate-500">
                                Threshold:{' '}
                                {(model.confidence_threshold * 100).toFixed(0)}%
                              </p>
                            </div>
                            <div
                              className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded border transition-colors',
                                isSelected
                                  ? 'border-indigo-500 bg-indigo-500 text-white'
                                  : 'border-slate-300 bg-white',
                              )}
                            >
                              {isSelected && (
                                <svg
                                  className="size-3"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth={3}
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M5 13l4 4L19 7"
                                  />
                                </svg>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Sources
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {mediaServerId
                        ? 'RTSP URL is required when a Media Server is assigned.'
                        : requiresRtsp
                          ? 'At least one live stream is required.'
                          : 'Optional for non-RTSP local cameras without a Media Server.'}
                    </p>
                  </div>

                  {sources.map((source, index) => (
                    <div
                      key={source.id}
                      className="space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-900">
                          Source {index + 1}
                        </p>
                        {sources.length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setSources((prev) =>
                                prev.filter((s) => s.id !== source.id),
                              )
                            }
                          >
                            Remove
                          </Button>
                        ) : null}
                      </div>
                      <label className="block text-sm">
                        <span className="mb-1 block text-slate-700">Name</span>
                        <input
                          className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                          value={source.name}
                          onChange={(e) => {
                            const value = e.target.value;
                            setSources((prev) =>
                              prev.map((s) =>
                                s.id === source.id ? { ...s, name: value } : s,
                              ),
                            );
                          }}
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block text-slate-700">Role</span>
                        <select
                          className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                          value={source.role}
                          onChange={(e) => {
                            const value = e.target.value as SourceRole;
                            setSources((prev) =>
                              prev.map((s) =>
                                s.id === source.id ? { ...s, role: value } : s,
                              ),
                            );
                          }}
                        >
                          <option value="high">high</option>
                          <option value="mid">mid</option>
                          <option value="low">low</option>
                          <option value="snapshot">snapshot</option>
                        </select>
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block text-slate-700">
                          URL
                          {requiresRtsp && source.role !== 'snapshot'
                            ? ' *'
                            : ''}
                        </span>
                        <input
                          className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                          placeholder="rtsp://..."
                          required={requiresRtsp && index === 0}
                          value={source.url}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (sourcesError) setSourcesError(null);
                            setSources((prev) =>
                              prev.map((s) =>
                                s.id === source.id ? { ...s, url: value } : s,
                              ),
                            );
                          }}
                        />
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          addNotification({
                            type: 'info',
                            title: 'Test source',
                            message: source.url
                              ? `Would test ${source.url}`
                              : 'Enter a URL first.',
                          })
                        }
                      >
                        Test source
                      </Button>
                    </div>
                  ))}

                  {sourcesError ? (
                    <p className="text-sm text-red-600">{sourcesError}</p>
                  ) : null}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSources((prev) => [...prev, newSource()])}
                  >
                    + Add source
                  </Button>
                </section>

                <div className="flex flex-wrap gap-3">
                  <Button type="button" variant="outline" onClick={onBack}>
                    Cancel
                  </Button>
                  <Button type="submit">Update camera</Button>
                </div>
              </div>

              <aside className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-4 flex aspect-video items-end rounded-lg bg-slate-900 p-3 text-white">
                    <div>
                      <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">
                        PREVIEW
                      </span>
                      <p className="mt-1 text-sm font-medium">
                        {name || 'Camera name'}
                      </p>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm">
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Device</span>
                      <strong className="text-right text-slate-900">
                        {devices.find(
                          (device) =>
                            device.companyDeviceId === watchedDeviceId,
                        )?.name || '—'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Type</span>
                      <strong className="text-slate-900">{cameraType}</strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Media Server</span>
                      <strong className="text-right text-slate-900">
                        {selectedServer
                          ? `${selectedServer.name} (${selectedServer.type})`
                          : 'None'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Location</span>
                      <strong className="text-right text-slate-900">
                        {location?.trim() || '—'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Zone</span>
                      <strong className="text-right text-slate-900">
                        {zones.find((z) => z.zone_id === zoneId)?.name ||
                          camera.zone ||
                          zoneId?.trim() ||
                          '—'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Department</span>
                      <strong className="text-right text-slate-900">
                        {department?.trim() || '—'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Group</span>
                      <strong className="text-right text-slate-900">
                        {cameraGroup?.trim() || '—'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Sources</span>
                      <strong className="text-slate-900">
                        {sources.filter((s) => s.url.trim()).length} stream
                        {sources.filter((s) => s.url.trim()).length === 1
                          ? ''
                          : 's'}
                      </strong>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span className="text-slate-500">Models</span>
                      <strong className="text-slate-900">
                        {visibleSelectedModelIds.length > 0
                          ? `${visibleSelectedModelIds.length} selected`
                          : '—'}
                      </strong>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Ready to update
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    <li
                      className={cn(
                        nameOk ? 'text-emerald-700' : 'text-slate-500',
                      )}
                    >
                      {nameOk ? '✓' : '○'} Camera name set
                    </li>
                    <li
                      className={cn(
                        locationOk ? 'text-emerald-700' : 'text-slate-500',
                      )}
                    >
                      {locationOk ? '✓' : '○'} Location set
                    </li>
                    <li
                      className={cn(
                        streamOk
                          ? 'text-emerald-700'
                          : requiresRtsp
                            ? 'text-slate-500'
                            : 'text-slate-400',
                      )}
                    >
                      {streamOk ? '✓' : '○'} Live stream added{' '}
                      {!requiresRtsp && (
                        <span className="text-slate-400">(optional)</span>
                      )}
                    </li>
                    <li
                      className={cn(
                        visibleSelectedModelIds.length > 0
                          ? 'text-emerald-700'
                          : 'text-slate-400',
                      )}
                    >
                      {visibleSelectedModelIds.length > 0 ? '✓' : '○'} Models
                      selected{' '}
                      <span className="text-slate-400">(optional)</span>
                    </li>
                  </ul>
                </div>
              </aside>
            </div>

            <MediaServerFormDialog
              open={isAddServerOpen}
              onClose={() => setIsAddServerOpen(false)}
              onSuccess={(created) => {
                setValue('mediaServerId', created.media_server_id, {
                  shouldDirty: true,
                });
              }}
            />
          </>
        );
      }}
    </Form>
  );
};
