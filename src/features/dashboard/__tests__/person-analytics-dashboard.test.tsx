import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredToastProvider, ToastProvider } from '@/components/ui/toast';
import { AppSidebar } from '@/features/app-shell/components/app-sidebar';
import { CameraLivePage } from '@/features/cameras/live/components/camera-live-page';
import { server } from '@/testing/mocks/server';

import { MainDashboard } from '../components/main-dashboard';
import { PersonAnalyticsDashboard } from '../components/person-analytics-dashboard';
import { PersonAnalyticsPage } from '../components/person-analytics-page';

vi.mock('../components/dashboard-camera-map', () => ({
  DashboardCameraMap: () => <div data-testid="mock-camera-map" />,
}));

vi.mock('@/features/cameras/live/components/stream-player', () => ({
  StreamPlayer: ({
    camera,
    showAiOverlay,
    allowedClasses,
  }: {
    camera: { id: string; name: string };
    showAiOverlay?: boolean;
    allowedClasses?: string[];
  }) => (
    <div
      data-testid="mock-stream-player"
      data-camera-id={camera.id}
      data-ai-overlay={String(Boolean(showAiOverlay))}
      data-allowed-classes={(allowedClasses ?? []).join(',')}
    >
      {camera.name}
    </div>
  ),
}));

vi.mock('@/lib/auth', () => ({
  useUser: () => ({ data: null }),
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}));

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

const setupActivePersonAnalyticsHandlers = (options?: {
  onUpsert?: (body: unknown) => void;
  onDetectionEventsRequest?: (url: string) => void;
}) => {
  server.use(
    http.get('*/cameras', () =>
      HttpResponse.json([
        {
          camera_id: 'cam-lobby-1',
          camera_name: 'Lobby-Cam-01',
          company_device_id: 'dev-1',
          camera_status: 'online',
          zone_id: 'zone-lobby',
          zone_name: 'Main Lobby',
          rtsp_url: 'rtsp://127.0.0.1:8554/lobby',
        },
      ]),
    ),
    http.get('*/devices/:deviceId/camera-assignments', () =>
      HttpResponse.json([]),
    ),
    http.get('*/devices/:deviceId/desired-jobs', ({ params }) =>
      HttpResponse.json({
        device_name: String(params.deviceId || 'dev-1'),
        jobs: {},
      }),
    ),
    http.get('*/devices', () => HttpResponse.json([])),
    http.get('*/zones', () => HttpResponse.json([])),
    http.get('*/auth/me', () =>
      HttpResponse.json({ user_id: 'user-1', company_id: 'comp-1' }),
    ),
    http.get('*/detection-events', ({ request }) => {
      options?.onDetectionEventsRequest?.(request.url);
      return HttpResponse.json({
        items: [],
        page: 1,
        page_size: 10,
        total: 0,
      });
    }),
    http.get('*/alert-rules', () =>
      HttpResponse.json({
        items: [],
        page: 1,
        page_size: 50,
        total: 0,
      }),
    ),
    http.get('*/detection-events/search', ({ request }) => {
      options?.onDetectionEventsRequest?.(request.url);
      return HttpResponse.json({
        items: [],
        page_number: 1,
        page_size: 10,
        total: 0,
      });
    }),
    http.get('*/person-analytics/filters', () =>
      HttpResponse.json({
        is_person_model_configured: true,
        setup_prompt: null,
        cameras: [
          {
            camera_id: 'cam-lobby-1',
            camera_name: 'Lobby-Cam-01',
            zone_id: 'zone-lobby',
            camera_status: 'online',
          },
        ],
        zones: [
          {
            zone_id: 'zone-lobby',
            name: 'Main Lobby',
            parent_id: null,
            branch_id: 'branch-1',
            zone_type: 'area',
            max_capacity: 10,
          },
        ],
      }),
    ),
    http.get('*/person-analytics/live-occupancy', () =>
      HttpResponse.json({
        total_occupancy: 6,
        total_capacity: 10,
        overall_utilization_pct: 60,
        overall_status: 'filling',
        evaluated_at: '2026-12-08T10:05:00Z',
        zones: [
          {
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            parent_id: null,
            branch_id: 'branch-1',
            zone_type: 'area',
            current_occupancy: 6,
            max_capacity: 10,
            utilization_pct: 60,
            status: 'filling',
            filling_threshold_pct: 60,
            full_threshold_pct: 90,
            camera_count: 1,
          },
        ],
        cameras: [
          {
            camera_id: 'cam-lobby-1',
            camera_name: 'Lobby-Cam-01',
            zone_id: 'zone-lobby',
            current_count: 6,
            last_frame_at: '2026-12-08T10:04:58Z',
            is_stale: false,
          },
        ],
      }),
    ),
    http.get('*/person-analytics/footfall', () =>
      HttpResponse.json({
        time_range: '24h',
        interval: 'hour',
        from_time: '2026-12-08T00:00:00Z',
        to_time: '2026-12-08T10:10:00Z',
        total_unique_tracks: 12,
        peak_occupancy: 9,
        avg_occupancy: 5.3,
        points: [
          {
            bucket_start: '2026-12-08T10:00:00Z',
            avg_occupancy: 5.3,
            peak_count: 9,
            min_count: 2,
            unique_track_count: 12,
            sample_count: 6,
          },
        ],
      }),
    ),
    http.get('*/person-analytics/heatmap/zones', () =>
      HttpResponse.json({
        time_range: '24h',
        from_time: '2026-12-08T00:00:00Z',
        to_time: '2026-12-08T10:10:00Z',
        zones: [
          {
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            parent_id: null,
            zone_type: 'area',
            avg_occupancy: 5.3,
            peak_occupancy: 9,
            max_capacity: 10,
            utilization_pct: 53,
            density_level: 'medium',
            status: 'filling',
          },
        ],
      }),
    ),
    http.get('*/person-analytics/heatmap/camera', () =>
      HttpResponse.json({
        camera_id: 'cam-lobby-1',
        camera_name: 'Lobby-Cam-01',
        time_range: '24h',
        from_time: '2026-12-08T00:00:00Z',
        to_time: '2026-12-08T10:10:00Z',
        grid_cols: 32,
        grid_rows: 18,
        total_hits: 32,
        max_cell_hits: 6,
        snapshot_url: null,
        cells: [{ col: 9, row: 9, count: 6, intensity: 1 }],
      }),
    ),
    http.get('*/person-analytics/zones/configs', () =>
      HttpResponse.json([
        {
          zone_id: 'zone-lobby',
          company_id: 'comp-1',
          zone_type: 'area',
          is_restricted: false,
          max_capacity: 10,
          filling_threshold_pct: 60,
          full_threshold_pct: 90,
          is_deleted: false,
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        },
      ]),
    ),
    http.put('*/person-analytics/zones/:zoneId/config', async ({ request }) => {
      const body = await request.json();
      options?.onUpsert?.(body);
      return HttpResponse.json({
        zone_id: 'zone-lobby',
        company_id: 'comp-1',
        ...(body as object),
        is_deleted: false,
        created_at: '2026-12-08T10:00:00Z',
        updated_at: '2026-12-08T10:10:00Z',
      });
    }),
  );
};

