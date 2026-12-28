import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import type { DetectionEventMediaDto } from '../api/detection-types';
import { DetectionEventCrops } from '../components/detection-event-crops';
import { DetectionEventMedia } from '../components/detection-event-media';

const FRAME =
  'face/job__vehicle_pipeline/frames/frame_20261222T150148_00004409';

const item = (
  mediaType: string,
  suffix: string,
  objectId: string | null = null,
): DetectionEventMediaDto => ({
  event_media_id: `${mediaType}${suffix}`,
  media_type: mediaType,
  detection_object_id: objectId,
  storage_path: `http://minio:9000/${FRAME}${suffix}.png`,
  presigned_url: `http://minio:9000/${FRAME}${suffix}.png?sig=1`,
});

const media: DetectionEventMediaDto[] = [
  item('snapshot', ''),
  item('vehicle_crop', '_3', 'obj-3'),
  item('vehicle_crop', '_1', 'obj-1'),
  item('vehicle_crop', '_2', 'obj-2'),
];

const cropSources = () =>
  screen
    .getAllByRole('img')
    .map((img) => img.getAttribute('src')?.match(/_(\d)\.png/)?.[1]);

describe('DetectionEventCrops', () => {
  it('shows the vehicle crops in _1, _2, _3 order, never the main frame', () => {
    render(<DetectionEventCrops media={media} />);

    expect(screen.getByText('Vehicle crops (3)')).toBeInTheDocument();
    expect(cropSources()).toEqual(['1', '2', '3']);
  });

  it("puts the opened row's own crop first and marks it", () => {
    render(<DetectionEventCrops media={media} objectId="obj-2" />);

    expect(cropSources()).toEqual(['2', '1', '3']);
    expect(screen.getByText('This vehicle')).toBeInTheDocument();
    expect(screen.getByAltText('This vehicle')).toHaveAttribute(
      'src',
      expect.stringContaining('_2.png'),
    );
  });

  it('renders nothing when the frame has no vehicle crops', () => {
    const { container } = render(
      <DetectionEventCrops media={[item('snapshot', '')]} objectId="obj-1" />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe('DetectionEventMedia with a provided media list', () => {
  it('shows the snapshot as the main frame, not a crop', () => {
    render(
      <DetectionEventMedia
        eventId="event-1"
        alt="Main frame"
        media={[media[1], media[0], media[2]]}
      />,
    );

    expect(screen.getByAltText('Main frame')).toHaveAttribute(
      'src',
      `http://minio:9000/${FRAME}.png?sig=1`,
    );
  });
});
