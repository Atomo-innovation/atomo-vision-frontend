import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { clearTokens, setTokens } from '@/lib/auth-tokens';
import { server } from '@/testing/mocks/server';

import type { DetectionEventDto } from '../api/detection-types';
import { DetectionEventDetailModal } from '../components/detection-event-detail-modal';
import {
  vehicleDetailFields,
  vehicleTexts,
  vehicleViolations,
} from '../components/vehicle-media';

// A vehicle object's attributes, as the master stores them.
const CAR = {
  tracking_id: 'veh-31',
  confidence: 0.7763,
  bbox: [350.5, 489.1, 432.0, 511.9],
  plate_track_id: 'plate-236',
  plate_confirmed: true,
  plate_number: 'GJ32AG2883',
  plate_confidence: 0.9416,
  vehicle_type: 'car',
  vehicle_type_confidence: 0.9522,
  colour: 'white',
  colour_confidence: 1,
  make: null,
  speed_kmh: null,
  vehicle_bbox: [267, 231, 538, 547],
  vehicle_crop: 'http://minio:9000/face/job/frames/frame_1_1.png',
  text_detections: null,
  violations: null,
  person_count: 0,
  associated_persons: [],
};

describe('vehicleDetailFields', () => {
  it('one formatted box per value, in the set order, internal ones hidden', () => {
    expect(vehicleDetailFields(CAR)).toEqual([
      { key: 'vehicle_type', label: 'vehicle type', value: 'Car' },
      {
        key: 'vehicle_type_confidence',
        label: 'vehicle type confidence',
        value: '95.2%',
      },
      { key: 'colour', label: 'colour', value: 'White' },
      { key: 'colour_confidence', label: 'colour confidence', value: '100.0%' },
      { key: 'plate_confirmed', label: 'plate confirmed', value: 'Yes' },
      { key: 'plate_confidence', label: 'plate confidence', value: '94.2%' },
      { key: 'person_count', label: 'person count', value: '0' },
    ]);
  });

  it('a corrected plate shows its status once, not every alias copy', () => {
    const corrected = {
      ...CAR,
      plate_text: 'GJ32AA2883',
      license_plate: 'GJ32AA2883',
      license_plate_text: 'GJ32AA2883',
      number_plate: 'GJ32AA2883',
      number_plate_text: 'GJ32AA2883',
      ocr_text: 'GJ32AA2883',
      plate_status: 'manually_corrected',
      manual_correction: true,
    };
    const fields = vehicleDetailFields(corrected);
    expect(fields.map((f) => f.key)).not.toEqual(
      expect.arrayContaining(['plate_text']),
    );
    expect(fields.some((f) => f.value === 'GJ32AA2883')).toBe(false);
    expect(fields.some((f) => f.key === 'manual_correction')).toBe(false);
    expect(fields).toContainEqual({
      key: 'plate_status',
      label: 'plate status',
      value: 'Manually Corrected',
    });
  });

  it('a value the slave starts sending later shows up by itself', () => {
    const fields = vehicleDetailFields({ ...CAR, speed_kmh: 42, lane: 'L2' });
    expect(fields.slice(-2)).toEqual([
      { key: 'speed_kmh', label: 'speed kmh', value: '42' },
      { key: 'lane', label: 'lane', value: 'L2' },
    ]);
  });

  it('reads violations and the text on the vehicle', () => {
    const attributes = {
      violations: [
        { violation_type: 'no_helmet', confidence: 0.91, severity: 'high' },
        { violation_type: 'no_seat_belt', confidence: 0.784, severity: null },
      ],
      text_detections: [
        { text: 'Aksharvadi', region: null, confidence: 0.965 },
      ],
    };
    expect(vehicleViolations(attributes)).toEqual([
      { type: 'No Helmet', confidence: '91.0%', severity: 'High' },
      { type: 'No Seat Belt', confidence: '78.4%', severity: null },
    ]);
    expect(vehicleTexts(attributes)).toEqual([
      { text: 'Aksharvadi', confidence: '96.5%' },
    ]);
    expect(vehicleViolations({ violations: null })).toEqual([]);
  });
});

describe('DetectionEventDetailModal details', () => {
  beforeEach(() => {
    setTokens({
      accessToken: 'header.payload.signature',
      refreshToken: 'test-refresh',
    });
    server.use(
      http.get('*/detection-events/:id/media', () => HttpResponse.json([])),
      http.get('*/detection-events/:id', () =>
        HttpResponse.json({ event_id: 'event-1' }),
      ),
    );
  });

  afterEach(() => clearTokens());

  const open = (event: DetectionEventDto) =>
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <DetectionEventDetailModal
          eventId={event.event_id}
          event={event}
          onClose={() => {}}
        />
      </QueryClientProvider>,
    );

  const vehicle = (attributes: Record<string, unknown>): DetectionEventDto => ({
    event_id: 'event-1',
    event_type: 'vehicle_detected',
    class_name: 'vehicle',
    object_id: 'obj-1',
    object_type: 'vehicle',
    object_identifier: 'GJ32AG2883',
    attributes,
  });

  it('a vehicle shows a box per value, no Details line and no internals', async () => {
    open(vehicle(CAR));

    expect(
      await screen.findByText('vehicle type confidence'),
    ).toBeInTheDocument();
    expect(screen.getByText('95.2%')).toBeInTheDocument();
    expect(screen.getByText('White')).toBeInTheDocument();
    expect(screen.queryByText('Details')).not.toBeInTheDocument();
    expect(screen.queryByText(/plate-236/)).not.toBeInTheDocument();
    expect(screen.queryByText(/frame_1_1\.png/)).not.toBeInTheDocument();
    expect(screen.queryByText('Violations')).not.toBeInTheDocument();
  });

  it('a vehicle with a violation shows the Violations box', async () => {
    open(
      vehicle({
        ...CAR,
        violations: [
          { violation_type: 'no_helmet', confidence: 0.91, severity: 'high' },
        ],
      }),
    );

    expect(await screen.findByText('Violations')).toBeInTheDocument();
    expect(
      screen.getByText(/No Helmet\s+·\s+91\.0%\s+·\s+High/),
    ).toBeInTheDocument();
  });

  it('other events keep the one-line Details box', async () => {
    open({
      event_id: 'event-1',
      event_type: 'person_detected',
      class_name: 'person',
      object_id: 'obj-1',
      object_type: 'person',
      attributes: { gender: 'male', age_group: 'adult' },
    });

    expect(await screen.findByText('Details')).toBeInTheDocument();
    expect(
      screen.getByText('gender: male · age group: adult'),
    ).toBeInTheDocument();
  });
});
