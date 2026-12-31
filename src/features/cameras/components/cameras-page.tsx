import { useQueryClient } from '@tanstack/react-query';
import { Plus, Server, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import {
  CameraGridSkeleton,
  DeviceTableSkeleton,
} from '@/components/ui/skeleton';
import { useAddCamera } from '@/features/cameras/add/api/add-camera';
import { useCameraDevices } from '@/features/cameras/add/api/get-camera-devices';
import { AddCameraDialog } from '@/features/cameras/add/components/add-camera-dialog';
import type { AddCameraInput } from '@/features/cameras/add/components/add-camera-form';
import { useDeleteCamera } from '@/features/cameras/adopted/api/delete-camera';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { BatchDeleteDialog } from '@/features/cameras/adopted/components/batch-delete-dialog';
import { CameraDetailsDrawer } from '@/features/cameras/adopted/components/camera-details-drawer';
import { CameraManagementCard } from '@/features/cameras/adopted/components/camera-management-card';
import { CameraTableView } from '@/features/cameras/adopted/components/camera-table-view';
import {
  CameraManagementHeader,
  type ManagementViewMode,
} from '@/features/cameras/components/camera-management-header';
import { ConnectCameraForm } from '@/features/cameras/connect/components/connect-camera-form';
import { DiscoverCameras } from '@/features/cameras/discover/components/discover-cameras';
import { useNetworkScanner } from '@/features/cameras/discover/hooks/use-network-scanner';
import { EditCameraDialog } from '@/features/cameras/edit/components/edit-camera-dialog';
import type { EditCameraInput } from '@/features/cameras/edit/components/edit-camera-form';
import { useMediaServers } from '@/features/media-servers/api/manage-media-servers';
import { useCameraVisibility } from '@/hooks/use-camera-visibility';
import { useDebounce } from '@/hooks/use-debounce';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { useUser } from '@/lib/auth';
import {
  useCameraAssignments,
  useCreateCameraAssignment,
  useUpdateCameraAssignment,
} from '@/services/camera-assignments.service';
import { useZones } from '@/services/zones.service';
import type { DeviceCameraAssignmentDto } from '@/types/api';

const formatElapsed = (seconds: number) => {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
};

export const CamerasPage: React.FC = () => {
  const { addNotification } = useNotifications();
  const queryClient = useQueryClient();
  const { data: currentUser } = useUser();
  const devicesQuery = useCameraDevices();
  const cameraDevices = useMemo(
    () => devicesQuery.data ?? [],
    [devicesQuery.data],
  );

  const [selectedCompanyDeviceId, setSelectedCompanyDeviceId] = useState('');
  const selectedDevice = useMemo(
    () =>
      cameraDevices.find(
        (d) => d.companyDeviceId === selectedCompanyDeviceId,
      ) ?? cameraDevices[0],
    [cameraDevices, selectedCompanyDeviceId],
  );

  const adoptedQuery = useAdoptedCameras({
    companyDeviceId: selectedCompanyDeviceId || undefined,
    queryConfig: { enabled: Boolean(selectedCompanyDeviceId) },
  });
  const zonesQuery = useZones({
    companyId: selectedDevice?.companyId || currentUser?.company_id || '',
    branchId: selectedDevice?.branchId || '',
  });
  const zoneNameById = useMemo(
    () => new Map((zonesQuery.data ?? []).map((z) => [z.zone_id, z.name])),
    [zonesQuery.data],
  );

  const assignmentsQuery = useCameraAssignments({
    deviceId: selectedDevice?.deviceId ?? '',
  });
  const assignmentsByCameraId = useMemo(() => {
    const map = new Map<string, DeviceCameraAssignmentDto>();
    for (const item of assignmentsQuery.data ?? []) {
      if (!item.is_deleted) {
        map.set(item.camera_id, item);
      }
    }
    return map;
  }, [assignmentsQuery.data]);

  const createCameraAssignment = useCreateCameraAssignment();
  const updateCameraAssignment = useUpdateCameraAssignment();
  const [togglingJobCameraId, setTogglingJobCameraId] = useState<string | null>(
    null,
  );
  const { isCameraVisible, toggleCameraVisibility } = useCameraVisibility();

  const mediaServersQuery = useMediaServers();
  const mediaServers = useMemo(
    () => mediaServersQuery.data ?? [],
    [mediaServersQuery.data],
  );

  const addCamera = useAddCamera();
  const deleteCamera = useDeleteCamera();

  const rawCameras = useMemo(() => {
    const list = adoptedQuery.data ?? [];
    return list.map((cam) => {
      const resolvedZone =
        (cam.zoneId ? zoneNameById.get(cam.zoneId) : undefined) || cam.zone;
      return {
        ...cam,
        zone: resolvedZone,
        room: cam.location?.trim() || resolvedZone?.trim() || cam.room || '—',
      };
    });
  }, [adoptedQuery.data, zoneNameById]);

  // Local View Mode & Filter State
  const [viewMode, setViewMode] = useLocalStorage<ManagementViewMode>(
    'atomo_camera_management_view',
    'table',
  );
  const [selectedRoom, setSelectedRoom] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Multi-Select Checkbox State
  const [selectedCameraIds, setSelectedCameraIds] = useState<Set<string>>(
    new Set(),
  );
  const [isBatchDeleteDialogOpen, setIsBatchDeleteDialogOpen] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  // Drawers and Dialogs
  const [detailsCamera, setDetailsCamera] = useState<AdoptedCamera | null>(
    null,
  );

  const [editCamera, setEditCamera] = useState<AdoptedCamera | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addDefaults, setAddDefaults] = useState({ name: '' });

  const scanner = useNetworkScanner();

  // Auto-select first device
  useEffect(() => {
    if (selectedCompanyDeviceId) return;
    const firstDeviceId = cameraDevices[0]?.companyDeviceId;
    if (firstDeviceId) {
      setSelectedCompanyDeviceId(firstDeviceId);
    }
  }, [cameraDevices, selectedCompanyDeviceId]);

  // Clear selections when device changes
  useEffect(() => {
    setSelectedCameraIds(new Set());
  }, [selectedCompanyDeviceId]);

  // Distinct room names
  const rooms = useMemo(() => {
    const set = new Set<string>();
    for (const c of rawCameras) {
      const r = c.room?.trim() || c.zone?.trim();
      if (r) set.add(r);
    }
    return Array.from(set);
  }, [rawCameras]);

  // Filtered cameras based on search and room
  const filteredCameras = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    return rawCameras.filter((cam) => {
      // Room Filter
      if (selectedRoom) {
        const camRoom = cam.room?.trim() || cam.zone?.trim() || 'General';
        if (camRoom.toLowerCase() !== selectedRoom.toLowerCase()) {
          return false;
        }
      }

      // Search Query Filter
      if (q) {
        const matchName = cam.name?.toLowerCase().includes(q);
        const matchRoom = cam.room?.toLowerCase().includes(q);
        const matchZone = cam.zone?.toLowerCase().includes(q);
        const matchDept = cam.department?.toLowerCase().includes(q);
        const matchMfr = cam.manufacturer?.toLowerCase().includes(q);
        const matchModel = cam.model?.toLowerCase().includes(q);
        const matchRtsp = cam.rtspUrl?.toLowerCase().includes(q);
        if (
          !matchName &&
          !matchRoom &&
          !matchZone &&
          !matchDept &&
          !matchMfr &&
          !matchModel &&
          !matchRtsp
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rawCameras, selectedRoom, debouncedSearchQuery]);

  // Counts for status
  const onlineCount = useMemo(
    () => rawCameras.filter((c) => c.status === 'Online').length,
    [rawCameras],
  );
  const alertCount = useMemo(
    () => rawCameras.filter((c) => c.status === 'Error').length,
    [rawCameras],
  );

  // Multi-Select Handlers
  const handleToggleSelectCamera = (id: string) => {
    setSelectedCameraIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (filteredCameras.length === 0) return;
    const allSelected = filteredCameras.every((c) =>
      selectedCameraIds.has(c.id),
    );
    if (allSelected) {
      // Deselect all
      setSelectedCameraIds(new Set());
    } else {
      // Select all visible filtered cameras
      setSelectedCameraIds(new Set(filteredCameras.map((c) => c.id)));
    }
  };

  // Selected cameras list
  const selectedCamerasList = useMemo(
    () => rawCameras.filter((c) => selectedCameraIds.has(c.id)),
    [rawCameras, selectedCameraIds],
  );

  // Batch Delete Execution
  const handleExecuteBatchDelete = async () => {
    if (selectedCamerasList.length === 0) return;
    setIsBatchDeleting(true);

    try {
      await Promise.all(
        selectedCamerasList.map((cam) => deleteCamera.mutateAsync(cam.id)),
      );

      addNotification({
        type: 'success',
        title: 'Cameras Deleted',
        message: `Successfully removed ${selectedCamerasList.length} cameras.`,
      });

      setSelectedCameraIds(new Set());
      setIsBatchDeleteDialogOpen(false);
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Batch Deletion Failed',
        message: 'Some cameras could not be removed. Please try again.',
      });
    } finally {
      setIsBatchDeleting(false);
    }
  };

  // Single Info/Edit Execution
  const handleOpenInfo = (camera: AdoptedCamera) => {
    setDetailsCamera(camera);
  };

  const handleOpenEdit = (camera: AdoptedCamera) => {
    setEditCamera(camera);
  };

  const handleToggleCameraVisibility = (camera: AdoptedCamera) => {
    const nextVisible = toggleCameraVisibility(camera.id);
    addNotification({
      type: 'info',
      title: nextVisible ? 'Camera shown' : 'Camera hidden',
      message: nextVisible
        ? `${camera.name} will now appear on Live Surveillance and Person Analytics.`
        : `${camera.name} will no longer appear on Live Surveillance or Person Analytics.`,
    });
  };

  // Single Delete Execution
  const handleExecuteSingleDelete = (camera: AdoptedCamera) => {
    if (
      !window.confirm(
        `Delete camera "${camera.name}"? This action cannot be undone.`,
      )
    )
      return;
    deleteCamera.mutate(camera.id, {
      onSuccess: () => {
        if (detailsCamera?.id === camera.id) setDetailsCamera(null);
        setSelectedCameraIds((prev) => {
          const next = new Set(prev);
          next.delete(camera.id);
          return next;
        });
        addNotification({
          type: 'success',
          title: 'Camera deleted',
          message: `${camera.name} was removed.`,
        });
      },
    });
  };

  const openAdd = (defaults?: { name: string }) => {
    if (cameraDevices.length === 0) {
      addNotification({
        type: 'error',
        title: 'Add a device first',
        message:
          'Cameras are attached to a device. Add a device, then add cameras.',
      });
      return;
    }
    setAddDefaults(defaults ?? { name: '' });
    setAddOpen(true);
  };

  const handleToggleCameraJob = async (
    camera: AdoptedCamera,
    assignment?: DeviceCameraAssignmentDto,
  ) => {
    const targetDeviceId =
      cameraDevices.find((d) => d.companyDeviceId === camera.companyDeviceId)
        ?.deviceId || selectedDevice?.deviceId;

    if (!targetDeviceId) {
      addNotification({
        type: 'error',
        title: 'No device linked',
        message: 'Could not determine device ID for this camera.',
      });
      return;
    }

    setTogglingJobCameraId(camera.id);
    try {
      if (assignment) {
        const nextStatus =
          assignment.status === 'running' ? 'stopped' : 'running';
        await updateCameraAssignment.mutateAsync({
          assignmentId: assignment.model_assign_id,
          data: { status: nextStatus },
        });
        addNotification({
          type: 'success',
          title: nextStatus === 'running' ? 'AI job started' : 'AI job stopped',
          message: `${camera.name} job status set to ${nextStatus}.`,
        });
      } else {
        await createCameraAssignment.mutateAsync({
          deviceId: targetDeviceId,
          data: {
            camera_id: camera.id,
            confidence_threshold: 0.5,
            status: 'running',
            start_date: new Date().toISOString().slice(0, 10),
            end_date: null,
          },
        });
        addNotification({
          type: 'success',
          title: 'AI job started',
          message: `${camera.name} was assigned and started on device.`,
        });
      }
    } catch (error: any) {
      addNotification({
        type: 'error',
        title: 'Failed to update AI job',
        message:
          error?.response?.data?.detail ||
          error?.message ||
          'Could not change job status.',
      });
    } finally {
      setTogglingJobCameraId(null);
    }
  };

  const handleSave = (values: AddCameraInput) => {
    addCamera.mutate(values, {
      onSuccess: async (camera) => {
        let modelAssignedCount = 0;

        // Chain model assignments if any selected
        if (values.selectedModelIds.length > 0) {
          try {
            const { assignModelsToCamera } =
              await import('@/features/cameras/add/api/assign-models-to-camera');
            const result = await assignModelsToCamera(
              camera.id,
              values.selectedModelIds,
              values.companyDeviceId,
            );
            modelAssignedCount = result.succeeded.length;

            if (result.failed.length > 0 && result.succeeded.length > 0) {
              addNotification({
                type: 'success',
                title: 'Camera saved',
                message: `${camera.name} was added with ${result.succeeded.length} model(s) assigned.`,
              });
              addNotification({
                type: 'warning',
                title: 'Some models failed',
                message: result.failed.map((f) => f.error).join('; '),
              });
            } else if (result.failed.length > 0) {
              addNotification({
                type: 'warning',
                title: 'Camera saved with model warning',
                message: `${camera.name} was added, but model assignment failed: ${result.failed.map((f) => f.error).join('; ')}`,
              });
            } else {
              addNotification({
                type: 'success',
                title: 'Camera saved',
                message: `${camera.name} was added with ${result.succeeded.length} model(s) assigned.`,
              });
            }
          } catch (error: any) {
            addNotification({
              type: 'warning',
              title: 'Camera saved with model warning',
              message:
                error?.response?.data?.detail ||
                error?.message ||
                `${camera.name} was added, but model assignments could not be processed.`,
            });
          }
        } else {
          addNotification({
            type: 'success',
            title: 'Camera saved',
            message: `${camera.name} was added successfully.`,
          });
        }

        const targetDeviceId = cameraDevices.find(
          (d) => d.companyDeviceId === values.companyDeviceId,
        )?.deviceId;

        if (
          values.activateJobImmediately &&
          values.zoneId?.trim() &&
          modelAssignedCount > 0 &&
          targetDeviceId
        ) {
          try {
            await createCameraAssignment.mutateAsync({
              deviceId: targetDeviceId,
              data: {
                camera_id: camera.id,
                confidence_threshold: 0.5,
                status: 'running',
                start_date: new Date().toISOString().slice(0, 10),
                end_date: null,
              },
            });
            addNotification({
              type: 'success',
              title: 'AI job activated',
              message: `${camera.name} job started immediately on device.`,
            });
          } catch (error: any) {
            addNotification({
              type: 'warning',
              title: 'Job activation pending',
              message:
                error?.response?.data?.detail ||
                error?.message ||
                'Camera saved, but could not auto-activate device job.',
            });
          }
        }

        void queryClient.invalidateQueries({ queryKey: ['cameras'] });
        void queryClient.invalidateQueries({
          queryKey: ['devices', 'desired-jobs'],
        });
        setAddOpen(false);
      },
    });
  };

  const handleEditSave = async (values: EditCameraInput) => {
    if (!editCamera) return;

    try {
      const { updateCamera } =
        await import('@/features/cameras/adopted/api/update-camera');
      const { updateCameraStatus } =
        await import('@/features/cameras/adopted/api/update-camera-status');
      const { assignModelsToCamera } =
        await import('@/features/cameras/add/api/assign-models-to-camera');
      const { getCameraModelAssignments } =
        await import('@/features/cameras/adopted/api/get-camera-model-assignments');
      const { deleteCameraModelAssignment } =
        await import('@/features/cameras/adopted/api/delete-camera-model-assignment');

      const highStream =
        values.sources.find((s) => s.role === 'high' && s.url.trim()) ??
        values.sources.find((s) => s.role !== 'snapshot' && s.url.trim());

      await updateCamera({
        cameraId: editCamera.id,
        data: {
          camera_name: values.name,
          camera_type: values.cameraType,
          media_server_id: values.mediaServerId?.trim()
            ? values.mediaServerId.trim()
            : null,
          location: values.location,
          zone_id: values.zoneId?.trim() ? values.zoneId.trim() : null,
          department: values.department || null,
          camera_group: values.cameraGroup || null,
          latitude: values.latitude ?? null,
          longitude: values.longitude ?? null,
          rtsp_url: highStream?.url.trim() || null,
        },
      });

      if (
        values.cameraStatus !==
        (editCamera.cameraStatus || editCamera.status)?.toLowerCase()
      ) {
        await updateCameraStatus({
          cameraId: editCamera.id,
          cameraStatus: values.cameraStatus,
        });
      }

      // Handle model assignments diff (only active, non-deleted assignments)
      const rawExistingAssignments = await getCameraModelAssignments(
        editCamera.id,
      );
      const activeAssignments = rawExistingAssignments.filter(
        (a) => !a.is_deleted,
      );
      const existingModelIds = new Set(
        activeAssignments.map((a) => a.model_id),
      );
      const targetModelIds = new Set(values.selectedModelIds);

      const modelsToAssign = values.selectedModelIds.filter(
        (id) => !existingModelIds.has(id),
      );
      const assignmentsToDelete = activeAssignments.filter(
        (a) => !targetModelIds.has(a.model_id),
      );

      // Delete unchecked assignments first so replacing a model of the same model_type succeeds cleanly
      for (const assignment of assignmentsToDelete) {
        await deleteCameraModelAssignment(assignment.camera_model_assign_id);
      }

      if (modelsToAssign.length > 0) {
        const assignResult = await assignModelsToCamera(
          editCamera.id,
          modelsToAssign,
          values.companyDeviceId,
        );
        if (assignResult.failed.length > 0) {
          throw new Error(assignResult.failed.map((f) => f.error).join(', '));
        }
      }

      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      queryClient.invalidateQueries({ queryKey: ['adopted-cameras'] });
      queryClient.invalidateQueries({
        queryKey: ['camera-model-assignments', editCamera.id],
      });
      queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });

      addNotification({
        type: 'success',
        title: 'Camera updated',
        message: `${values.name} was successfully updated.`,
      });
      setEditCamera(null);
    } catch (error: any) {
      const detail =
        error?.response?.data?.detail ||
        error?.message ||
        'Could not update camera.';
      addNotification({
        type: 'error',
        title: 'Update failed',
        message: String(detail),
      });
    }
  };

  if (devicesQuery.isLoading || adoptedQuery.isLoading) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <CameraManagementHeader
          cameraCount={0}
          onlineCount={0}
          alertCount={0}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selectedDeviceId={selectedCompanyDeviceId}
          onDeviceChange={setSelectedCompanyDeviceId}
          devices={cameraDevices}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedRoom={selectedRoom}
          onRoomChange={setSelectedRoom}
          rooms={rooms}
          onAddCamera={() => openAdd()}
        />
        {viewMode === 'table' ? (
          <DeviceTableSkeleton rows={6} />
        ) : (
          <CameraGridSkeleton count={6} densityMode="comfortable" />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
      {/* ────────────────────────────────────────────────────────
          1. Camera Management Header with Dual View Toggle
          ──────────────────────────────────────────────────────── */}
      <CameraManagementHeader
        cameraCount={rawCameras.length}
        onlineCount={onlineCount}
        alertCount={alertCount}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        selectedDeviceId={selectedCompanyDeviceId}
        onDeviceChange={setSelectedCompanyDeviceId}
        devices={cameraDevices}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedRoom={selectedRoom}
        onRoomChange={setSelectedRoom}
        rooms={rooms}
        onAddCamera={() => openAdd()}
      />

      {/* ────────────────────────────────────────────────────────
          2. Camera Endpoints Display (Tabular View vs Camera Cards View)
          ──────────────────────────────────────────────────────── */}
      {filteredCameras.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-sm transition-colors duration-150 dark:border-white/10 dark:bg-[#111724]">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-[#182030] dark:text-slate-300">
            <Server
              className="size-7 text-slate-800 dark:text-slate-200"
              aria-hidden="true"
            />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            {selectedRoom
              ? `No cameras found in ${selectedRoom}`
              : searchQuery
                ? 'No matching cameras'
                : cameraDevices.length === 0
                  ? 'Add a Device First'
                  : 'No Cameras Configured'}
          </h3>
          <p className="mt-1 max-w-md text-xs font-medium text-slate-500 dark:text-slate-400">
            {selectedRoom || searchQuery
              ? 'Try changing your search or room filter criteria.'
              : 'Add network RTSP cameras or run a network scan to manage your devices.'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {selectedRoom || searchQuery ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedRoom('');
                  setSearchQuery('');
                }}
                className="border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-[#182030]"
              >
                Clear Filters
              </Button>
            ) : null}

            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={() => openAdd()}
              disabled={cameraDevices.length === 0}
              className="text-xs font-semibold"
            >
              <Plus className="mr-1 size-3.5" aria-hidden="true" />
              Add New Camera
            </Button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        /* Tabular View with Master & Row Checkboxes */
        <section aria-label="Tabular Camera View">
          <CameraTableView
            cameras={filteredCameras}
            mediaServers={mediaServers}
            assignmentsByCameraId={assignmentsByCameraId}
            togglingJobCameraId={togglingJobCameraId}
            onToggleCameraJob={handleToggleCameraJob}
            isCameraVisible={isCameraVisible}
            onToggleCameraVisibility={handleToggleCameraVisibility}
            selectedCameraIds={selectedCameraIds}
            onToggleSelectCamera={handleToggleSelectCamera}
            onToggleSelectAll={handleToggleSelectAll}
            onInfoCamera={handleOpenInfo}
            onEditCamera={handleOpenEdit}
            onDeleteCamera={handleExecuteSingleDelete}
            onAddCamera={() => openAdd()}
          />
        </section>
      ) : (
        /* Camera Cards View with Checkboxes and Quick Edit/Delete */
        <section aria-label="Camera Cards Grid View">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCameras.map((camera) => (
              <CameraManagementCard
                key={camera.id}
                camera={camera}
                isSelected={selectedCameraIds.has(camera.id)}
                onToggleSelect={handleToggleSelectCamera}
                isCameraVisible={isCameraVisible(camera.id)}
                onToggleCameraVisibility={handleToggleCameraVisibility}
                onInfo={handleOpenInfo}
                onEdit={handleOpenEdit}
                onDelete={handleExecuteSingleDelete}
              />
            ))}
          </div>
        </section>
      )}

      {/* ────────────────────────────────────────────────────────
          3. Floating Multi-Select Batch Actions Bar
          ──────────────────────────────────────────────────────── */}
      {selectedCameraIds.size > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/95 px-5 py-3 text-white shadow-[0_12px_36px_-6px_rgba(0,0,0,0.4)] backdrop-blur-md duration-200 animate-in slide-in-from-bottom-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 font-mono text-[11px] font-bold text-slate-950 shadow-sm">
                {selectedCameraIds.size}
              </span>
              <span>
                camera{selectedCameraIds.size === 1 ? '' : 's'} selected
              </span>
            </div>

            <div className="h-4 w-px bg-slate-700" />

            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white active:scale-[0.96]"
            >
              {filteredCameras.every((c) => selectedCameraIds.has(c.id))
                ? 'Deselect All'
                : 'Select All'}
            </button>

            <button
              type="button"
              onClick={() => setSelectedCameraIds(new Set())}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white active:scale-[0.96]"
              title="Clear selection"
              aria-label="Clear selection"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setIsBatchDeleteDialogOpen(true)}
              className="ml-1 bg-red-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-transform hover:bg-red-500 active:scale-[0.96]"
            >
              <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
              Delete Selected ({selectedCameraIds.size})
            </Button>
          </div>
        </div>
      ) : null}

      {/* ────────────────────────────────────────────────────────
          4. Network Discovery Section
          ──────────────────────────────────────────────────────── */}
      <section className="pt-2">
        <DiscoverCameras
          devices={scanner.devices}
          showHidden={scanner.showHidden}
          onShowHiddenChange={scanner.setShowHidden}
          scanLabel={scanner.scanLabel}
          scanPercent={scanner.scanPercent}
          foundCount={scanner.foundCount}
          elapsed={formatElapsed(scanner.elapsedSec)}
          ipRange={scanner.ipRange}
          isScanning={scanner.isScanning}
          onScan={scanner.startScan}
          onConnect={scanner.setConnectDevice}
          onToggleHidden={scanner.toggleHidden}
        />
      </section>

      {/* ────────────────────────────────────────────────────────
          5. Dialogs, Modals, and Drawers
          ──────────────────────────────────────────────────────── */}

      {/* Multi-Select Batch Delete Confirmation Dialog */}
      <BatchDeleteDialog
        open={isBatchDeleteDialogOpen}
        cameras={selectedCamerasList}
        onClose={() => setIsBatchDeleteDialogOpen(false)}
        onConfirm={handleExecuteBatchDelete}
        isDeleting={isBatchDeleting}
      />

      {/* Camera Details Drawer (Info Mode) */}
      <CameraDetailsDrawer
        camera={detailsCamera}
        open={Boolean(detailsCamera)}
        assignment={
          detailsCamera
            ? assignmentsByCameraId.get(detailsCamera.id)
            : undefined
        }
        isTogglingJob={
          Boolean(detailsCamera) && togglingJobCameraId === detailsCamera?.id
        }
        onToggleJob={handleToggleCameraJob}
        onClose={() => setDetailsCamera(null)}
        onDeleted={() => {
          setDetailsCamera(null);
          setSelectedCameraIds((prev) => {
            const next = new Set(prev);
            if (detailsCamera) next.delete(detailsCamera.id);
            return next;
          });
        }}
      />

      {/* Edit Camera Dialog */}
      <EditCameraDialog
        open={Boolean(editCamera)}
        camera={editCamera}
        devices={cameraDevices}
        onClose={() => setEditCamera(null)}
        onSave={handleEditSave}
      />

      {/* Connect Discovered Camera Form */}
      <ConnectCameraForm
        open={Boolean(scanner.connectDevice)}
        deviceId={scanner.connectDevice?.id ?? ''}
        deviceName={scanner.connectDevice?.name ?? ''}
        onCancel={() => scanner.setConnectDevice(null)}
        onContinue={() => {
          if (!scanner.connectDevice) return;
          const next = { name: scanner.connectDevice.name };
          scanner.setConnectDevice(null);
          openAdd(next);
        }}
      />

      {/* Add Camera Dialog */}
      <AddCameraDialog
        open={addOpen}
        initialName={addDefaults.name}
        initialCompanyDeviceId={selectedCompanyDeviceId}
        devices={cameraDevices}
        onClose={() => setAddOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
};