describe('PersonAnalyticsDashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('shows setup guidance when Person model is not configured', async () => {
    server.use(
      http.get('*/person-analytics/filters', () =>
        HttpResponse.json({
          is_person_model_configured: false,
          setup_prompt: 'Assign the Person model to a camera first.',
          cameras: [],
          zones: [],
        }),
      ),
    );

    renderWithProviders(<PersonAnalyticsDashboard />);

    expect(
      await screen.findByText('Person Detection Model Not Active'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Assign the Person model to a camera first.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Assign in Cameras' }),
    ).toHaveAttribute('href', '/app/cameras');
  });

  it('renders live occupancy, footfall metrics, zone density, and camera heatmap', async () => {
    setupActivePersonAnalyticsHandlers();

    renderWithProviders(<PersonAnalyticsDashboard />);

    expect(await screen.findByText('Live Occupancy')).toBeInTheDocument();
    expect(await screen.findByText('5.3')).toBeInTheDocument();
    expect(screen.getByText('Peak Occupancy')).toBeInTheDocument();
    expect(screen.getAllByText('12').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Filling').length).toBeGreaterThanOrEqual(1);

    const heatmapCheckbox = screen.getByRole('checkbox', {
      name: 'Heatmap overlay',
    });
    expect(heatmapCheckbox).not.toBeChecked();
    fireEvent.click(heatmapCheckbox);

    expect(await screen.findByText('Total hits: 32')).toBeInTheDocument();
    expect(screen.getByText('Peak cell: 6')).toBeInTheDocument();

    const players = await screen.findAllByTestId('mock-stream-player');
    expect(
      players.some(
        (el) =>
          el.getAttribute('data-ai-overlay') === 'true' &&
          el.getAttribute('data-allowed-classes') === 'person',
      ),
    ).toBe(true);
  });

  it('shows Person Analytical Events with count column and readable modal names in History tab', async () => {
    const requestedUrls: string[] = [];
    setupActivePersonAnalyticsHandlers({
      onDetectionEventsRequest: (url) => requestedUrls.push(url),
    });

    server.use(
      http.get('*/alert-rules', () =>
        HttpResponse.json({
          items: [],
          page: 1,
          page_size: 50,
          total: 0,
        }),
      ),
      http.get('*/detection-events/search', ({ request }) => {
        requestedUrls.push(request.url);
        return HttpResponse.json({
          items: [
            {
              event_id: 'evt-person-history-1',
              frame_id: 404,
              occurred_at: '2026-12-15T10:15:00Z',
              branch_name: 'HQ Branch',
              device_name: 'Edge-Box-01',
              camera_id: 'cam-lobby-1',
              camera_name: 'Lobby-Cam-01',
              camera_status: 'online',
              class_name: 'person',
              event_type: 'person_count_detected',
              zone_id: 'zone-lobby',
              zone_name: 'Main Lobby',
              count: 3,
              confidence: 0.92,
              bbox: [120, 210, 240, 560],
            },
          ],
          page_number: 1,
          page_size: 10,
          total: 1,
        });
      }),
      http.get('*/detection-events/:eventId', () =>
        HttpResponse.json({
          event_id: 'evt-person-history-1',
          site_id: 'site-uuid-999',
          company_device_id: 'dev-uuid-999',
          camera_id: 'cam-lobby-1',
          camera_name: 'Lobby-Cam-01',
          zone_id: 'zone-uuid-999',
          tracking_id: 'raw-frame-path/frame_404.jpg',
          telemetry: [
            {
              telemetry_id: 'tel-1',
              class_name: 'person',
              event_type: 'person_count_detected',
              objects: [
                {
                  object_id: 'obj-1',
                  object_type: 'person',
                  attributes: {
                    confidence: 0.92,
                    count: 3,
                    bbox: [120, 210, 240, 560],
                  },
                },
              ],
            },
          ],
        }),
      ),
      http.get('*/detection-events/:eventId/media', () =>
        HttpResponse.json([]),
      ),
    );

    renderWithProviders(<PersonAnalyticsPage />);

    expect(await screen.findByText('Recent Person Events')).toBeInTheDocument();
    const viewAllBtn = screen.getByRole('button', { name: /View All/i });
    fireEvent.click(viewAllBtn);

    expect(
      await screen.findByText('Person Analytical Events'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) =>
            url.includes('/detection-events/search') &&
            url.includes('class_name=person') &&
            url.includes('camera_id=cam-lobby-1'),
        ),
      ).toBe(true);
    });

    expect(
      await screen.findByRole('columnheader', { name: 'Count' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Track ID' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Human Details' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Confidence' }),
    ).not.toBeInTheDocument();

    const countBadge = screen.getByText('3 people');
    expect(countBadge).toBeInTheDocument();
    expect(screen.getByText('HQ Branch')).toBeInTheDocument();
    expect(screen.getByText('Edge-Box-01')).toBeInTheDocument();
    expect(screen.getAllByText('Main Lobby').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Lobby-Cam-01').length).toBeGreaterThanOrEqual(
      2,
    );

    // Clicking row opens detail modal and preserves readable names over raw IDs.
    fireEvent.click(countBadge);

    expect(
      await screen.findByText('Detection Event Details'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Main Lobby').length).toBeGreaterThanOrEqual(
        3,
      );
    });
    expect(screen.queryByText('zone-uuid-999')).not.toBeInTheDocument();
    expect(screen.queryByText('dev-uuid-999')).not.toBeInTheDocument();
    expect(screen.queryByText('site-uuid-999')).not.toBeInTheDocument();
    expect(screen.getAllByText('HQ Branch').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Edge-Box-01').length).toBeGreaterThanOrEqual(2);
  });

  it('updates zone occupancy config from the dialog', async () => {
    let savedPayload: unknown = null;
    setupActivePersonAnalyticsHandlers({
      onUpsert: (body) => {
        savedPayload = body;
      },
    });

    renderWithProviders(<PersonAnalyticsDashboard />);

    const configureBtn = await screen.findByRole(
      'button',
      { name: 'Configure Main Lobby' },
      { timeout: 4000 },
    );
    fireEvent.click(configureBtn);

    expect(
      await screen.findByText('Zone Capacity Settings'),
    ).toBeInTheDocument();

    const capacityInput = screen.getByLabelText('Max Capacity');
    fireEvent.change(capacityInput, { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Config' }));

    await waitFor(() => {
      expect(savedPayload).toEqual({
        zone_type: 'area',
        max_capacity: 20,
        filling_threshold_pct: 60,
        full_threshold_pct: 90,
        is_restricted: false,
      });
    });
  });

  it('keeps Overview and History tabs in MainDashboard and shows 2 dashboard sub-links under Home in AppSidebar', async () => {
    server.use(
      http.get('*/cameras', () => HttpResponse.json([])),
      http.get('*/detection-events', () =>
        HttpResponse.json({ items: [], page: 1, page_size: 1, total: 0 }),
      ),
      http.get('*/person-clusters/directory', () => HttpResponse.json([])),
      http.get('*/face-recognition/events', () => HttpResponse.json([])),
    );

    renderWithProviders(
      <>
        <AppSidebar />
        <MainDashboard />
      </>,
    );

    expect(screen.getByRole('tab', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'History' })).toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: 'Person Analytics' }),
    ).not.toBeInTheDocument();

    const dashboardToggle = screen.getAllByRole('button', {
      name: 'Dashboard',
    })[0];
    fireEvent.click(dashboardToggle);

    const overviewLink = screen.getAllByRole('link', { name: 'Overview' })[0];
    const personLink = screen.getAllByRole('link', {
      name: 'Person Analytics',
    })[0];

    expect(overviewLink).toHaveAttribute('href', '/app/dashboard');
    expect(personLink).toHaveAttribute(
      'href',
      '/app/dashboard/person-analytics',
    );
  });

  it('renders live thumbnail tiles for multiple cameras and switches selection on click', async () => {
    setupActivePersonAnalyticsHandlers();
    server.use(
      http.get('*/cameras', () =>
        HttpResponse.json([
          {
            camera_id: 'cam-lobby-1',
            camera_name: 'Lobby-Cam-01',
            camera_status: 'online',
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            rtsp_url: 'rtsp://127.0.0.1:8554/lobby',
          },
          {
            camera_id: 'cam-gate-2',
            camera_name: 'Gate-Cam-02',
            camera_status: 'online',
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            rtsp_url: 'rtsp://127.0.0.1:8554/gate',
          },
        ]),
      ),
      http.get('*/person-analytics/filters', () =>
        HttpResponse.json({
          is_person_model_configured: true,
          setup_prompt: null,
          cameras: [
            {
              camera_id: 'cam-lobby-1',
              camera_name: 'Lobby-Cam-01',
              zone_id: 'zone-lobby',
              camera_status: 'online',
            },
            {
              camera_id: 'cam-gate-2',
              camera_name: 'Gate-Cam-02',
              zone_id: 'zone-lobby',
              camera_status: 'online',
            },
          ],
          zones: [
            {
              zone_id: 'zone-lobby',
              name: 'Main Lobby',
              parent_id: null,
              branch_id: 'branch-1',
              zone_type: 'area',
              max_capacity: 10,
            },
          ],
        }),
      ),
    );

    renderWithProviders(<PersonAnalyticsDashboard />);

    const secondTile = await screen.findByRole(
      'button',
      { name: 'Select camera Gate-Cam-02' },
      { timeout: 4000 },
    );
    expect(
      screen.queryByRole('button', { name: 'Select camera Lobby-Cam-01' }),
    ).not.toBeInTheDocument();

    fireEvent.click(secondTile);

    expect(screen.getByLabelText('Surveillance camera')).toHaveValue(
      'cam-gate-2',
    );
    expect(
      screen.getByRole('button', { name: 'Select camera Lobby-Cam-01' }),
    ).toBeInTheDocument();
  });

  it('shows count, watchlist, and alert rule badges without tracking_id in Recent Person Events', async () => {
    setupActivePersonAnalyticsHandlers();
    server.use(
      http.get('*/detection-events/search', () =>
        HttpResponse.json({
          items: [
            {
              event_id: 'evt-recent-1',
              occurred_at: '2026-12-15T12:15:00Z',
              branch_name: 'HQ Branch',
              camera_id: 'cam-lobby-1',
              camera_name: 'Lobby-Cam-01',
              zone_name: 'Main Lobby',
              class_name: 'person',
              event_type: 'person_count_detected',
              tracking_id: '41147059-raw-frame-path/frame_0001.jpg',
              count: 5,
              attributes: {
                watchlist_name: 'VIP Guests',
              },
            },
          ],
          page_number: 1,
          page_size: 4,
          total: 1,
        }),
      ),
      http.get('*/alert-rules', () =>
        HttpResponse.json({
          items: [
            {
              alert_rule_id: 'rule-1',
              name: 'Lobby Crowding',
              event_type: 'person_count_detected',
              enabled: true,
              conditions: {
                all: [{ field: 'count', operator: '>', value: '3' }],
              },
            },
          ],
          page: 1,
          page_size: 50,
          total: 1,
        }),
      ),
    );

    renderWithProviders(<PersonAnalyticsDashboard />);

    expect(await screen.findByText('5 people')).toBeInTheDocument();
    expect(screen.getByText('Watchlist: VIP Guests')).toBeInTheDocument();
    expect(screen.getByText('Alert: Lobby Crowding')).toBeInTheDocument();
    expect(
      screen.queryByText(/41147059-raw-frame-path/i),
    ).not.toBeInTheDocument();
  });

  it('always selects the running Person job camera as the main stream on load', async () => {
    setupActivePersonAnalyticsHandlers();
    server.use(
      http.get('*/cameras', () =>
        HttpResponse.json([
          {
            camera_id: 'cam-lobby-1',
            camera_name: 'Lobby-Cam-01',
            company_device_id: 'dev-1',
            camera_status: 'online',
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            rtsp_url: 'rtsp://127.0.0.1:8554/lobby',
          },
          {
            camera_id: 'cam-gate-2',
            camera_name: 'Gate-Cam-02',
            company_device_id: 'dev-1',
            camera_status: 'online',
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            rtsp_url: 'rtsp://127.0.0.1:8554/gate',
          },
        ]),
      ),
      http.get('*/person-analytics/filters', () =>
        HttpResponse.json({
          is_person_model_configured: true,
          setup_prompt: null,
          cameras: [
            {
              camera_id: 'cam-lobby-1',
              camera_name: 'Lobby-Cam-01',
              zone_id: 'zone-lobby',
              camera_status: 'online',
            },
            {
              camera_id: 'cam-gate-2',
              camera_name: 'Gate-Cam-02',
              zone_id: 'zone-lobby',
              camera_status: 'online',
            },
          ],
          zones: [
            {
              zone_id: 'zone-lobby',
              name: 'Main Lobby',
              parent_id: null,
              branch_id: 'branch-1',
              zone_type: 'area',
              max_capacity: 10,
            },
          ],
        }),
      ),
      http.get('*/devices/:deviceId/camera-assignments', () =>
        HttpResponse.json([
          {
            camera_assign_id: 'assign-1',
            model_assign_id: 'model-1',
            camera_id: 'cam-lobby-1',
            company_device_id: 'dev-1',
            confidence_threshold: 0.5,
            status: 'stopped',
            runtime_status: 'stopped',
            start_date: '2026-12-16T00:00:00Z',
          },
          {
            camera_assign_id: 'assign-2',
            model_assign_id: 'model-1',
            camera_id: 'cam-gate-2',
            company_device_id: 'dev-1',
            confidence_threshold: 0.5,
            status: 'running',
            runtime_status: 'running',
            start_date: '2026-12-16T00:00:00Z',
          },
        ]),
      ),
    );

    renderWithProviders(<PersonAnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Surveillance camera')).toHaveValue(
        'cam-gate-2',
      );
    });
    expect(
      screen.getByRole('button', { name: 'Select camera Lobby-Cam-01' }),
    ).toBeInTheDocument();
  });

  it('renders expanded CameraLivePage in Atomo theme without Snapshot, Record Clip, or Replay Clip', async () => {
    setupActivePersonAnalyticsHandlers();
    const eventPayload = {
      items: [
        {
          event_id: 'evt-live-1',
          occurred_at: '2026-12-16T12:30:00Z',
          camera_id: 'cam-lobby-1',
          camera_name: 'Lobby-Cam-01',
          zone_name: 'Main Lobby',
          class_name: 'person',
          event_type: 'person_count_detected',
          confidence: 0.88,
        },
      ],
      page: 1,
      page_number: 1,
      page_size: 10,
      total: 1,
    };
    server.use(
      http.get('*/detection-events', () => HttpResponse.json(eventPayload)),
      http.get('*/detection-events/search', () =>
        HttpResponse.json(eventPayload),
      ),
    );

    renderWithProviders(
      <CameraLivePage
        camera={{
          id: 'cam-lobby-1',
          name: 'Lobby-Cam-01',
          status: 'Online',
          cameraStatus: 'online',
          companyDeviceId: 'dev-1',
          mediaServerId: null,
          cameraType: 'RTSP',
          manufacturer: 'RTSP',
          model: '1080p',
          room: 'Main Lobby',
          location: 'Main Lobby',
          zoneId: 'zone-lobby',
          zone: 'Main Lobby',
          department: '',
          cameraGroup: '',
          provider: 'RTSP',
          lastSeen: 'just now',
          rtspUrl: 'rtsp://127.0.0.1:8554/lobby',
        }}
      />,
    );

    expect(await screen.findByText('View Details →')).toBeInTheDocument();
    expect(screen.queryByText(/Snapshot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Record 30s Clip/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Replay Clip/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Push to Talk/i)).not.toBeInTheDocument();
  });

  it('hides camera feeds for privacy while keeping counts for all running cameras', async () => {
    window.localStorage.setItem(
      'atomo_hidden_camera_ids',
      JSON.stringify(['cam-lobby-1']),
    );
    setupActivePersonAnalyticsHandlers();
    server.use(
      http.get('*/person-analytics/filters', () =>
        HttpResponse.json({
          is_person_model_configured: true,
          cameras: [
            {
              camera_id: 'cam-lobby-1',
              camera_name: 'Lobby-Cam-01',
              zone_id: 'zone-lobby',
              camera_status: 'online',
            },
            {
              camera_id: 'cam-gate-2',
              camera_name: 'Gate-Cam-02',
              zone_id: 'zone-gate',
              camera_status: 'online',
            },
          ],
          zones: [
            {
              zone_id: 'zone-lobby',
              name: 'Main Lobby',
              branch_id: 'branch-1',
              zone_type: 'room',
            },
            {
              zone_id: 'zone-gate',
              name: 'Main Gate',
              branch_id: 'branch-1',
              zone_type: 'area',
            },
          ],
        }),
      ),
      http.get('*/cameras', () =>
        HttpResponse.json([
          {
            camera_id: 'cam-lobby-1',
            camera_name: 'Lobby-Cam-01',
            company_device_id: 'dev-1',
            camera_status: 'online',
            zone_id: 'zone-lobby',
            zone_name: 'Main Lobby',
            rtsp_url: 'rtsp://127.0.0.1:8554/lobby',
          },
          {
            camera_id: 'cam-gate-2',
            camera_name: 'Gate-Cam-02',
            company_device_id: 'dev-1',
            camera_status: 'online',
            zone_id: 'zone-gate',
            zone_name: 'Main Gate',
            rtsp_url: 'rtsp://127.0.0.1:8554/gate',
          },
        ]),
      ),
    );

    try {
      const { unmount } = renderWithProviders(<PersonAnalyticsDashboard />);

      await waitFor(() => {
        expect(screen.getByLabelText('Surveillance camera')).toHaveValue(
          'cam-gate-2',
        );
      });
      // Counts keep ALL running cameras including hidden ones
      expect(screen.getByText(/Live · 2 cameras/)).toBeInTheDocument();
      expect(screen.getByText('(1 hidden)')).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: 'All Zones (2)' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Configure Main Lobby' }),
      ).toBeInTheDocument();
      // Camera feed / selector hides the privacy-hidden camera
      expect(
        screen.queryByRole('option', { name: 'Lobby-Cam-01' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Select camera Lobby-Cam-01' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Select camera Gate-Cam-02' }),
      ).not.toBeInTheDocument();

      unmount();
      window.localStorage.setItem(
        'atomo_hidden_camera_ids',
        JSON.stringify(['cam-lobby-1', 'cam-gate-2']),
      );

      renderWithProviders(<PersonAnalyticsDashboard />);
      expect(
        await screen.findByText('Camera feeds hidden for privacy'),
      ).toBeInTheDocument();
      expect(screen.getByText(/Live · 2 cameras/)).toBeInTheDocument();
      expect(screen.getByText('(2 hidden)')).toBeInTheDocument();
      expect(screen.getByText('Live Occupancy')).toBeInTheDocument();
    } finally {
      window.localStorage.removeItem('atomo_hidden_camera_ids');
    }
  });
});
