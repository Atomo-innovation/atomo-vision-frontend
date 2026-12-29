import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { clearTokens, setTokens } from '@/lib/auth-tokens';
import { server } from '@/testing/mocks/server';

import type {
  DetectionEventDto,
  DetectionEventMediaDto,
} from '../api/detection-types';
import { DetectionEventDetailModal } from '../components/detection-event-detail-modal';
import {
  findSnapshot,
  findVehicleCrop,
  getVehicleBbox,
  hideDuplicatePlateRows,
} from '../components/vehicle-media';

const FRAME =
  'http://minio:9000/face/job/frames/frame_20261225T163142_00000513';

const media: DetectionEventMediaDto[] = [
  {
    event_media_id: 'm0',
    media_type: 'snapshot',
    storage_path: `${FRAME}.png`,
    presigned_url: `${FRAME}.png?sig`,
  },
  {
    event_media_id: 'm1',
    media_type: 'vehicle_crop',
    detection_object_id: 'obj-1',
    storage_path: `${FRAME}_1.png`,
    presigned_url: `${FRAME}_1.png?sig`,
  },
  {
    event_media_id: 'm2',
    media_type: 'vehicle_crop',
    detection_object_id: 'obj-2',
    storage_path: `${FRAME}_2.png`,
    presigned_url: `${FRAME}_2.png?sig`,
  },
];

const vehicleRow = (objectId: string): DetectionEventDto => ({
  event_id: 'event-1',
  event_type: 'vehicle_detected',
  class_name: 'vehicle',
  object_id: objectId,
  attributes: { vehicle_bbox: [10, 20, 110, 220] },
});

const renderModal = (event: DetectionEventDto) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <DetectionEventDetailModal
        eventId={event.event_id}
        event={event}
        onClose={() => {}}
      />
    </QueryClientProvider>,
  );
};

describe('vehicle media helpers', () => {
  it("finds the row's own crop and the main frame", () => {
    expect(findVehicleCrop(media, 'obj-2')?.event_media_id).toBe('m2');
    expect(findVehicleCrop(media, 'obj-9')).toBeUndefined();
    expect(findVehicleCrop(media, null)).toBeUndefined();
    expect(findSnapshot([media[1], media[0]])?.event_media_id).toBe('m0');
  });

  it("finds a plate row's crop through its vehicle_crop link", () => {
    // The master's number_plate object has no crop linked to it.
    expect(
      findVehicleCrop(media, 'plate-obj', `${FRAME}_2.png`)?.event_media_id,
    ).toBe('m2');
    expect(findVehicleCrop(media, 'plate-obj', null)).toBeUndefined();
  });

  it('hides the number_plate row when its vehicle row is listed', () => {
    const row = (
      objectId: string,
      objectType: string,
      tracking: string,
    ): DetectionEventDto => ({
      event_id: 'event-1',
      event_type: 'vehicle_detected',
      object_id: objectId,
      object_type: objectType,
      attributes: { tracking_id: tracking },
    });
    const items = [
      row('v1', 'vehicle', 'veh-66'),
      row('p1', 'number_plate', 'veh-66'), // same car: dropped
      row('p2', 'number_plate', 'veh-70'), // its vehicle isn't listed: kept
      { event_id: 'event-2', event_type: 'person_detected', object_id: 'x' },
    ];

    expect(hideDuplicatePlateRows(items).map((e) => e.object_id)).toEqual([
      'v1',
      'p2',
      'x',
    ]);
  });

  it('reads the whole vehicle box from the row attributes', () => {
    expect(getVehicleBbox(vehicleRow('obj-1'))).toEqual([10, 20, 110, 220]);
    expect(getVehicleBbox({ event_id: 'e', attributes: {} })).toBeNull();
  });
});

