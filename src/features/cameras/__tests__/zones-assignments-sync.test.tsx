import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider, AnchoredToastProvider } from '@/components/ui/toast';
import { BranchZonesManager } from '@/components/zones/branch-zones-manager';
import { AddCameraForm } from '@/features/cameras/add/components/add-camera-form';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { EditCameraDialog } from '@/features/cameras/edit/components/edit-camera-dialog';
import type { AdoptedDevice } from '@/features/devices/adopted/components/adopted-devices';
import { DeviceDetailPage } from '@/features/devices/detail/components/device-detail-page';
import { server } from '@/testing/mocks/server';

const createTestClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

const renderWithProviders = (ui: React.ReactElement) => {
  const client = createTestClient();
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <AnchoredToastProvider>{ui}</AnchoredToastProvider>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

describe('Zones CRUD, Camera Zone Prefill, Model Sync & Device Assignments', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('lists, creates, renames, and deletes zones inside BranchZonesManager', async () => {
    let zones = [
      {
        zone_id: 'zone-1',
        name: 'Main Gate',
        branch_id: 'branch-1',
        company_id: 'comp-1',
      },
    ];

    server.use(
      http.get('*/companies/comp-1/branches/branch-1/zones', () =>
        HttpResponse.json(zones),
      ),
      http.post(
        '*/companies/comp-1/branches/branch-1/zones',
        async ({ request }) => {
          const body = (await request.json()) as { name: string };
          const created = {
            zone_id: 'zone-2',
            name: body.name,
            branch_id: 'branch-1',
            company_id: 'comp-1',
          };
          zones = [...zones, created];
          return HttpResponse.json(created, { status: 201 });
        },
      ),
      http.patch('*/zones/zone-1', async ({ request }) => {
        const body = (await request.json()) as { name: string };
        zones = zones.map((z) =>
          z.zone_id === 'zone-1' ? { ...z, name: body.name } : z,
        );
        return HttpResponse.json(zones[0]);
      }),
      http.delete('*/zones/zone-1', () => {
        const deleted = zones.find((z) => z.zone_id === 'zone-1');
        zones = zones.filter((z) => z.zone_id !== 'zone-1');
        return HttpResponse.json(deleted);
      }),
    );

    renderWithProviders(
      <BranchZonesManager companyId="comp-1" branchId="branch-1" />,
    );

    expect(await screen.findByText('Main Gate')).toBeInTheDocument();

    // Create zone
    fireEvent.change(screen.getByLabelText(/new zone name/i), {
      target: { value: 'Loading Dock' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add zone/i }));

    expect(await screen.findByText('Loading Dock')).toBeInTheDocument();

    // Rename zone-1
    fireEvent.click(screen.getByRole('button', { name: /rename main gate/i }));
    const renameInput = screen.getByLabelText(/rename zone main gate/i);
    fireEvent.change(renameInput, { target: { value: 'North Gate' } });
    fireEvent.click(
      screen.getByRole('button', { name: /save zone main gate/i }),
    );

    expect(await screen.findByText('North Gate')).toBeInTheDocument();

    // Delete zone-1
    fireEvent.click(screen.getByRole('button', { name: /delete north gate/i }));
    await waitFor(() => {
      expect(screen.queryByText('North Gate')).not.toBeInTheDocument();
    });
  });

  it('prefills camera.zoneId, filters deleted model assignments, and allows inline Create Zone in EditCameraDialog', async () => {
    const onSave = vi.fn();

    let zones = [
      {
        zone_id: 'zone-1',
        name: 'Lobby',
        branch_id: 'branch-1',
        company_id: 'comp-1',
      },
    ];

    server.use(
      http.get('*/models', () =>
        HttpResponse.json([
          {
            model_id: 'm-1',
            model_name: 'Person Detector',
            model_type: 'detection',
            confidence_threshold: 0.6,
            is_deleted: false,
          },
          {
            model_id: 'm-2',
            model_name: 'Vehicle Detector',
            model_type: 'vehicle',
            confidence_threshold: 0.7,
            is_deleted: false,
          },
        ]),
      ),
      http.get('*/media-servers', () => HttpResponse.json([])),
      http.get('*/cameras/cam-1/model-assignments', () =>
        HttpResponse.json([
          {
            camera_model_assign_id: 'cma-1',
            camera_id: 'cam-1',
            model_id: 'm-1',
            company_device_id: 'cd-1',
            assigned_by: null,
            is_deleted: false,
            created_at: '',
            updated_at: '',
          },
          {
            camera_model_assign_id: 'cma-deleted',
            camera_id: 'cam-1',
            model_id: 'm-2',
            company_device_id: 'cd-1',
            assigned_by: null,
            is_deleted: true,
            created_at: '',
            updated_at: '',
          },
        ]),
      ),
      http.get('*/companies/comp-1/branches/branch-1/zones', () =>
        HttpResponse.json(zones),
      ),
      http.post(
        '*/companies/comp-1/branches/branch-1/zones',
        async ({ request }) => {
          const body = (await request.json()) as { name: string };
          const created = {
            zone_id: 'zone-new',
            name: body.name,
            branch_id: 'branch-1',
            company_id: 'comp-1',
          };
          zones = [...zones, created];
          return HttpResponse.json(created, { status: 201 });
        },
      ),
    );

    const camera: AdoptedCamera = {
      id: 'cam-1',
      name: 'Lobby Cam',
      status: 'Online',
      cameraStatus: 'online',
      companyDeviceId: 'cd-1',
      mediaServerId: null,
      cameraType: 'RTSP',
      manufacturer: 'RTSP',
      model: '1080p',
      room: 'Ground Floor',
      location: 'Ground Floor',
      zoneId: 'zone-1',
      zone: 'Lobby',
      department: 'Security',
      cameraGroup: '',
      provider: 'RTSP',
      lastSeen: '—',
      rtspUrl: 'rtsp://192.168.1.50/stream1',
    };

    renderWithProviders(
      <EditCameraDialog
        open={true}
        camera={camera}
        devices={[
          {
            deviceId: 'dev-1',
            name: 'Edge Box',
            companyDeviceId: 'cd-1',
            companyId: 'comp-1',
            branchId: 'branch-1',
          },
        ]}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    // Wait for assignments & zones to load
    const zoneSelect = await screen.findByLabelText(/^zone$/i);
    await waitFor(() => {
      expect(zoneSelect).toHaveValue('zone-1');
    });

    // Only 1 active model should be counted (not the soft-deleted cma-deleted)
    expect(await screen.findByText('1 selected')).toBeInTheDocument();

    // Inline Create Zone auto-selects newly created zone
    fireEvent.click(screen.getByRole('button', { name: /create zone/i }));
    const dialog = await screen.findByRole('dialog', { name: /create zone/i });
    expect(dialog).toBeInTheDocument();

    fireEvent.change(within(dialog).getByPlaceholderText(/main lobby/i), {
      target: { value: 'Server Room' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^create zone$/i }),
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/^zone$/i)).toHaveValue('zone-new');
    });
  });

  it('defaults Activate AI job immediately toggle ON in AddCameraForm and includes zoneId on save', async () => {
    const onSave = vi.fn();

    server.use(
      http.get('*/companies/comp-1/branches/branch-1/zones', () =>
        HttpResponse.json([
          {
            zone_id: 'zone-1',
            name: 'Lobby',
            branch_id: 'branch-1',
            company_id: 'comp-1',
          },
        ]),
      ),
    );

    renderWithProviders(
      <AddCameraForm
        devices={[
          {
            deviceId: 'dev-1',
            name: 'Edge Box',
            companyDeviceId: 'cd-1',
            companyId: 'comp-1',
            branchId: 'branch-1',
          },
        ]}
        mediaServers={[]}
        models={[]}
        onBack={vi.fn()}
        onSave={onSave}
      />,
    );

    const toggle = screen.getByLabelText(
      /activate ai job on device immediately/i,
    );
    expect(toggle).toBeChecked();

    fireEvent.change(screen.getAllByLabelText(/^name$/i)[0], {
      target: { value: 'Entrance Cam' },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: 'Front Door' },
    });

    await waitFor(() => {
      expect(screen.getByText('Lobby')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/^zone$/i), {
      target: { value: 'zone-1' },
    });

    fireEvent.change(screen.getByPlaceholderText('rtsp://...'), {
      target: { value: 'rtsp://10.0.0.10/live' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save camera/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: 'Entrance Cam',
      zoneId: 'zone-1',
      activateJobImmediately: true,
    });
  });

  it('uses device_id (not company_device_id), defaults status to running, and renders Desired Jobs diagnostics in DeviceDetailPage', async () => {
    let requestedAssignDeviceId = '';
    let postedBody: any = null;

    server.use(
      http.get('*/devices', () => HttpResponse.json([])),
      http.get('*/devices/dev-real-1/health/latest', () =>
        HttpResponse.json(null, { status: 404 }),
      ),
      http.get('*/devices/dev-real-1/model-subscriptions', () =>
        HttpResponse.json([]),
      ),
      http.get('*/cameras', () =>
        HttpResponse.json([
          {
            camera_id: 'cam-ok',
            camera_name: 'Lobby Cam',
            company_device_id: 'cd-999',
            camera_type: 'RTSP',
            rtsp_url: 'rtsp://10.0.0.5/1',
            camera_status: 'online',
            zone_id: 'zone-1',
            zone_name: 'Lobby',
          },
          {
            camera_id: 'cam-no-zone',
            camera_name: 'No Zone Cam',
            company_device_id: 'cd-999',
            camera_type: 'RTSP',
            rtsp_url: 'rtsp://10.0.0.6/1',
            camera_status: 'online',
            zone_id: null,
          },
        ]),
      ),
      http.get('*/devices/dev-real-1/camera-assignments', () =>
        HttpResponse.json([
          {
            model_assign_id: 'assign-1',
            camera_id: 'cam-ok',
            company_device_id: 'cd-999',
            confidence_threshold: 0.5,
            status: 'running',
            start_date: '2026-01-01',
            end_date: null,
            runtime_status: 'running',
            last_error: null,
          },
          {
            model_assign_id: 'assign-2',
            camera_id: 'cam-no-zone',
            company_device_id: 'cd-999',
            confidence_threshold: 0.5,
            status: 'stopped',
            start_date: '2026-01-01',
            end_date: null,
            runtime_status: 'stopped',
            last_error: 'Camera missing zone',
          },
        ]),
      ),
      http.get('*/cameras/cam-ok/model-assignments', () =>
        HttpResponse.json([
          {
            camera_model_assign_id: 'cma-1',
            camera_id: 'cam-ok',
            model_id: 'm-1',
            is_deleted: false,
          },
        ]),
      ),
      http.get('*/cameras/cam-no-zone/model-assignments', () =>
        HttpResponse.json([]),
      ),
      http.get('*/devices/dev-real-1/desired-jobs', () =>
        HttpResponse.json({
          device_name: 'Slave Node 1',
          updated_at: '2026-12-04T12:00:00Z',
          jobs: {
            'cam-ok': {
              camera_id: 'cam-ok',
              camera_name: 'Lobby Cam',
              zone_id: 'zone-1',
              zone_name: 'Lobby',
              models: [{ model_id: 'm-1', model_name: 'Person Detector' }],
            },
          },
        }),
      ),
      http.post(
        '*/devices/:deviceId/camera-assignments',
        async ({ params, request }) => {
          requestedAssignDeviceId = String(params.deviceId);
          postedBody = await request.json();
          return HttpResponse.json(
            {
              model_assign_id: 'assign-3',
              camera_id: postedBody.camera_id,
              company_device_id: 'cd-999',
              confidence_threshold: postedBody.confidence_threshold,
              status: postedBody.status,
              start_date: postedBody.start_date,
              end_date: postedBody.end_date,
            },
            { status: 201 },
          );
        },
      ),
    );

    const device: AdoptedDevice = {
      id: 'dev-real-1',
      companyId: 'comp-1',
      branchId: 'branch-1',
      companyDeviceId: 'cd-999',
      name: 'Slave Node 1',
      ip: '192.168.1.99',
      dnsName: '',
      deviceRole: 'slave',
      status: 'Active',
      approvalStatus: 'pending',
      serialNo: 'SN-1',
      macId: 'AA:BB:CC:DD:EE:FF',
      manufacturingDate: '',
      createdAt: '',
      createdBy: '—',
      updatedAt: '',
      updatedBy: '—',
      isSystemRecord: false,
      isDeleted: false,
    };

    renderWithProviders(<DeviceDetailPage device={device} />);

    // Diagnostics & Desired Jobs assertions
    expect(
      await screen.findByText('Active in Desired Jobs'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Device Not Approved')).toBeInTheDocument();
    expect(screen.getByText('Assignment Stopped')).toBeInTheDocument();
    expect(screen.getByText('Missing Zone')).toBeInTheDocument();
    expect(await screen.findByText('Missing Model')).toBeInTheDocument();
    expect(screen.getByText(/Person Detector/i)).toBeInTheDocument();

    // Assign form submits to device.id (dev-real-1) with status: 'running'
    const statusSelect = screen.getByLabelText(/initial job status/i);
    expect(statusSelect).toHaveValue('running');

    fireEvent.click(screen.getByRole('button', { name: /assign camera/i }));

    await waitFor(() => {
      expect(requestedAssignDeviceId).toBe('dev-real-1');
    });
    expect(postedBody).toMatchObject({
      camera_id: 'cam-ok',
      confidence_threshold: 0.5,
      status: 'running',
    });
  });
});
