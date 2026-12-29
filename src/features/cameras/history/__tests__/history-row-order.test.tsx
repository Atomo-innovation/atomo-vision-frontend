import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { clearTokens, setTokens } from '@/lib/auth-tokens';
import { server } from '@/testing/mocks/server';

import { DetectionEventHistory } from '../components/detection-event-history';

// One search row per detected object: the objects of one frame share event_id.
const row = (eventId: string, objectId: string, plate: string, at: string) => ({
  event_id: eventId,
  object_id: objectId,
  object_type: 'person',
  object_identifier: plate,
  event_type: 'person_detected',
  class_name: 'person',
  occurred_at: at,
});

const FIRST = [
  row('frame-1', 'obj-b', 'ROW-B', '2026-12-26T14:51:07+05:30'),
  row('frame-1', 'obj-a', 'ROW-A', '2026-12-26T14:51:07+05:30'),
];
const AFTER_REFRESH = [
  row('frame-2', 'obj-d', 'ROW-D', '2026-12-26T14:51:21+05:30'),
  row('frame-2', 'obj-c', 'ROW-C', '2026-12-26T14:51:21+05:30'),
  ...FIRST,
];

const shownRows = () =>
  ['ROW-A', 'ROW-B', 'ROW-C', 'ROW-D']
    .map((text) => ({ text, nodes: screen.queryAllByText(text) }))
    .filter(({ nodes }) => nodes.length > 0)
    .sort((a, b) =>
      a.nodes[0].compareDocumentPosition(b.nodes[0]) &
      Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    );

describe('DetectionEventHistory rows', () => {
  let response = FIRST;

  beforeEach(() => {
    response = FIRST;
    setTokens({
      accessToken: 'header.payload.signature',
      refreshToken: 'test-refresh',
    });
    server.use(
      http.get('*/detection-events/search', () => HttpResponse.json(response)),
      http.get('*/detection-events/:id/media', () => HttpResponse.json([])),
    );
  });

  afterEach(() => clearTokens());

  it('shows each object once, newest first, also after a refresh', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <DetectionEventHistory />
      </QueryClientProvider>,
    );

    await screen.findByText('ROW-A');
    expect(shownRows().map((r) => r.text)).toEqual(['ROW-B', 'ROW-A']);

    response = AFTER_REFRESH;
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await screen.findByText('ROW-D');

    await waitFor(() =>
      expect(shownRows().map((r) => r.text)).toEqual([
        'ROW-D',
        'ROW-C',
        'ROW-B',
        'ROW-A',
      ]),
    );
    // No object shown twice.
    for (const { nodes } of shownRows()) expect(nodes).toHaveLength(1);
  });
});
