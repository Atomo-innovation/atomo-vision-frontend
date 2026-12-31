import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { BatchDeleteDialog } from '@/features/cameras/adopted/components/batch-delete-dialog';
import { CameraTableView } from '@/features/cameras/adopted/components/camera-table-view';
import { CameraFilterBar } from '@/features/cameras/common/components/camera-filter-bar';
import { CameraManagementHeader } from '@/features/cameras/components/camera-management-header';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { CameraMatrixGrid } from '@/features/cameras/matrix/components/camera-matrix-grid';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const renderWithQuery = (ui: React.ReactElement) => {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
};

const mockCameras: AdoptedCamera[] = [
  {
    id: 'cam-1',
    name: 'Front Gate Camera',
    status: 'Online',
    cameraStatus: 'online',
    companyDeviceId: 'dev-1',
    cameraType: 'RTSP',
    manufacturer: 'TP-Link',
    model: '1080p',
    room: 'Entrance',
    location: 'Building A',
    zone: 'Exterior',
    department: 'Security',
    cameraGroup: 'Gate-Group',
    provider: 'RTSP',
    lastSeen: 'just now',
    rtspUrl: 'rtsp://192.168.1.100/live',
  },
  {
    id: 'cam-2',
    name: 'Warehouse North',
    status: 'Connecting',
    cameraStatus: 'connecting',
    companyDeviceId: 'dev-1',
    cameraType: 'RTSP',
    manufacturer: 'Hikvision',
    model: '4K',
    room: 'Loading Dock',
    location: 'Building B',
    zone: 'Warehouse',
    department: 'Logistics',
    cameraGroup: 'Storage-Group',
    provider: 'RTSP',
    lastSeen: '2m ago',
    rtspUrl: 'rtsp://192.168.1.101/live',
  },
  {
    id: 'cam-3',
    name: 'Server Room Vault',
    status: 'Error',
    cameraStatus: 'disconnected',
    companyDeviceId: 'dev-1',
    cameraType: 'RTSP',
    manufacturer: 'Dahua',
    model: '720p',
    room: 'Server Room',
    location: 'Basement',
    zone: 'Secure',
    department: 'IT',
    cameraGroup: 'Data-Group',
    provider: 'RTSP',
    lastSeen: '1h ago',
    errorMessage: 'RTSP connection refused',
  },
];

