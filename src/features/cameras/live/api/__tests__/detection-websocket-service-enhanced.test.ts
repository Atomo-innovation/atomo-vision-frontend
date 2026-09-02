import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { detectionWebSocketService } from '../detection-websocket-service';

// Enhanced Mock WebSocket that allows testing error conditions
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
  public onclose: ((event: { code: number; reason: string }) => void) | null =
    null;
  public onerror: ((event: Event) => void) | null = null;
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

  public close(code = 1000, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }

  public emitMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  public emitError() {
    const errorEvent = new Event('error');
    this.onerror?.(errorEvent);
  }
}

describe('Detection WebSocket Service - Enhanced Logging', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
    detectionWebSocketService.disconnect();
    // Clear console logs
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    detectionWebSocketService.disconnect();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('logs connection attempts and successful connections', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Check that connection logs were called
    expect(console.log).toHaveBeenCalledWith(
      expect.stringMatching(
        /\[DetectionWS\] Connecting to ws:\/\/.+\/ws\/detections/,
      ),
    );
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] WebSocket connected',
    );

    unsub();
  });

  it('logs WebSocket errors', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Simulate a WebSocket error
    wsInstance.emitError();

    // Check that error was logged
    expect(console.error).toHaveBeenCalledWith(
      '[DetectionWS] WebSocket error:',
      expect.any(Event),
    );

    unsub();
  });

  it('logs WebSocket close events', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Simulate WebSocket closing
    wsInstance.close(1006, 'Abnormal closure');

    // Check that close was logged
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] WebSocket closed: code=1006, reason=Abnormal closure',
    );

    unsub();
  });

  it('logs WebSocket creation failures', async () => {
    // Mock WebSocket constructor to throw an error
    vi.stubGlobal(
      'WebSocket',
      class {
        constructor() {
          throw new Error('Failed to create WebSocket');
        }
      },
    );

    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Check that error was logged
    expect(console.error).toHaveBeenCalledWith(
      '[DetectionWS] Failed to create WebSocket:',
      expect.any(Error),
    );

    unsub();
  });

  it('logs reconnection attempts', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Close the connection to trigger reconnect
    wsInstance.close();

    // Fast-forward reconnect timer (default delay is 1000ms for first attempt)
    vi.advanceTimersByTime(1000);

    // Check that reconnect was logged
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] Scheduling reconnect in 1000ms (attempt 1)',
    );

    unsub();
  });

  it('logs increasing reconnection delays', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Close connection to trigger first reconnect
    wsInstance.close();
    vi.advanceTimersByTime(1000); // First attempt (1000ms)

    // Close again to trigger second reconnect
    wsInstance.close();
    vi.advanceTimersByTime(2000); // Second attempt (2000ms)

    // Close again to trigger third reconnect
    wsInstance.close();
    vi.advanceTimersByTime(4000); // Third attempt (4000ms)

    // Check that reconnect logs show increasing delays
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] Scheduling reconnect in 1000ms (attempt 1)',
    );
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] Scheduling reconnect in 2000ms (attempt 2)',
    );
    expect(console.log).toHaveBeenCalledWith(
      '[DetectionWS] Scheduling reconnect in 4000ms (attempt 3)',
    );

    unsub();
  });
});
