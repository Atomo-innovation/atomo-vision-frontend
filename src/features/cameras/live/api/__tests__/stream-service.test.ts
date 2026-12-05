import { describe, expect, it } from 'vitest';

import {
  buildMediaServerBaseUrl,
  createStreamConnection,
  extractStreamNameFromRtsp,
  getDefaultGatewayUrl,
  resolveMediaServerStreamEndpoints,
  resolveStreamEndpoints,
} from '../stream-service';

describe('Stream Service & Endpoint Resolver', () => {
  it('derives stream name from tapo camera RTSP url', () => {
    const streamName = extractStreamNameFromRtsp(
      'rtsp://192.168.1.17:8554/cam_tapo_105',
    );
    expect(streamName).toBe('cam_tapo_105');
  });

  it('handles nested stream paths like stream1', () => {
    const streamName = extractStreamNameFromRtsp(
      'rtsp://admin:pass@192.168.1.105:554/stream1',
    );
    expect(streamName).toBe('stream1');
  });

  it('provides default gateway URL when none is specified', () => {
    const defaultUrl = getDefaultGatewayUrl();
    expect(defaultUrl).toBeDefined();
    expect(defaultUrl).toMatch(/^https?:\/\//);
  });

  it('resolves WebRTC WHEP, MediaMTX, and HLS endpoints', () => {
    const resolved = resolveStreamEndpoints(
      'rtsp://192.168.1.17:8554/cam_tapo_105',
      'http://192.168.1.17:8889',
      'cam_01',
    );

    expect(resolved.streamName).toBe('cam_tapo_105');
    expect(resolved.baseStreamName).toBe('cam_tapo_105');
    expect(resolved.endpoints.webrtcWhepUrl).toContain('cam_tapo_105/whep');
    expect(resolved.endpoints.mediaMtxWhepUrl).toContain('cam_tapo_105/whep');
    expect(resolved.endpoints.hlsUrl).toContain('cam_tapo_105/index.m3u8');
  });

  it('derives sub-stream for SD quality profile (stream1 -> stream2)', () => {
    const resolved = resolveStreamEndpoints(
      'rtsp://admin:pass@192.168.1.105:554/stream1',
      'http://192.168.1.17:8889',
      'cam_01',
      { qualityProfile: 'sd' },
    );

    expect(resolved.streamName).toBe('stream2');
    expect(resolved.baseStreamName).toBe('stream1');
  });

  it('preserves general stream names without inventing _sub suffix in SD profile', () => {
    const resolved = resolveStreamEndpoints(
      'rtsp://192.168.1.17:8554/cam_tapo_105',
      'http://192.168.1.17:8889',
      'cam_01',
      { qualityProfile: 'sd' },
    );

    expect(resolved.streamName).toBe('cam_tapo_105');
    expect(resolved.baseStreamName).toBe('cam_tapo_105');
  });

  it('returns simulated mode when no RTSP URL is provided', () => {
    const resolved = resolveStreamEndpoints(null, undefined, 'cam_01');
    expect(resolved.isSimulated).toBe(true);
  });

  it('ignores query parameters and fragment in RTSP URL when extracting stream name', () => {
    const streamName = extractStreamNameFromRtsp(
      'rtsp://192.168.1.17:8554/cam_tapo_105?param=value#fragment',
    );
    expect(streamName).toBe('cam_tapo_105');
  });

  it('handles nested stream paths with query parameters', () => {
    const streamName = extractStreamNameFromRtsp(
      'rtsp://admin:pass@192.168.1.105:554/stream1?token=abc',
    );
    expect(streamName).toBe('stream1');
  });

  it('normalizes media server hosts with or without protocol', () => {
    expect(buildMediaServerBaseUrl('192.168.1.28', 8889)).toBe(
      'http://192.168.1.28:8889',
    );
    expect(buildMediaServerBaseUrl('http://192.168.1.28', 8889)).toBe(
      'http://192.168.1.28:8889',
    );
    expect(buildMediaServerBaseUrl('https://media.example.com:9997/', 8889)).toBe(
      'https://media.example.com:8889',
    );
  });

  it('builds mediamtx WHEP URL using camera_id and webrtc_port', () => {
    const resolved = resolveMediaServerStreamEndpoints(
      '550e8400-e29b-41d4-a716-446655440000',
      {
        media_server_id: 'srv-1',
        name: 'Lab MediaMTX',
        type: 'mediamtx',
        host: '192.168.1.28',
        rtsp_port: 8554,
        http_port: 9997,
        webrtc_port: 8889,
      },
    );

    expect(resolved.streamName).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(resolved.endpoints.webrtcWhepUrl).toBe(
      'http://192.168.1.28:8889/550e8400-e29b-41d4-a716-446655440000/whep',
    );
  });

  it('builds go2rtc WebRTC URL using camera_id and http_port', () => {
    const resolved = resolveMediaServerStreamEndpoints(
      '550e8400-e29b-41d4-a716-446655440000',
      {
        media_server_id: 'srv-2',
        name: 'Edge go2rtc',
        type: 'go2rtc',
        host: 'http://192.168.1.29',
        rtsp_port: 8554,
        http_port: 1984,
        webrtc_port: null,
      },
    );

    expect(resolved.streamName).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(resolved.endpoints.webrtcWhepUrl).toBe(
      'http://192.168.1.29:1984/api/webrtc?src=550e8400-e29b-41d4-a716-446655440000',
    );
  });

  it('reports no_media_server gracefully when camera has no assigned media server', () => {
    const statuses: string[] = [];
    const conn = createStreamConnection({
      cameraId: 'cam-unassigned',
      rtspUrl: 'rtsp://192.168.1.100/stream1',
      mediaServer: null,
      onStatusChange: (status) => statuses.push(status),
    });

    expect(conn.status).toBe('no_media_server');
    expect(conn.error).toBe('No media server assigned to this camera');
    expect(statuses).toContain('no_media_server');
  });
});
