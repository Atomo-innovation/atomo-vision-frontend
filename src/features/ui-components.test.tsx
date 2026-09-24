import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { CameraUIRoomFilter } from '@/features/cameras/components/camera-ui-room-filter';
import {
  AdoptedDevices,
  type AdoptedDevice,
} from '@/features/devices/adopted/components/adopted-devices';
import { RecentEvents } from '@/features/home/components/recent-events';
import {
  SettingsPage,
  type SettingsSection,
} from '@/features/settings/components/settings-page';

describe('Webapp Testing: UI/UX Pro Max Components Suite', () => {
  describe('RecentEvents Component', () => {
    it('renders empty state when no events exist', () => {
      render(<RecentEvents events={[]} isLoading={false} />);
      expect(
        screen.getByText(/no recent events recorded/i),
      ).toBeInTheDocument();
      expect(screen.getByText('0 Events')).toBeInTheDocument();
    });

    it('renders event list with icons, labels, and timestamps', () => {
      const mockEvents = [
        {
          id: 'ev-1',
          cameraId: 'cam-1',
          cameraName: 'Gate Camera',
          time: '14:23:05',
          label: 'Person Detected',
          kind: 'Person' as const,
        },
        {
          id: 'ev-2',
          cameraId: 'cam-2',
          cameraName: 'Driveway Camera',
          time: '14:22:10',
          label: 'Vehicle in Zone',
          kind: 'Motion' as const,
        },
      ];

      render(<RecentEvents events={mockEvents} isLoading={false} />);
      expect(screen.getByText('Person Detected')).toBeInTheDocument();
      expect(screen.getByText('Vehicle in Zone')).toBeInTheDocument();
      expect(screen.getByText(/Gate Camera ·/)).toBeInTheDocument();
      expect(screen.getByText('14:23:05')).toBeInTheDocument();
      expect(screen.getByText('2 Events')).toBeInTheDocument();
    });
  });

  describe('CameraUIRoomFilter Component', () => {
    const mockCameras: AdoptedCamera[] = [
      {
        id: 'cam-1',
        name: 'Front Gate',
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
      },
      {
        id: 'cam-2',
        name: 'Warehouse Bay 1',
        status: 'Online',
        cameraStatus: 'online',
        companyDeviceId: 'dev-1',
        cameraType: 'RTSP',
        manufacturer: 'Hikvision',
        model: '4K',
        room: 'Warehouse',
        location: 'Building B',
        zone: 'Interior',
        department: 'Logistics',
        cameraGroup: 'Storage-Group',
        provider: 'RTSP',
        lastSeen: 'just now',
      },
    ];

    it('renders room filter pills and triggers onSelectRoom', async () => {
      const user = userEvent.setup();
      const onSelectRoom = vi.fn();
      const onSearchChange = vi.fn();

      render(
        <CameraUIRoomFilter
          cameras={mockCameras}
          selectedRoom=""
          onSelectRoom={onSelectRoom}
          searchQuery=""
          onSearchChange={onSearchChange}
        />,
      );

      // Verify "All Cameras" pill is present
      const allRoomsBtn = screen.getByRole('button', { name: /all cameras/i });
      expect(allRoomsBtn).toBeInTheDocument();

      // Click Entrance room pill
      const entranceBtn = screen.getByRole('button', { name: /entrance/i });
      expect(entranceBtn).toBeInTheDocument();
      await user.click(entranceBtn);
      expect(onSelectRoom).toHaveBeenCalledWith('Entrance');

      // Search input interaction
      const searchInput = screen.getByPlaceholderText(/filter feeds/i);
      await user.type(searchInput, 'Gate');
      expect(onSearchChange).toHaveBeenCalled();
    });
  });

  describe('SettingsPage Component', () => {
    it('switches tabs and renders active section content', async () => {
      const user = userEvent.setup();
      const mockSections: SettingsSection[] = [
        {
          id: 'general',
          label: 'General Config',
          content: <div>General Configuration Panel Content</div>,
        },
        {
          id: 'security',
          label: 'Security & Auth',
          content: <div>Security and Authentication Panel Content</div>,
        },
      ];

      render(<SettingsPage sections={mockSections} />);

      expect(
        screen.getByText('General Configuration Panel Content'),
      ).toBeInTheDocument();

      // Click Security tab
      const securityTab = screen.getByRole('button', {
        name: /security & auth/i,
      });
      await user.click(securityTab);

      expect(
        screen.getByText('Security and Authentication Panel Content'),
      ).toBeInTheDocument();
    });
  });

  describe('AdoptedDevices Component', () => {
    const mockDevices: AdoptedDevice[] = [
      {
        id: 'dev-1',
        companyId: 'comp-1',
        branchId: 'branch-1',
        companyDeviceId: 'cdev-1',
        name: 'Main Edge Node',
        ip: '192.168.1.50',
        dnsName: 'edge-main.local',
        deviceRole: 'standalone',
        status: 'Active',
        approvalStatus: 'approved',
        serialNo: 'SN-987654',
        macId: '00:1A:2B:3C:4D:5E',
        manufacturingDate: '2025-01-01',
        createdAt: '2026-01-01',
        createdBy: 'admin',
        updatedAt: '2026-01-01',
        updatedBy: 'admin',
        isSystemRecord: false,
        isDeleted: false,
      },
    ];

    it('renders device rows with IP, MAC, and triggers action callbacks', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const onOpenDetails = vi.fn();
      const onOpenDevice = vi.fn();
      const onAdd = vi.fn();
      const onDelete = vi.fn();

      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      });

      render(
        <QueryClientProvider client={queryClient}>
          <AdoptedDevices
            devices={mockDevices}
            selectedId={null}
            onSelect={onSelect}
            onOpenDetails={onOpenDetails}
            onOpenDevice={onOpenDevice}
            onAdd={onAdd}
            onDelete={onDelete}
          />
        </QueryClientProvider>,
      );

      expect(screen.getByText('Main Edge Node')).toBeInTheDocument();
      expect(screen.getByText('192.168.1.50')).toBeInTheDocument();
      expect(screen.getByText('00:1A:2B:3C:4D:5E')).toBeInTheDocument();
      expect(screen.getByText('Active')).toBeInTheDocument();

      // Click Add Device button
      const addBtn = screen.getByRole('button', { name: /\+ add device/i });
      await user.click(addBtn);
      expect(onAdd).toHaveBeenCalledTimes(1);

      // Click View Device icon button
      const viewBtn = screen.getByRole('button', {
        name: /view main edge node/i,
      });
      await user.click(viewBtn);
      expect(onOpenDevice).toHaveBeenCalledWith(mockDevices[0]);
    });
  });
});
