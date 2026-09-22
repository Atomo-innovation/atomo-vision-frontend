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
import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';
import { CameraUILiveModal } from '@/features/cameras/live/components/camera-ui-live-modal';
import { CameraMatrixGrid } from '@/features/cameras/matrix/components/camera-matrix-grid';
import { useRecentEvents } from '@/features/home/api/get-recent-events';
import { RecentEvents } from '@/features/home/components/recent-events';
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

  const [selectedCompanyDeviceId, setSelectedCompanyDeviceId] = useState('');
  const adoptedQuery = useAdoptedCameras({
    companyDeviceId: selectedCompanyDeviceId || undefined,
    queryConfig: { enabled: Boolean(selectedCompanyDeviceId) },
  });
  const eventsQuery = useRecentEvents();

  const rawCameras = useMemo(
    () => adoptedQuery.data ?? [],
    [adoptedQuery.data],
  );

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsCamera, setDetailsCamera] = useState<AdoptedCamera | null>(
    null,
  );
  const [liveModalCamera, setLiveModalCamera] = useState<AdoptedCamera | null>(
    null,
  );

  // Auto-select first device
  useEffect(() => {
    if (selectedCompanyDeviceId) return;
    const firstDeviceId = cameraDevices[0]?.companyDeviceId;
    if (firstDeviceId) {
      setSelectedCompanyDeviceId(firstDeviceId);
    }
  }, [cameraDevices, selectedCompanyDeviceId]);

  useEffect(() => {
    setSelectedId(null);
  }, [selectedCompanyDeviceId]);

  useEffect(() => {
    const firstCameraId = rawCameras[0]?.id;
    if (!selectedId && firstCameraId) {
      setSelectedId(firstCameraId);
    }
  }, [rawCameras, selectedId]);

  // Filtered cameras based on room tabs and search query
  const filteredCameras = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    return rawCameras.filter((cam) => {
      // Room / Zone Filter
      if (selectedRoom && selectedRoom !== 'all') {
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
  }, [rawCameras, selectedRoom, debouncedSearchQuery]);

  // Counts for top status pill
  const onlineCount = useMemo(
    () => rawCameras.filter((c) => c.status === 'Online').length,
    [rawCameras],
  );
  const alertCount = useMemo(
    () => rawCameras.filter((c) => c.status === 'Error').length,
    [rawCameras],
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
          onDeviceChange={setSelectedCompanyDeviceId}
          devices={cameraDevices}
        />
        <section aria-label="Loading Camera Feeds">
          <CameraGridSkeleton
            count={6}
            densityMode={densityMode === 'matrix' ? 'compact' : densityMode}
          />
        </section>
        <section aria-label="Recent Intelligence Events">
          <RecentEvents events={[]} isLoading={true} />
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
        cameraCount={rawCameras.length}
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
        onDeviceChange={setSelectedCompanyDeviceId}
        devices={cameraDevices}
      />

      {/* ────────────────────────────────────────────────────────
          2. CameraUI Room / Zone Horizontal Filter Strip
          ──────────────────────────────────────────────────────── */}
      <CameraUIRoomFilter
        cameras={rawCameras}
        selectedRoom={selectedRoom}
        onSelectRoom={setSelectedRoom}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* ────────────────────────────────────────────────────────
          3. Main Surveillance Feed Display (Comfortable / Compact / Matrix Wall)
          ──────────────────────────────────────────────────────── */}
      {densityMode === 'matrix' ? (
        <section aria-label="Surveillance Matrix View">
          <CameraMatrixGrid
            cameras={filteredCameras}
            onOpenDetails={setDetailsCamera}
            onOpenLiveDialog={setLiveModalCamera}
            emptyStateLabel={
              selectedRoom
                ? `No active cameras found in ${selectedRoom}`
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
            {selectedRoom
              ? `No active feeds in ${selectedRoom}`
              : cameraDevices.length === 0
                ? 'Add a Device First'
                : 'No Cameras Configured'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {selectedRoom
              ? `There are no video feeds assigned to the room "${selectedRoom}". You can clear the filter or assign new cameras to this room.`
              : 'Add network RTSP cameras or run a network scan to populate the surveillance dashboard.'}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {selectedRoom || searchQuery ? (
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
            onSelect={setSelectedId}
            onOpenDetails={setDetailsCamera}
            onOpenCamera={setLiveModalCamera}
            onDelete={handleDeleteCamera}
          />
        </section>
      )}

      {/* ────────────────────────────────────────────────────────
          4. Security Intelligence & Recent Events Feed
          ──────────────────────────────────────────────────────── */}
      <section aria-label="Recent Intelligence Events">
        <RecentEvents
          events={eventsQuery.data ?? []}
          isLoading={eventsQuery.isLoading}
        />
      </section>

      {/* ────────────────────────────────────────────────────────
          4b. Historical Detection Events (REST)
          ──────────────────────────────────────────────────────── */}
      <section aria-label="Detection Event History">
        <DetectionEventHistory />
      </section>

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