describe('Option B: Monitoring Hub & Surveillance Matrix Tests', () => {
  describe('CameraFilterBar', () => {
    it('renders search bar and status pill counts accurately', () => {
      const onSearchChange = vi.fn();
      const onStatusFilterChange = vi.fn();
      const onGroupByChange = vi.fn();
      const onViewModeChange = vi.fn();

      render(
        <CameraFilterBar
          searchQuery=""
          onSearchChange={onSearchChange}
          statusFilter="All"
          onStatusFilterChange={onStatusFilterChange}
          groupBy="none"
          onGroupByChange={onGroupByChange}
          viewMode="grid"
          onViewModeChange={onViewModeChange}
          counts={{ all: 3, online: 1, connecting: 1, error: 1 }}
          totalFiltered={3}
        />,
      );

      expect(
        screen.getByPlaceholderText(/search by name/i),
      ).toBeInTheDocument();
      expect(screen.getByText('Online')).toBeInTheDocument();
      expect(screen.getByText('Offline / Error')).toBeInTheDocument();
      expect(screen.getAllByText('3').length).toBeGreaterThanOrEqual(1);
    });

    it('triggers view mode switch between Cards and Table', () => {
      const onViewModeChange = vi.fn();

      render(
        <CameraFilterBar
          searchQuery=""
          onSearchChange={vi.fn()}
          statusFilter="All"
          onStatusFilterChange={vi.fn()}
          groupBy="none"
          onGroupByChange={vi.fn()}
          viewMode="grid"
          onViewModeChange={onViewModeChange}
          counts={{ all: 3, online: 1, connecting: 1, error: 1 }}
          totalFiltered={3}
        />,
      );

      const tableButton = screen.getByTitle(/dense table view/i);
      fireEvent.click(tableButton);
      expect(onViewModeChange).toHaveBeenCalledWith('table');
    });
  });

  describe('CameraTableView & Multi-Select Checkboxes', () => {
    it('renders table headers and allows toggling camera selection', () => {
      const onToggleSelectCamera = vi.fn();
      const onToggleSelectAll = vi.fn();
      const onEditCamera = vi.fn();
      const onDeleteCamera = vi.fn();

      render(
        <CameraTableView
          cameras={mockCameras}
          selectedCameraIds={new Set(['cam-1'])}
          onToggleSelectCamera={onToggleSelectCamera}
          onToggleSelectAll={onToggleSelectAll}
          onInfoCamera={vi.fn()}
          onEditCamera={onEditCamera}
          onDeleteCamera={onDeleteCamera}
        />,
      );

      expect(screen.getByText('Front Gate Camera')).toBeInTheDocument();
      expect(screen.getByText('Warehouse North')).toBeInTheDocument();
      expect(screen.getByText('Server Room Vault')).toBeInTheDocument();

      // Check master checkbox
      const masterCheckbox = screen.getByLabelText(
        /select all cameras in table/i,
      );
      fireEvent.click(masterCheckbox);
      expect(onToggleSelectAll).toHaveBeenCalled();

      // Check row checkbox
      const rowCheckbox = screen.getByLabelText(
        /select camera warehouse north/i,
      );
      fireEvent.click(rowCheckbox);
      expect(onToggleSelectCamera).toHaveBeenCalledWith('cam-2');
    });

    it('renders visibility toggle switch and invokes callback on click', () => {
      const onToggleCameraVisibility = vi.fn();

      render(
        <CameraTableView
          cameras={mockCameras}
          selectedCameraIds={new Set()}
          onToggleSelectCamera={vi.fn()}
          onToggleSelectAll={vi.fn()}
          onToggleCameraVisibility={onToggleCameraVisibility}
          isCameraVisible={(id) => id !== 'cam-2'}
          onInfoCamera={vi.fn()}
          onEditCamera={vi.fn()}
          onDeleteCamera={vi.fn()}
        />,
      );

      expect(screen.getByText('Visibility')).toBeInTheDocument();

      const cam1Switch = screen.getByRole('switch', {
        name: 'Show Front Gate Camera on Live Surveillance and Person Analytics',
      });
      const cam2Switch = screen.getByRole('switch', {
        name: 'Show Warehouse North on Live Surveillance and Person Analytics',
      });

      expect(cam1Switch).toBeChecked();
      expect(cam2Switch).not.toBeChecked();

      fireEvent.click(cam2Switch);
      expect(onToggleCameraVisibility).toHaveBeenCalledWith(mockCameras[1]);
    });
  });

  describe('BatchDeleteDialog', () => {
    it('renders selected cameras list and confirms deletion', () => {
      const onConfirm = vi.fn();
      const onClose = vi.fn();

      render(
        <BatchDeleteDialog
          open={true}
          cameras={[mockCameras[0], mockCameras[1]]}
          onClose={onClose}
          onConfirm={onConfirm}
        />,
      );

      expect(
        screen.getByText(/delete 2 selected cameras/i),
      ).toBeInTheDocument();
      expect(screen.getByText('Front Gate Camera')).toBeInTheDocument();
      expect(screen.getByText('Warehouse North')).toBeInTheDocument();

      const confirmBtn = screen.getByText(/confirm deletion \(2\)/i);
      fireEvent.click(confirmBtn);
      expect(onConfirm).toHaveBeenCalled();
    });
  });

  describe('CameraManagementHeader', () => {
    it('renders view mode switcher and triggers mode changes', () => {
      const onViewModeChange = vi.fn();

      render(
        <CameraManagementHeader
          cameraCount={3}
          onlineCount={2}
          alertCount={1}
          viewMode="cards"
          onViewModeChange={onViewModeChange}
          selectedDeviceId="dev-1"
          onDeviceChange={vi.fn()}
          devices={[{ companyDeviceId: 'dev-1', name: 'NVR Gateway' }]}
          searchQuery=""
          onSearchChange={vi.fn()}
          selectedRoom=""
          onRoomChange={vi.fn()}
          rooms={['Entrance', 'Warehouse']}
          onAddCamera={vi.fn()}
        />,
      );

      expect(screen.getByText('Camera Management')).toBeInTheDocument();
      const tableViewBtn = screen.getByLabelText('Tabular View (Data Table)');
      fireEvent.click(tableViewBtn);
      expect(onViewModeChange).toHaveBeenCalledWith('table');
    });
  });

  describe('StreamPlayer', () => {
    it('renders stream player with status badge and digital PTZ capabilities', () => {
      renderWithQuery(
        <StreamPlayer
          camera={mockCameras[0]}
          quality="High"
          protocol="WebRTC"
          showControls={true}
          showTelemetryHUD={true}
        />,
      );

      // The status badge text depends on stream lifecycle timing in jsdom
      // (CONNECTING, LIVE, OFFLINE, etc.) — assert any valid badge is present
      const statusBadge = screen.getByText(
        /CONNECTING|LIVE|OFFLINE|STALLED|SUB-STREAM|GATEWAY/,
      );
      expect(statusBadge).toBeInTheDocument();
      expect(screen.getByText('Front Gate Camera')).toBeInTheDocument();
      expect(screen.getByTitle(/capture snapshot/i)).toBeInTheDocument();
    });
  });

  describe('CameraMatrixGrid', () => {
    it('renders surveillance matrix layout switcher (1x1, 2x2, 3x3, Auto)', () => {
      renderWithQuery(
        <CameraMatrixGrid
          cameras={mockCameras}
          onOpenDetails={vi.fn()}
          onOpenLiveDialog={vi.fn()}
        />,
      );

      expect(screen.getByText(/surveillance matrix/i)).toBeInTheDocument();
      expect(screen.getByTitle('1x1 Single Focus')).toBeInTheDocument();
      expect(screen.getByTitle('2x2 Quad View')).toBeInTheDocument();
      expect(screen.getByTitle('3x3 9-Grid Wall')).toBeInTheDocument();
      expect(screen.getByText('Guard Tour')).toBeInTheDocument();
    });
  });
});
