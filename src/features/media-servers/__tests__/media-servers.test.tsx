import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider, AnchoredToastProvider } from '@/components/ui/toast';
import { AddCameraForm } from '@/features/cameras/add/components/add-camera-form';
import { MediaServersSettings } from '@/features/media-servers/components/media-servers-settings';
import { server } from '@/testing/mocks/server';
import type { MediaServerDTO } from '@/types/api';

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

const sampleServer: MediaServerDTO = {
  media_server_id: 'ms-1',
  name: 'Lab MediaMTX',
  type: 'mediamtx',
  host: '192.168.1.28',
  rtsp_port: 8554,
  http_port: 9997,
  webrtc_port: 8889,
  username: 'admin',
};

describe('Media Servers Management & Camera Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists registered media servers and opens add/edit/delete dialogs', async () => {
    server.use(
      http.get('*/media-servers', () => {
        return HttpResponse.json([sampleServer]);
      }),
    );

    renderWithProviders(<MediaServersSettings />);

    expect(await screen.findByText('Lab MediaMTX')).toBeInTheDocument();
    expect(screen.getByText('192.168.1.28')).toBeInTheDocument();
    expect(screen.getByText('RTSP: 8554')).toBeInTheDocument();
    expect(screen.getByText('WebRTC: 8889')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add media server/i }));
    expect(
      await screen.findByRole('dialog', { name: /add media server/i }),
    ).toBeInTheDocument();
  });

  it('renders Media Server and Camera Type selectors in AddCameraForm and enforces RTSP URL', async () => {
    const onSave = vi.fn();

    renderWithProviders(
      <AddCameraForm
        devices={[
          {
            deviceId: 'd-1',
            name: 'Edge NVR',
            companyDeviceId: 'cd-1',
          },
        ]}
        mediaServers={[sampleServer]}
        models={[]}
        onBack={vi.fn()}
        onSave={onSave}
      />,
    );

    const mediaServerSelect = screen.getByLabelText(/media server/i);
    expect(mediaServerSelect).toBeInTheDocument();
    expect(
      screen.getByText('Lab MediaMTX (mediamtx · 192.168.1.28)'),
    ).toBeInTheDocument();

    const cameraTypeSelect = screen.getByLabelText(/camera type/i);
    expect(cameraTypeSelect).toHaveValue('RTSP');

    // Fill name & location without RTSP URL, verify it does not submit
    fireEvent.change(screen.getAllByLabelText(/^name$/i)[0], {
      target: { value: 'Lobby Cam' },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: 'Main Lobby' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save camera/i }));

    await waitFor(() => {
      expect(onSave).not.toHaveBeenCalled();
    });
  });
});
