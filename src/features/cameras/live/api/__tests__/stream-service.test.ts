import { describe, expect, it } from 'vitest';

import {
  extractStreamNameFromRtsp,
  getDefaultGatewayUrl,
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
});
