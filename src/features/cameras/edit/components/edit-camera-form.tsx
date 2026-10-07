import { useState, useEffect } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import {
  type CameraSourceDraft,
  createCameraSource,
} from '@/features/cameras/adopted/components/camera-sources-editor';
import type { DetectionModel } from '@/features/models/types';
import { getModelIcon } from '@/features/models/utils/icons';
import { cn } from '@/utils/cn';

type SourceRole = 'high' | 'mid' | 'low' | 'snapshot';

export type EditCameraInput = {
  name: string;
  type: 'Camera';
  companyDeviceId: string;
  location: string;
  zone?: string;
  department?: string;
  cameraGroup?: string;
  latitude?: number;
  longitude?: number;
  cameraStatus: 'online' | 'offline' | 'disconnected';
  sources: CameraSourceDraft[];
  selectedModelIds: string[];
};

import { editCameraFieldsSchema, type EditCameraFields } from '@/utils/validations';

type EditCameraFormProps = {
  camera: AdoptedCamera;
  devices: { companyDeviceId: string; name: string }[];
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
    url: camera.rtspUrl?.trim() || `rtsp://192.168.1.10/${camera.id}/high`,
  }),
  createCameraSource({
    name: 'Snapshot',
    role: 'snapshot',
    url: `rtsp://192.168.1.10/${camera.id}/snapshot`,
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

export const EditCameraForm = ({
  camera,
  devices,
  models,
  initialAssignedModelIds,
  isLoadingModels,
  onBack,
  onSave,
}: EditCameraFormProps) => {
  const { addNotification } = useNotifications();
  const [sources, setSources] = useState<CameraSourceDraft[]>(
    defaultSourcesForCamera(camera),
  );
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [selectedModelIds, setSelectedModelIds] = useState<Set<string>>(
    initialAssignedModelIds,
  );

  useEffect(() => {
    setSelectedModelIds(initialAssignedModelIds);
  }, [initialAssignedModelIds]);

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
        const hasLive = sources.some(
          (s) => s.url.trim() && s.role !== 'snapshot',
        );
        const incomplete = sources.some((s) => !s.name.trim() || !s.url.trim());
        if (incomplete) {
          setSourcesError('Each source needs a name and URL.');
          return;
        }
        if (!hasLive) {
          setSourcesError('Add at least one live stream (not only snapshot).');
          return;
        }
        setSourcesError(null);
        onSave({
          ...values,
          type: 'Camera',
          sources,
          selectedModelIds: [...selectedModelIds],
        });
      }}
      options={{
        defaultValues: {
          name: camera.name,
          companyDeviceId:
            camera.companyDeviceId || devices[0]?.companyDeviceId || '',
          location: camera.location || '',
          zone: camera.zone || '',
          department: camera.department || '',
          cameraGroup: camera.cameraGroup || '',
          latitude: camera.latitude ?? undefined,
          longitude: camera.longitude ?? undefined,
          cameraStatus: toApiStatus(camera.cameraStatus || camera.status),
        },
      }}
    >
      {({ register, formState, watch }) => {
        const name = watch('name');
        const location = watch('location');
        const zone = watch('zone');
        const department = watch('department');
        const cameraGroup = watch('cameraGroup');

        const nameOk = Boolean(name?.trim());
        const locationOk = Boolean(location?.trim());
        const streamOk = sources.some(
          (s) => s.url.trim() && s.role !== 'snapshot',
        );

        return (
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
                <div>
                  <p className="mb-1 text-sm font-medium text-slate-700">
                    Type
                  </p>
                  <p className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900">
                    Camera
                  </p>
                </div>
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
                  <Input
                    label="Zone"
                    error={formState.errors['zone']}
                    registration={register('zone')}
                  />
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
                ) : models.length === 0 ? (
                  <p className="text-sm text-slate-400">No models available.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {models
                      .filter((m) => !m.is_deleted)
                      .map((model) => {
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
                    At least one live stream is required.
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
                      <span className="mb-1 block text-slate-700">URL</span>
                      <input
                        className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                        placeholder="rtsp://..."
                        value={source.url}
                        onChange={(e) => {
                          const value = e.target.value;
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
                          device.companyDeviceId === watch('companyDeviceId'),
                      )?.name || '—'}
                    </strong>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span className="text-slate-500">Type</span>
                    <strong className="text-slate-900">Camera</strong>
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
                      {zone?.trim() || '—'}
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
                      {sources.length} stream{sources.length === 1 ? '' : 's'}
                    </strong>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span className="text-slate-500">Models</span>
                    <strong className="text-slate-900">
                      {selectedModelIds.size > 0
                        ? `${selectedModelIds.size} selected`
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
                      streamOk ? 'text-emerald-700' : 'text-slate-500',
                    )}
                  >
                    {streamOk ? '✓' : '○'} Live stream added
                  </li>
                  <li
                    className={cn(
                      selectedModelIds.size > 0
                        ? 'text-emerald-700'
                        : 'text-slate-400',
                    )}
                  >
                    {selectedModelIds.size > 0 ? '✓' : '○'} Models selected{' '}
                    <span className="text-slate-400">(optional)</span>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        );
      }}
    </Form>
  );
};