describe('DetectionEventDetailModal for a vehicle row', () => {
  beforeEach(() => {
    setTokens({
      accessToken: 'header.payload.signature',
      refreshToken: 'test-refresh',
    });
    server.use(
      http.get('*/detection-events/:id/media', () => HttpResponse.json(media)),
      // Like the real backend: the whole frame, whose FIRST object is
      // vehicle 1 — the modal must still show the row that was clicked.
      http.get('*/detection-events/:id', () =>
        HttpResponse.json({
          event_id: 'event-1',
          telemetry: [
            {
              telemetry_id: 't1',
              class_name: 'vehicle',
              event_type: 'vehicle_detected',
              objects: [
                {
                  object_id: 'obj-1',
                  object_type: 'vehicle',
                  object_identifier: 'GJ01AA1111',
                  attributes: { vehicle_bbox: [500, 500, 600, 600] },
                },
                {
                  object_id: 'obj-2',
                  object_type: 'vehicle',
                  object_identifier: 'GJ02BB2222',
                  attributes: {
                    vehicle_bbox: [10, 20, 110, 220],
                    tracking_id: 'veh-2',
                  },
                },
                {
                  object_id: 'plate-2',
                  object_type: 'number_plate',
                  object_identifier: 'GJ02BB2222',
                  attributes: { tracking_id: 'veh-2' },
                },
              ],
            },
          ],
        }),
      ),
    );
  });

  afterEach(() => clearTokens());

  it('shows its own crop big and the main frame on the side', async () => {
    renderModal(vehicleRow('obj-2'));

    // Its plate comes from its own object in the detail, never vehicle 1's.
    expect(await screen.findByAltText('GJ02BB2222')).toHaveAttribute(
      'src',
      `${FRAME}_2.png?sig`,
    );
    expect(await screen.findByAltText('Main frame')).toHaveAttribute(
      'src',
      `${FRAME}.png?sig`,
    );
    expect(screen.getByText('Main frame')).toBeInTheDocument();
    // Only this vehicle's crop: no other vehicles' crops.
    expect(
      screen
        .getAllByRole('img')
        .filter((img) => img.getAttribute('src')?.includes('_1.png')),
    ).toHaveLength(0);
  });

  it("keeps the clicked row's vehicle and plate once the detail loads", async () => {
    renderModal({ ...vehicleRow('obj-2'), object_identifier: 'GJ02BB2222' });

    // Wait for the detail request (it would bring vehicle 1) to settle.
    await screen.findByAltText('Main frame');
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.getByAltText('GJ02BB2222')).toHaveAttribute(
      'src',
      `${FRAME}_2.png?sig`,
    );
    expect(screen.getByText('GJ02BB2222')).toBeInTheDocument();
    expect(screen.queryByText('GJ01AA1111')).not.toBeInTheDocument();
  });

  it("lets a vehicle row's plate be corrected, with one call", async () => {
    const corrected: string[] = [];
    server.use(
      http.patch(
        '*/detection-events/objects/:id/number-plate',
        async ({ params, request }) => {
          const { plate_number } = (await request.json()) as {
            plate_number: string;
          };
          corrected.push(String(params.id));
          return HttpResponse.json({
            object_id: String(params.id),
            object_identifier: plate_number,
            searchable_text: plate_number,
            attributes: { tracking_id: 'veh-2', plate_number },
          });
        },
      ),
    );
    renderModal({
      ...vehicleRow('obj-2'),
      object_type: 'vehicle',
      object_identifier: 'GJ02BB2222',
      attributes: { vehicle_bbox: [10, 20, 110, 220], tracking_id: 'veh-2' },
    });

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Edit recognized number plate GJ02BB2222',
      }),
    );
    fireEvent.change(screen.getByPlaceholderText(/enter number plate/i), {
      target: { value: 'GJ02AA2222' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(
      await screen.findByRole('button', {
        name: 'Edit recognized number plate GJ02AA2222',
      }),
    ).toBeInTheDocument();
    // The backend corrects the twin number_plate object (plate-2) itself.
    expect(corrected).toEqual(['obj-2']);
  });

  it('falls back to the main frame alone when the row has no crop', async () => {
    renderModal(vehicleRow('obj-without-crop'));

    expect(await screen.findByAltText('vehicle')).toHaveAttribute(
      'src',
      `${FRAME}.png?sig`,
    );
    expect(screen.queryByText('Main frame')).not.toBeInTheDocument();
  });
});
