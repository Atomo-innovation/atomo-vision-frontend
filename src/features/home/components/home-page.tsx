import { Plus, Server } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { CameraGridSkeleton } from '@/components/ui/skeleton';
import { paths } from '@/config/paths';
import { useCameraDevices } from '@/features/cameras/add/api/get-camera-devices';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { CameraCardGrid } from '@/features/cameras/adopted/components/camera-card-grid';
import { CameraDetailsDrawer } from '@/features/cameras/adopted/components/camera-details-drawer';
import {
  CameraUIHeader,
  type CameraDensityMode,
} from '@/features/cameras/components/camera-ui-header';
import { CameraUIRoomFilter } from '@/features/cameras/components/camera-ui-room-filter';
import { SnapshotGalleryModal } from '@/features/cameras/components/snapshot-gallery-modal';
import { CameraUILiveModal } from '@/features/cameras/live/components/camera-ui-live-modal';
import { CameraMatrixGrid } from '@/features/cameras/matrix/components/camera-matrix-grid';
import { useRecentEvents } from '@/features/home/api/get-recent-events';
import { RecentEvents } from '@/features/home/components/recent-events';
import { useCameraVisibility } from '@/hooks/use-camera-visibility';
import { useDebounce } from '@/hooks/use-debounce';
import { useLocalStorage } from '@/hooks/use-local-storage';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const devicesQuery = useCameraDevices();
  const cameraDevices = useMemo(
    () => devicesQuery.data ?? [],
    [devicesQuery.data],
  );

  const [selectedCompanyDeviceIdState, setSelectedCompanyDeviceIdState] = useState('');
  const selectedCompanyDeviceId = selectedCompanyDeviceIdState || cameraDevices[0]?.companyDeviceId || '';

  const adoptedQuery = useAdoptedCameras({
    companyDeviceId: selectedCompanyDeviceId || undefined,
    queryConfig: { enabled: Boolean(selectedCompanyDeviceId) },
  });

  const { isCameraVisible } = useCameraVisibility();
  const allAdoptedCameras = useMemo(
    () => adoptedQuery.data ?? [],
    [adoptedQuery.data],
  );
  const rawCameras = useMemo(
    () => allAdoptedCameras.filter((cam) => isCameraVisible(cam.id)),
    [allAdoptedCameras, isCameraVisible],
  );
  const allHiddenByUser =
    allAdoptedCameras.length > 0 && rawCameras.length === 0;

  // Local UI and Filtering State
  const [selectedRoom, setSelectedRoom] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [densityMode, setDensityMode] = useLocalStorage<CameraDensityMode>(
    'atomo_home_camera_density',
    'comfortable',
  );
  const [isGlobalMuted, setIsGlobalMuted] = useState(true);
  const [isSnapshotGalleryOpen, setIsSnapshotGalleryOpen] = useState(false);

  // Dialog & Drawer Targets
  const [selectedIdState, setSelectedIdState] = useState<string | null>(null);
  const selectedId = selectedIdState || rawCameras[0]?.id || null;

  const handleDeviceChange = useCallback((id: string) => {
    setSelectedCompanyDeviceIdState(id);
    setSelectedIdState(null);
  }, []);

  const [detailsCamera, setDetailsCamera] = useState<AdoptedCamera | null>(
    null,
  );
  const [liveModalCamera, setLiveModalCamera] = useState<AdoptedCamera | null>(
    null,
  );

  const effectiveSelectedRoom = useMemo(() => {
    if (!selectedRoom || selectedRoom === 'all') return '';
    const exists = rawCameras.some((cam) => {
      const camRoom = cam.room?.trim() || cam.zone?.trim() || 'General';
      return camRoom.toLowerCase() === selectedRoom.toLowerCase();
    });
    return exists ? selectedRoom : '';
  }, [rawCameras, selectedRoom]);

  // Filtered cameras based on room tabs and search query
  const filteredCameras = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    return rawCameras.filter((cam) => {
      // Room / Zone Filter
      if (effectiveSelectedRoom) {
        const camRoom = cam.room?.trim() || cam.zone?.trim() || 'General';
        if (camRoom.toLowerCase() !== effectiveSelectedRoom.toLowerCase()) {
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
        if (
          !matchName &&
          !matchRoom &&
          !matchZone &&
          !matchDept &&
          !matchMfr &&
          !matchModel
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rawCameras, effectiveSelectedRoom, debouncedSearchQuery]);

  // Counts for top status pill always reflect all adopted cameras (even when feeds are hidden for privacy)
  const onlineCount = useMemo(
    () => allAdoptedCameras.filter((c) => c.status === 'Online').length,
    [allAdoptedCameras],
  );
  const alertCount = useMemo(
    () => allAdoptedCameras.filter((c) => c.status === 'Error').length,
    [allAdoptedCameras],
  );

  const handleAddCameraRedirect = useCallback(() => {
    navigate(paths.app.cameras.getHref());
  }, [navigate]);

  const handleToggleGlobalMute = useCallback(() => {
    setIsGlobalMuted((prev) => !prev);
  }, []);

  const handleOpenSnapshotGallery = useCallback(() => {
    setIsSnapshotGalleryOpen(true);
  }, []);

  const handleCloseSnapshotGallery = useCallback(() => {
    setIsSnapshotGalleryOpen(false);
  }, []);

  const handleScanNetwork = useCallback(() => {
    navigate(paths.app.cameras.getHref());
  }, [navigate]);

  const handleSwitchToAllDevices = useCallback(() => {
    setSelectedRoom('');
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedRoom('');
    setSearchQuery('');
  }, []);

  const handleDeleteCamera = useCallback(
    (cam: AdoptedCamera) => {
      addNotification({
        type: 'info',
        title: 'Manage in Cameras tab',
        message: `Navigate to Cameras tab to modify or delete ${cam.name}.`,
      });
    },
    [addNotification],
  );

  const handleCloseLiveModal = useCallback(() => {
    setLiveModalCamera(null);
  }, []);

  const handleCloseDetailsDrawer = useCallback(() => {
    setDetailsCamera(null);
  }, []);

  if (devicesQuery.isLoading || adoptedQuery.isLoading) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <CameraUIHeader
          cameraCount={0}
          onlineCount={0}
          alertCount={0}
          densityMode={densityMode}
          onDensityModeChange={setDensityMode}
          isGlobalMuted={isGlobalMuted}
          onToggleGlobalMute={handleToggleGlobalMute}
          onOpenSnapshotGallery={handleOpenSnapshotGallery}
          onAddCamera={handleAddCameraRedirect}
          onScanNetwork={handleScanNetwork}
          selectedDeviceId={selectedCompanyDeviceId}
          onDeviceChange={handleDeviceChange}
          devices={cameraDevices}
        />
        <section aria-label="Loading Camera Feeds">
          <CameraGridSkeleton
            count={6}
            densityMode={densityMode === 'matrix' ? 'compact' : densityMode}
          />
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
      {/* ────────────────────────────────────────────────────────
          1. CameraUI Top Command Header
          ──────────────────────────────────────────────────────── */}
      <CameraUIHeader
        cameraCount={allAdoptedCameras.length}
        onlineCount={onlineCount}
        alertCount={alertCount}
        densityMode={densityMode}
        onDensityModeChange={setDensityMode}
        isGlobalMuted={isGlobalMuted}
        onToggleGlobalMute={handleToggleGlobalMute}
        onOpenSnapshotGallery={handleOpenSnapshotGallery}
        onAddCamera={handleAddCameraRedirect}
        onScanNetwork={handleScanNetwork}
        selectedDeviceId={selectedCompanyDeviceId}
        onDeviceChange={handleDeviceChange}
        devices={cameraDevices}
      />

      {/* ────────────────────────────────────────────────────────
          2. CameraUI Room / Zone Horizontal Filter Strip
          ──────────────────────────────────────────────────────── */}
      <CameraUIRoomFilter
        cameras={rawCameras}
        selectedRoom={effectiveSelectedRoom}
        onSelectRoom={setSelectedRoom}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* ────────────────────────────────────────────────────────
          3. Main Surveillance Feed Display (Comfortable / Compact / Matrix Wall)
          ──────────────────────────────────────────────────────── */}
      {allHiddenByUser ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-sm transition-colors duration-150 dark:border-white/10 dark:bg-[#111724]">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-[#182030] dark:text-slate-300">
            <Server
              className="size-7 text-slate-800 dark:text-slate-200"
              aria-hidden="true"
            />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            All Cameras Hidden from Live Surveillance
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Every camera feed is currently hidden for privacy. Status counts in
            the header still include all cameras. Turn on the Visibility toggle
            on the Cameras page to show feeds here.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={handleAddCameraRedirect}
              className="text-xs font-semibold"
            >
              Manage in Cameras
            </Button>
          </div>
        </div>
      ) : densityMode === 'matrix' ? (
        <section aria-label="Surveillance Matrix View">
          <CameraMatrixGrid
            cameras={filteredCameras}
            onOpenDetails={setDetailsCamera}
            onOpenLiveDialog={setLiveModalCamera}
            emptyStateLabel={
              effectiveSelectedRoom
                ? `No active cameras found in ${effectiveSelectedRoom}`
                : 'No cameras available for surveillance matrix'
            }
            onSwitchToAllDevices={handleSwitchToAllDevices}
            onManageCameras={handleAddCameraRedirect}
          />
        </section>
      ) : filteredCameras.length === 0 ? (
        /* Contextual Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-sm transition-colors duration-150 dark:border-white/10 dark:bg-[#111724]">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-[#182030] dark:text-slate-300">
            <Server
              className="size-7 text-slate-800 dark:text-slate-200"
              aria-hidden="true"
            />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            {effectiveSelectedRoom
              ? `No active feeds in ${effectiveSelectedRoom}`
              : cameraDevices.length === 0
                ? 'Add a Device First'
                : 'No Cameras Configured'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {effectiveSelectedRoom
              ? `There are no video feeds assigned to the room "${effectiveSelectedRoom}". You can clear the filter or assign new cameras to this room.`
              : 'Add network RTSP cameras or run a network scan to populate the surveillance dashboard.'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {effectiveSelectedRoom || searchQuery ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
                className="border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-[#182030]"
              >
                View All Cameras
              </Button>
            ) : null}

            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={handleAddCameraRedirect}
              className="text-xs font-semibold"
            >
              <Plus className="mr-1 size-3.5" aria-hidden="true" />
              Add New Camera
            </Button>
          </div>
        </div>
      ) : (
        <section aria-label="Camera Streams Grid">
          <CameraCardGrid
            cameras={filteredCameras}
            selectedId={selectedId}
            density={densityMode}
            isGlobalMuted={isGlobalMuted}
            groupBy="none"
            onSelect={setSelectedIdState}
            onOpenDetails={setDetailsCamera}
            onOpenCamera={setLiveModalCamera}
            onDelete={handleDeleteCamera}
          />
        </section>
      )}

      {/* ────────────────────────────────────────────────────────
          5. Dialogs, Modals, and Drawers
          ──────────────────────────────────────────────────────── */}

      {/* CameraUI Full-Bleed Live View & PTZ Modal */}
      <CameraUILiveModal
        camera={liveModalCamera}
        open={Boolean(liveModalCamera)}
        onClose={handleCloseLiveModal}
        onSwitchCamera={setLiveModalCamera}
        allCameras={rawCameras}
      />

      {/* Forensic Snapshot Gallery Modal */}
      <SnapshotGalleryModal
        open={isSnapshotGalleryOpen}
        onClose={handleCloseSnapshotGallery}
      />

      {/* Camera Details Drawer */}
      <CameraDetailsDrawer
        camera={detailsCamera}
        open={Boolean(detailsCamera)}
        onClose={handleCloseDetailsDrawer}
        onDeleted={handleCloseDetailsDrawer}
      />
    </div>
  );
};
