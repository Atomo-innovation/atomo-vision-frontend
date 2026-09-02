import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { detectionWebSocketService } from '../detection-websocket-service';

// Mock WebSocket
class MockWebSocket {
  public static instances: MockWebSocket[] = [];
  public static readonly CONNECTING = 0;
  public static readonly OPEN = 1;
  public static readonly CLOSING = 2;
  public static readonly CLOSED = 3;

  public readyState = MockWebSocket.CONNECTING;
  public url: string;
  public onopen: (() => void) | null = null;
  public onmessage: ((event: { data: string }) => void) | null = null;
  public onclose: (() => void) | null = null;
  public onerror: ((err: unknown) => void) | null = null;
  public sentMessages: string[] = [];

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.();
    }, 10);
  }

  public send(data: string) {
    this.sentMessages.push(data);
  }

  public close() {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }

  public emitMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

describe('Detection WebSocket Service - Simple Connection Test', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
    detectionWebSocketService.disconnect();
  });

  afterEach(() => {
    detectionWebSocketService.disconnect();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('should log connection attempt', () => {
    const logSpy = vi.spyOn(console, 'log');

    detectionWebSocketService.subscribeCamera('test-cam', () => {});

    // Advance timer for WebSocket connection
    vi.advanceTimersByTime(20);

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringMatching(
        /\[DetectionWS\] Connecting to ws:\/\/.+\/ws\/detections/,
      ),
    );
    logSpy.mockRestore();
  });
});
