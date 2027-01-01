import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AnchoredToastProvider, ToastProvider } from '@/components/ui/toast';
import { HIDDEN_CAMERAS_STORAGE_KEY } from '@/hooks/use-camera-visibility';
import { server } from '@/testing/mocks/server';

import { HomePage } from '../components/home-page';

vi.mock('@/features/cameras/live/components/stream-player', () => ({
  StreamPlayer: ({ camera }: { camera: { id: string; name: string } }) => (
    <div data-testid="mock-stream-player" data-camera-id={camera.id}>
      {camera.name}
    </div>
  ),
}));

const createTestClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

const renderHomePage = () => {
  const client = createTestClient();
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <AnchoredToastProvider>
            <HomePage />
          </AnchoredToastProvider>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

const setupHandlers = () => {
  server.use(
    http.get('*/devices', () =>
      HttpResponse.json([
        {
          device_id: 'device-1',
          device_name: 'neha-zbook',
          status: 'online',
          current_assignment: {
            company_device_id: 'dev-1',
            company_id: 'comp-1',
            branch_id: 'branch-1',
          },
        },
      ]),
    ),
    http.get('*/models', () => HttpResponse.json([])),
    http.get('*/devices/dev-1/cameras', () =>
      HttpResponse.json([
        {
          camera_id: 'cam-1',
          camera_name: 'test 2',
          company_device_id: 'dev-1',
          camera_status: 'online',
          location: 'DEMO',
          rtsp_url: 'rtsp://127.0.0.1:8554/demo',
        },
        {
          camera_id: 'cam-2',
          camera_name: 'test',
          company_device_id: 'dev-1',
          camera_status: 'online',
          location: 'Office',
          rtsp_url: 'rtsp://127.0.0.1:8554/office',
        },
      ]),
    ),
    http.get('*/detection-events', () =>
      HttpResponse.json({ items: [], page: 1, page_size: 10, total: 0 }),
    ),
  );
};

describe('HomePage Live Surveillance camera visibility', () => {
  afterEach(() => {
    window.localStorage.removeItem(HIDDEN_CAMERAS_STORAGE_KEY);
  });

  it('excludes cameras toggled off for Live Surveillance and shows all-hidden state', async () => {
    setupHandlers();
    window.localStorage.setItem(
      HIDDEN_CAMERAS_STORAGE_KEY,
      JSON.stringify(['cam-1']),
    );

    const { unmount } = renderHomePage();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Filter by All Cameras (1 feeds)' }),
      ).toBeInTheDocument();
    });

    // Header counts still include ALL adopted/online cameras
    expect(screen.getByText('2 / 2 ONLINE')).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Filter by DEMO (1 feeds)' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Filter by Office (1 feeds)' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('test 2')).not.toBeInTheDocument();
    expect(screen.getByTestId('mock-stream-player')).toHaveAttribute(
      'data-camera-id',
      'cam-2',
    );

    unmount();
    window.localStorage.setItem(
      HIDDEN_CAMERAS_STORAGE_KEY,
      JSON.stringify(['cam-1', 'cam-2']),
    );

    renderHomePage();

    expect(
      await screen.findByText('All Cameras Hidden from Live Surveillance'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 / 2 ONLINE')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Manage in Cameras' }),
    ).toBeInTheDocument();
  });
});
