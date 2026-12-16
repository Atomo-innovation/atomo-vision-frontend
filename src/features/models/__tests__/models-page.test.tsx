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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredToastProvider, ToastProvider } from '@/components/ui/toast';
import { ModelsPage } from '@/features/models/components/models-page';
import type {
  CreateDetectionModelDTO,
  DetectionModel,
  UpdateDetectionModelDTO,
} from '@/features/models/types';
import { clearTokens, setTokens } from '@/lib/auth-tokens';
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

const mockProfile = (roleName = 'admin') =>
  http.get('*/profile', () =>
    HttpResponse.json({
      user_id: 'user-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role_id: 1,
      company_id: 'comp-1',
      status: 'active',
      mfa_enabled: false,
      role_name: roleName,
    }),
  );

describe('ModelsPage CRUD & Backend Alignment', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setTokens({
      accessToken: 'header.payload.signature',
      refreshToken: 'test-refresh',
    });
  });

  afterEach(() => {
    clearTokens();
  });

  it('lists models with type/file metadata, supports search, creates a custom model, updates fields, and deletes', async () => {
    let models: DetectionModel[] = [
      {
        model_id: 'm-1',
        model_name: 'Person',
        model_type: 'person',
        model_file: 'yolov8n-person.pt',
        confidence_threshold: 0.65,
        uploaded_by: 'user-1',
        is_deleted: false,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];

    let lastCreatedPayload: CreateDetectionModelDTO | null = null;
    let lastUpdatedPayload: UpdateDetectionModelDTO | null = null;

    server.use(
      mockProfile('admin'),
      http.get('*/models', () => HttpResponse.json(models)),
      http.post('*/models', async ({ request }) => {
        const body = (await request.json()) as CreateDetectionModelDTO;
        lastCreatedPayload = body;
        const created: DetectionModel = {
          model_id: 'm-2',
          model_name: body.model_name,
          model_type: body.model_type ?? null,
          model_file: body.model_file ?? null,
          confidence_threshold: body.confidence_threshold,
          uploaded_by: 'user-1',
          is_deleted: false,
          created_at: '2026-01-02T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
        };
        models = [...models, created];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.patch('*/models/:id', async ({ params, request }) => {
        const body = (await request.json()) as UpdateDetectionModelDTO;
        lastUpdatedPayload = body;
        models = models.map((m) =>
          m.model_id === params.id
            ? {
                ...m,
                model_name: body.model_name ?? m.model_name,
                model_type:
                  body.model_type !== undefined
                    ? body.model_type
                    : m.model_type,
                model_file:
                  body.model_file !== undefined
                    ? body.model_file
                    : m.model_file,
                confidence_threshold:
                  body.confidence_threshold ?? m.confidence_threshold,
                updated_at: '2026-01-03T00:00:00Z',
              }
            : m,
        );
        const updated = models.find((m) => m.model_id === params.id);
        return HttpResponse.json(updated);
      }),
      http.delete('*/models/:id', ({ params }) => {
        const target = models.find((m) => m.model_id === params.id);
        models = models.filter((m) => m.model_id !== params.id);
        return HttpResponse.json(target);
      }),
    );

    renderWithProviders(<ModelsPage />);

    // Lists existing model with type & file
    expect(await screen.findByText('Person')).toBeInTheDocument();
    expect(screen.getByText('person')).toBeInTheDocument();
    expect(screen.getByText('yolov8n-person.pt')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();

    // Create a custom model via Add Model dialog (wait for profile/canMutate to resolve)
    fireEvent.click(await screen.findByRole('button', { name: /add model/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/model name/i), {
      target: { value: 'ANPR Vehicle' },
    });
    fireEvent.change(within(dialog).getByLabelText(/model type/i), {
      target: { value: 'vehicle' },
    });
    fireEvent.change(within(dialog).getByLabelText(/model file/i), {
      target: { value: 'anpr_v2.onnx' },
    });
    fireEvent.change(
      within(dialog).getByLabelText(/confidence threshold \(0\.01 - 1\.0\)/i),
      {
        target: { value: '0.78' },
      },
    );

    fireEvent.click(
      within(dialog).getByRole('button', { name: /^add model$/i }),
    );

    await waitFor(() => {
      expect(lastCreatedPayload).toEqual({
        model_name: 'ANPR Vehicle',
        model_type: 'vehicle',
        model_file: 'anpr_v2.onnx',
        confidence_threshold: 0.78,
      });
    });

    expect(await screen.findByText('ANPR Vehicle')).toBeInTheDocument();
    expect(screen.getByText('anpr_v2.onnx')).toBeInTheDocument();

    // Search filter narrows list
    const searchInput = screen.getByLabelText(/search models/i);
    fireEvent.change(searchInput, { target: { value: 'anpr' } });
    expect(screen.queryByText('Person')).not.toBeInTheDocument();
    expect(screen.getByText('ANPR Vehicle')).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: '' } });
    expect(screen.getByText('Person')).toBeInTheDocument();

    // Open details drawer and update all fields
    const detailButtons = screen.getAllByRole('button', { name: 'Details' });
    fireEvent.click(detailButtons[1]);

    const drawer = await screen.findByRole('dialog', { name: /anpr vehicle/i });
    expect(within(drawer).getByText('anpr_v2.onnx')).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('button', { name: /settings/i }));

    fireEvent.change(within(drawer).getByLabelText(/model name/i), {
      target: { value: 'Vehicle Plate Detector' },
    });
    fireEvent.change(within(drawer).getByLabelText(/model file/i), {
      target: { value: '   ' },
    });
    fireEvent.change(
      within(drawer).getByLabelText(/confidence threshold \(0\.01 - 1\.0\)/i),
      {
        target: { value: '0.85' },
      },
    );

    fireEvent.click(
      within(drawer).getByRole('button', { name: /save changes/i }),
    );

    await waitFor(() => {
      expect(lastUpdatedPayload).toEqual({
        model_name: 'Vehicle Plate Detector',
        model_type: 'vehicle',
        model_file: null,
        confidence_threshold: 0.85,
      });
    });

    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: 'Vehicle Plate Detector',
      }),
    ).toBeInTheDocument();

    // Delete the updated model
    fireEvent.click(
      screen.getByRole('button', { name: /delete vehicle plate detector/i }),
    );

    await waitFor(() => {
      expect(
        screen.queryByText('Vehicle Plate Detector'),
      ).not.toBeInTheDocument();
    });
  });

  it('hides Add, Edit, and Delete controls for non-admin/owner users', async () => {
    server.use(
      mockProfile('operator'),
      http.get('*/models', () =>
        HttpResponse.json([
          {
            model_id: 'm-1',
            model_name: 'Fire',
            model_type: 'fire',
            model_file: null,
            confidence_threshold: 0.5,
            uploaded_by: null,
            is_deleted: false,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ]),
      ),
    );

    renderWithProviders(<ModelsPage />);

    expect(await screen.findByText('Fire')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /add model/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /delete fire/i }),
    ).not.toBeInTheDocument();
  });
});
