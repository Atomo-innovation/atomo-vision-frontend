import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetectionEvent } from '../../types/detection-types';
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
      this.readyState = 1; // OPEN
      this.onopen?.();
    }, 10);
  }

  public send(data: string) {
    this.sentMessages.push(data);
  }

  public close() {
    this.readyState = 3; // CLOSED
    this.onclose?.();
  }

  public emitMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

describe('Detection WebSocket Service', () => {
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

  it('connects to websocket and sends subscription upon camera subscription', async () => {
    const listener = vi.fn();
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', listener);

    // Fast-forward open timer
    vi.advanceTimersByTime(20);

    const wsInstance = MockWebSocket.instances[0];
    expect(wsInstance).toBeDefined();

    // Check sent messages
    const sentActions = wsInstance.sentMessages.map((m) => JSON.parse(m));
    const setSubAction = sentActions.find(
      (a) => a.action === 'set_subscriptions',
    );
    expect(setSubAction).toBeDefined();
    expect(setSubAction.camera_ids).toContain('Cam-1');

    unsub();
  });

  it('enforces frame ordering protection by dropping out-of-order frames', async () => {
    const receivedEvents: DetectionEvent[] = [];
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', (evt) => {
      if (evt) receivedEvents.push(evt);
    });

    vi.advanceTimersByTime(20);
    const wsInstance = MockWebSocket.instances[0];

    const frame100: DetectionEvent = {
      camera_id: 'Cam-1',
      frame: { id: 100, timestamp: 1720000000.1, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.95,
          bbox: { x1: 100, y1: 100, x2: 200, y2: 300 },
        },
      ],
    };

    const frame101: DetectionEvent = {
      camera_id: 'Cam-1',
      frame: { id: 101, timestamp: 1720000000.2, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.96,
          bbox: { x1: 110, y1: 105, x2: 210, y2: 305 },
        },
      ],
    };

    const staleFrame99: DetectionEvent = {
      camera_id: 'Cam-1',
      frame: { id: 99, timestamp: 1720000000.0, width: 1920, height: 1080 },
      detections: [],
    };

    wsInstance.emitMessage(frame100);
    wsInstance.emitMessage(frame101);
    wsInstance.emitMessage(staleFrame99); // Should be dropped!

    expect(receivedEvents.length).toBe(2);
    expect(receivedEvents[0].frame.id).toBe(100);
    expect(receivedEvents[1].frame.id).toBe(101);

    unsub();
  });

  it('clears detections when empty detection frame arrives', async () => {
    let latestEvent: DetectionEvent | null = null;
    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', (evt) => {
      latestEvent = evt;
    });

    vi.advanceTimersByTime(20);
    const wsInstance = MockWebSocket.instances[0];

    // Frame with detections
    wsInstance.emitMessage({
      camera_id: 'Cam-1',
      frame: { id: 200, timestamp: 1720000000.1, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.85,
          bbox: { x1: 50, y1: 50, x2: 150, y2: 250 },
        },
      ],
    });

    expect((latestEvent as DetectionEvent | null)?.detections.length).toBe(1);

    // Frame with empty detections
    wsInstance.emitMessage({
      camera_id: 'Cam-1',
      frame: { id: 201, timestamp: 1720000000.2, width: 1920, height: 1080 },
      detections: [],
    });

    expect((latestEvent as DetectionEvent | null)?.detections.length).toBe(0);

    unsub();
  });

  it('clears stale detections automatically after configured timeout', async () => {
    let latestEvent: DetectionEvent | null = null;
    detectionWebSocketService.setStaleTimeout(1000);

    const unsub = detectionWebSocketService.subscribeCamera('Cam-1', (evt) => {
      latestEvent = evt;
    });

    vi.advanceTimersByTime(20);
    const wsInstance = MockWebSocket.instances[0];

    wsInstance.emitMessage({
      camera_id: 'Cam-1',
      frame: { id: 300, timestamp: 1720000000.1, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'vehicle',
          confidence: 0.9,
          bbox: { x1: 100, y1: 200, x2: 400, y2: 500 },
        },
      ],
    });

    expect((latestEvent as DetectionEvent | null)?.detections.length).toBe(1);

    // Advance 1001ms without new frames arriving
    vi.advanceTimersByTime(1001);

    // Should have cleared stale detections
    expect((latestEvent as DetectionEvent | null)?.detections.length).toBe(0);

    unsub();
  });

  it('isolates camera events so only the subscribed camera receives callbacks', async () => {
    const cam1Events: DetectionEvent[] = [];
    const cam2Events: DetectionEvent[] = [];

    const unsub1 = detectionWebSocketService.subscribeCamera('Cam-1', (evt) => {
      if (evt) cam1Events.push(evt);
    });
    const unsub2 = detectionWebSocketService.subscribeCamera('Cam-2', (evt) => {
      if (evt) cam2Events.push(evt);
    });

    vi.advanceTimersByTime(20);
    const wsInstance = MockWebSocket.instances[0];

    wsInstance.emitMessage({
      camera_id: 'Cam-1',
      frame: { id: 1, timestamp: 1720000000.1, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.9,
          bbox: { x1: 0, y1: 0, x2: 100, y2: 100 },
        },
      ],
    });

    expect(cam1Events.length).toBe(1);
    expect(cam2Events.length).toBe(0);

    unsub1();
    unsub2();
  });
});
