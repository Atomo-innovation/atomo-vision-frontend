import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/testing/mocks/server';

import { DemoVideoApiDto } from '../api/get-demo-videos';
import { DemoPage } from '../components/demo-page';
import { MAX_ACTIVE_GRID_VIDEOS } from '../data/demo-videos';

const mockUseUser = vi.fn();
const mockAddNotification = vi.fn();

vi.mock('@/lib/auth', () => ({
  useUser: () => mockUseUser(),
}));

vi.mock('@/components/ui/notifications', () => ({
  useNotifications: () => ({ addNotification: mockAddNotification }),
}));

const sampleDtos: DemoVideoApiDto[] = [
  {
    id: 'vid-1',
    title: 'Person Detection',
    label: 'Person',
    category: 'person',
    description: 'Pedestrian tracking demo.',
    status: 'ready',
    error_message: null,
    original_filename: 'person.mp4',
    poster_url: '/api/v1/demo-videos/media/posters/vid-1.webp?exp=999&sig=abc',
    preview_url: '/api/v1/demo-videos/media/previews/vid-1.mp4?exp=999&sig=def',
    full_video_url: '/api/v1/demo-videos/media/full/vid-1.mp4?exp=999&sig=ghi',
    duration_seconds: 15,
    width: 1280,
    height: 720,
    original_size_bytes: 10 * 1024 * 1024,
    compressed_size_bytes: 4 * 1024 * 1024,
    sort_order: 0,
    is_active: true,
    created_at: '2026-12-30T00:00:00Z',
    updated_at: '2026-12-30T00:00:00Z',
  },
  {
    id: 'vid-2',
    title: 'ANPR License Plate',
    label: 'ANPR',
    category: 'anpr',
    description: 'Number plate recognition.',
    status: 'processing',
    error_message: null,
    original_filename: 'anpr.mp4',
    poster_url: null,
    preview_url: null,
    full_video_url: null,
    duration_seconds: null,
    width: null,
    height: null,
    original_size_bytes: 20 * 1024 * 1024,
    compressed_size_bytes: null,
    sort_order: 1,
    is_active: true,
    created_at: '2026-12-30T00:00:00Z',
    updated_at: '2026-12-30T00:00:00Z',
  },
];

const renderDemoPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <DemoPage />
    </QueryClientProvider>,
  );
};

beforeAll(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true,
    value: vi.fn().mockResolvedValue(undefined),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'load', {
    configurable: true,
    value: vi.fn(),
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  mockUseUser.mockReturnValue({ data: { role_name: 'admin' } });
  server.use(
    http.get('*/api/v1/demo-videos/categories', () => {
      return HttpResponse.json({
        categories: [
          'security',
          'safety',
          'fire',
          'person',
          'face',
          'traffic',
          'vehicle',
          'anpr',
          'warehouse',
        ],
      });
    }),
    http.get('*/api/v1/demo-videos', ({ request }) => {
      const url = new URL(request.url);
      const category = url.searchParams.get('category');
      if (category) {
        return HttpResponse.json(
          sampleDtos.filter((dto) => dto.category === category),
        );
      }
      return HttpResponse.json(sampleDtos);
    }),
  );
});

describe('DemoPage', () => {
  it('renders API demo cards, processing badge, and admin Upload Demo button', async () => {
    renderDemoPage();

    expect(
      await screen.findByRole('button', { name: /Preview Person Detection/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 videos')).toBeInTheDocument();
    expect(screen.getByText('1 compressing')).toBeInTheDocument();
    expect(screen.getByText('Compressing video...')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Upload Demo' }),
    ).toBeInTheDocument();
    expect(
      screen.queryAllByTestId('grid-preview-video').length,
    ).toBeLessThanOrEqual(MAX_ACTIVE_GRID_VIDEOS);
  });

  it('hides upload and management buttons for non-admin users', async () => {
    mockUseUser.mockReturnValue({ data: { role_name: 'operator' } });
    renderDemoPage();

    expect(
      await screen.findByRole('button', { name: /Preview Person Detection/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Upload Demo' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Edit Person Detection/i }),
    ).not.toBeInTheDocument();
  });

  it('switches to table view and displays compression savings', async () => {
    const user = userEvent.setup();
    renderDemoPage();

    await screen.findByRole('button', { name: /Preview Person Detection/i });
    await user.click(screen.getByRole('button', { name: 'Table' }));

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('-60%')).toBeInTheDocument();
    expect(screen.getByText('Compressing')).toBeInTheDocument();
    expect(screen.queryAllByTestId('grid-preview-video')).toHaveLength(0);
  });

  it('opens preview modal on click, navigates next/previous, and closes on Escape', async () => {
    const user = userEvent.setup();
    renderDemoPage();

    await user.click(
      await screen.findByRole('button', { name: /Preview Person Detection/i }),
    );

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Person Detection' }),
    ).toBeInTheDocument();
    expect(screen.queryAllByTestId('grid-preview-video')).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(
      within(dialog).getByRole('heading', { name: 'ANPR License Plate' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Video is still compressing'),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens upload dialog and validates missing file submission', async () => {
    const user = userEvent.setup();
    let uploadCalled = false;
    server.use(
      http.post('*/api/v1/demo-videos', () => {
        uploadCalled = true;
        return HttpResponse.json(sampleDtos[1], { status: 202 });
      }),
    );

    renderDemoPage();

    await screen.findByRole('button', { name: /Preview Person Detection/i });
    await user.click(screen.getByRole('button', { name: 'Upload Demo' }));

    const dialog = screen.getByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(/Title/i),
      'Helmet Safety Clip',
    );
    await user.type(
      within(dialog).getByLabelText(/Detection Label/i),
      'Helmet',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Upload & Compress' }),
    );

    expect(
      within(dialog).getByText('Please select a video file to upload.'),
    ).toBeInTheDocument();
    expect(uploadCalled).toBe(false);
  });

  it('renders categories from API including custom categories and filters by category', async () => {
    const user = userEvent.setup();
    renderDemoPage();

    const group = await screen.findByRole('group', {
      name: /filter demos by category/i,
    });
    expect(
      await within(group).findByRole('button', { name: 'Warehouse' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'ANPR' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'Person' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'Face' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'Traffic' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'Vehicle' }),
    ).toBeInTheDocument();

    await user.click(within(group).getByRole('button', { name: 'ANPR' }));
    expect(
      await screen.findByRole('button', {
        name: /Preview ANPR License Plate/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Preview Person Detection/i }),
    ).not.toBeInTheDocument();
  });

  it('shows all categories as a dropdown in the Edit dialog with custom option', async () => {
    const user = userEvent.setup();
    renderDemoPage();

    await screen.findByRole('button', { name: /Preview Person Detection/i });
    const editBtn = screen.getByRole('button', {
      name: 'Edit Person Detection',
    });
    const deleteBtn = screen.getByRole('button', {
      name: 'Delete Person Detection',
    });
    expect(editBtn).toHaveTextContent('');
    expect(deleteBtn).toHaveTextContent('');

    await user.click(editBtn);

    const dialog = screen.getByRole('dialog');
    const select = within(dialog).getByLabelText(/Category/i);
    expect(select.tagName).toBe('SELECT');
    expect(
      within(select).getByRole('option', { name: 'ANPR' }),
    ).toBeInTheDocument();
    expect(
      within(select).getByRole('option', { name: 'Warehouse' }),
    ).toBeInTheDocument();

    await user.selectOptions(select, '__custom__');
    expect(
      within(dialog).getByRole('textbox', { name: /Custom category name/i }),
    ).toBeInTheDocument();
  });
});
