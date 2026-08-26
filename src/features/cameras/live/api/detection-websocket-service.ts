import type {
  BoundingBox,
  Detection,
  DetectionEvent,
  FrameInfo,
  IncomingWebSocketMessage,
  WebSocketClientAction,
} from '../types/detection-types';

type DetectionListener = (event: DetectionEvent | null) => void;
type ConnectionStatusListener = (connected: boolean) => void;
type AckListener = (subscribedCameras: string[]) => void;
type ErrorListener = (message: string) => void;

interface CameraState {
  lastFrameId: number;
  lastFrameTimestamp: number;
  latestEvent: DetectionEvent | null;
  staleTimer: number | null;
}

/**
 * Normalizes an identifier (e.g. rtsp://192.168.1.38:8554/stream1 -> stream1)
 */
export function normalizeCameraIdentifier(id: string): string {
  if (!id) return '';
  const trimmed = id.trim().toLowerCase();
  const clean = trimmed.split('?')[0].replace(/\/+$/, '');
  const lastSegment = clean.split('/').pop() || clean;
  return lastSegment.replace(/[^a-z0-9_-]/g, '_');
}

class DetectionWebSocketService {
  private ws: WebSocket | null = null;
  private isConnecting = false;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingInterval: number | null = null;
  private idleDisconnectTimer: number | null = null;
  private isConnected = false;

  // Active camera subscriptions from UI components: alias -> reference count
  private activeSubscriptions = new Map<string, number>();
  // Alias -> Set of listener callbacks
  private listeners = new Map<string, Set<DetectionListener>>();
  private statusListeners = new Set<ConnectionStatusListener>();
  private ackListeners = new Set<AckListener>();
  private errorListeners = new Set<ErrorListener>();

  // State tracking per camera alias
  private cameraStates = new Map<string, CameraState>();
  private staleTimeoutMs = 2000;
  private reconnectResetTimer: number | null = null;

  /**
   * Generates WebSocket URL from VITE_REALTIME_WS_URL, test runner, or explicit config.
   * Returns null when real detection service is not configured or disabled.
   */
  private getWebSocketUrl(): string | null {
    // 1. Explicit disable flags
    const rawWsUrl =
      (import.meta.env.VITE_REALTIME_WS_URL as string | undefined) ||
      (import.meta.env.VITE_APP_REALTIME_WS_URL as string | undefined);

    if (
      rawWsUrl === 'disabled' ||
      rawWsUrl === 'none' ||
      rawWsUrl === 'false' ||
      import.meta.env.VITE_ENABLE_REALTIME_DETECTIONS === 'false'
    ) {
      return null;
    }

    // 2. Custom WebSocket URL from env (takes precedence if explicitly set)
    if (rawWsUrl?.trim()) {
      return rawWsUrl.trim();
    }

    // 3. For test / Vitest runner environments, allow same-origin fallback
    if (
      typeof process !== 'undefined' &&
      (process.env?.NODE_ENV === 'test' || process.env?.VITEST)
    ) {
      if (
        typeof window !== 'undefined' &&
        window.location &&
        window.location.host
      ) {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${proto}//${window.location.host}/ws/detections`;
      }
      return 'ws://localhost:8000/ws/detections';
    }

    // 4. In browser environment, only attempt same-origin if explicitly enabled
    if (import.meta.env.VITE_ENABLE_REALTIME_DETECTIONS === 'true') {
      if (
        typeof window !== 'undefined' &&
        window.location &&
        window.location.host
      ) {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${proto}//${window.location.host}/ws/detections`;
      }
    }

    // If real detection service is not configured on the backend, do not attempt connection
    return null;
  }

  public setStaleTimeout(ms: number) {
    this.staleTimeoutMs = Math.max(500, ms);
  }

  /**
   * Connect to WebSocket server using configured URL
   */
  public connect() {
    // Clear any pending idle disconnect
    if (this.idleDisconnectTimer !== null) {
      window.clearTimeout(this.idleDisconnectTimer);
      this.idleDisconnectTimer = null;
    }

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (typeof WebSocket === 'undefined') {
      console.warn(
        '[DetectionWS] WebSocket is not supported in this environment.',
      );
      return;
    }

    const url = this.getWebSocketUrl();
    if (!url) {
      this.isConnecting = false;
      this.isConnected = false;
      return;
    }

    this.isConnecting = true;
    console.log(`[DetectionWS] Connecting to ${url}`);

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.isConnecting = false;
        this.isConnected = true;
        this.notifyStatusListeners(true);
        console.log('[DetectionWS] WebSocket connected');

        // Reset reconnect attempts after staying connected
        if (this.reconnectResetTimer !== null) {
          window.clearTimeout(this.reconnectResetTimer);
        }
        this.reconnectResetTimer = window.setTimeout(() => {
          this.reconnectAttempt = 0;
          this.reconnectResetTimer = null;
        }, 5000);

        // Start heartbeat keepalive
        this.startHeartbeat();

        // Send active camera subscriptions
        this.syncSubscriptions();
      };

      socket.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data) as IncomingWebSocketMessage;
          this.handleIncomingMessage(data);
        } catch (err) {
          console.error(
            '[DetectionWS] Failed to parse detection message JSON:',
            err,
          );
        }
      };

      socket.onerror = (event) => {
        console.error('[DetectionWS] WebSocket error:', event);
      };

      socket.onclose = (event) => {
        const code = (event as { code?: number })?.code ?? 1000;
        const rawReason = (event as { reason?: string })?.reason;
        const reasonStr = rawReason ? `, reason=${rawReason}` : '';
        console.log(`[DetectionWS] WebSocket closed: code=${code}${reasonStr}`);

        this.isConnecting = false;
        this.isConnected = false;
        this.stopHeartbeat();
        this.notifyStatusListeners(false);
        this.scheduleReconnect();
      };
    } catch (err) {
      console.error('[DetectionWS] Failed to create WebSocket:', err);
      this.isConnecting = false;
      this.isConnected = false;
      this.scheduleReconnect();
    }
  }

  /**
   * Safely disconnect and release resources without throwing in-flight handshake errors
   */
  public disconnect() {
    this.stopHeartbeat();

    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.reconnectResetTimer !== null) {
      window.clearTimeout(this.reconnectResetTimer);
      this.reconnectResetTimer = null;
    }
    this.reconnectAttempt = 0;

    if (this.idleDisconnectTimer !== null) {
      window.clearTimeout(this.idleDisconnectTimer);
      this.idleDisconnectTimer = null;
    }

    for (const state of this.cameraStates.values()) {
      if (state.staleTimer !== null) {
        window.clearTimeout(state.staleTimer);
        state.staleTimer = null;
      }
    }

    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;

      if (socket.readyState === WebSocket.OPEN) {
        socket.close();
      } else if (socket.readyState === WebSocket.CONNECTING) {
        // Prevent "WebSocket is closed before the connection is established" warning
        socket.onopen = () => {
          try {
            socket.close();
          } catch {
            // ignore
          }
        };
      }
    }

    // Reset subscriber bookkeeping. disconnect() is only reached when the
    // subscription set is empty (or explicitly by tests), so dropping
    // listeners/states here cannot strand live subscribers.
    this.listeners.clear();
    this.activeSubscriptions.clear();
    this.cameraStates.clear();

    this.isConnected = false;
    this.isConnecting = false;
    this.notifyStatusListeners(false);
  }

  /**
   * Subscribe one or more camera aliases (e.g. id, name, RTSP stream name)
   */
  public subscribeCamera(
    cameraIds: string | string[],
    listener?: DetectionListener,
  ): () => void {
    // Cancel any pending idle disconnection
    if (this.idleDisconnectTimer !== null) {
      window.clearTimeout(this.idleDisconnectTimer);
      this.idleDisconnectTimer = null;
    }

    const rawIds = Array.isArray(cameraIds) ? cameraIds : [cameraIds];
    const idsToSubscribe = Array.from(
      new Set(
        rawIds
          .flatMap((id) => [id, normalizeCameraIdentifier(id)])
          .filter(Boolean),
      ),
    );

    if (idsToSubscribe.length === 0) return () => {};

    const newSubscribedIds: string[] = [];

    for (const id of idsToSubscribe) {
      const currentCount = this.activeSubscriptions.get(id) ?? 0;
      this.activeSubscriptions.set(id, currentCount + 1);

      if (currentCount === 0) {
        newSubscribedIds.push(id);
      }

      if (listener) {
        let camListeners = this.listeners.get(id);
        if (!camListeners) {
          camListeners = new Set();
          this.listeners.set(id, camListeners);
        }
        camListeners.add(listener);

        // Check if any alias already has cached state
        const currentState = this.cameraStates.get(id);
        if (currentState?.latestEvent) {
          listener(currentState.latestEvent);
        }
      }
    }

    // Ensure connection is active
    if (!this.isConnected && !this.isConnecting && this.getWebSocketUrl()) {
      this.connect();
    } else if (this.isConnected && newSubscribedIds.length > 0) {
      this.sendAction({
        action: 'subscribe',
        camera_ids: Array.from(new Set(['*', ...newSubscribedIds])),
      });
    }

    return () => {
      this.unsubscribeCamera(idsToSubscribe, listener);
    };
  }

  /**
   * Register a listen-only listener for camera identifiers without creating
   * a server-side subscription. Useful for resolving detections keyed by an
   * alias (e.g. RTSP stream name) while the canonical subscription uses the
   * database camera_id.
   */
  public registerListener(
    cameraIds: string | string[],
    listener: DetectionListener,
  ): () => void {
    const rawIds = Array.isArray(cameraIds) ? cameraIds : [cameraIds];
    const ids = Array.from(
      new Set(rawIds.flatMap((id) => [id, normalizeCameraIdentifier(id)])),
    );

    for (const id of ids) {
      let camListeners = this.listeners.get(id);
      if (!camListeners) {
        camListeners = new Set();
        this.listeners.set(id, camListeners);
      }
      camListeners.add(listener);

      const currentState = this.cameraStates.get(id);
      if (currentState?.latestEvent) {
        listener(currentState.latestEvent);
      }
    }

    return () => {
      for (const id of ids) {
        const camListeners = this.listeners.get(id);
        if (!camListeners) continue;
        camListeners.delete(listener);
        if (camListeners.size === 0) this.listeners.delete(id);
      }
    };
  }

  /**
   * Unsubscribe aliases
   */
  public unsubscribeCamera(
    cameraIds: string | string[],
    listener?: DetectionListener,
  ) {
    const rawIds = Array.isArray(cameraIds) ? cameraIds : [cameraIds];
    const idsToUnsub = Array.from(
      new Set(
        rawIds
          .flatMap((id) => [id, normalizeCameraIdentifier(id)])
          .filter(Boolean),
      ),
    );

    const releasedIds: string[] = [];

    for (const id of idsToUnsub) {
      if (listener) {
        const camListeners = this.listeners.get(id);
        if (camListeners) {
          camListeners.delete(listener);
          if (camListeners.size === 0) {
            this.listeners.delete(id);
          }
        }
      }

      const currentCount = this.activeSubscriptions.get(id) ?? 0;
      if (currentCount <= 1) {
        this.activeSubscriptions.delete(id);
        releasedIds.push(id);

        const state = this.cameraStates.get(id);
        if (state?.staleTimer !== null && state?.staleTimer !== undefined) {
          window.clearTimeout(state.staleTimer);
        }
        this.cameraStates.delete(id);
      } else {
        this.activeSubscriptions.set(id, currentCount - 1);
      }
    }

    if (this.isConnected && releasedIds.length > 0) {
      this.sendAction({
        action: 'unsubscribe',
        camera_ids: releasedIds,
      });
    }

    // If zero active subscriptions remain, schedule a graceful idle disconnect
    if (this.activeSubscriptions.size === 0) {
      if (this.idleDisconnectTimer !== null) {
        window.clearTimeout(this.idleDisconnectTimer);
      }
      this.idleDisconnectTimer = window.setTimeout(() => {
        this.idleDisconnectTimer = null;
        if (this.activeSubscriptions.size === 0) {
          this.disconnect();
        }
      }, 1500);
    }
  }

  public onConnectionStatusChange(
    listener: ConnectionStatusListener,
  ): () => void {
    this.statusListeners.add(listener);
    listener(this.isConnected);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  /** Listen for subscription acknowledgements from the server */
  public onSubscriptionAck(listener: AckListener): () => void {
    this.ackListeners.add(listener);
    return () => {
      this.ackListeners.delete(listener);
    };
  }

  /** Listen for server-sent protocol errors */
  public onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  /** Send an explicit subscribe action for the given camera UUIDs */
  public subscribe(cameraIds: string[]) {
    const newIds: string[] = [];
    for (const id of cameraIds) {
      if (!id) continue;
      const current = this.activeSubscriptions.get(id) ?? 0;
      this.activeSubscriptions.set(id, current + 1);
      if (current === 0) newIds.push(id);
    }
    if (!this.isConnected && !this.isConnecting && this.getWebSocketUrl()) {
      this.connect();
    } else if (this.isConnected && newIds.length > 0) {
      this.sendAction({ action: 'subscribe', camera_ids: newIds });
    }
  }

  /** Send an explicit unsubscribe action for the given camera UUIDs */
  public unsubscribe(cameraIds: string[]) {
    this.unsubscribeCamera(cameraIds);
  }

  /**
   * Replace the full subscription set with the supplied UUID list.
   * Used after reconnect or when the complete desired camera set changes.
   */
  public setSubscriptions(cameraIds: string[]) {
    const desired = Array.from(
      new Set(cameraIds.flatMap((id) => [id, normalizeCameraIdentifier(id)])),
    ).filter(Boolean);

    // Drop local subscriptions not in the desired set
    for (const id of Array.from(this.activeSubscriptions.keys())) {
      if (!desired.includes(id)) {
        this.activeSubscriptions.delete(id);
        this.listeners.delete(id);
        const state = this.cameraStates.get(id);
        if (state?.staleTimer) window.clearTimeout(state.staleTimer);
        this.cameraStates.delete(id);
      }
    }

    for (const id of desired) {
      if (!this.activeSubscriptions.has(id)) {
        this.activeSubscriptions.set(id, 0);
      }
    }

    if (!this.isConnected && !this.isConnecting) {
      this.connect();
    } else {
      this.syncSubscriptions();
    }
  }

  /** Send a heartbeat ping immediately (the interval also pings every 30s) */
  public ping() {
    this.sendAction({ action: 'ping' });
  }

  public getLatestDetection(cameraId: string): DetectionEvent | null {
    if (!cameraId) return null;
    const direct = this.cameraStates.get(cameraId);
    if (direct?.latestEvent) return direct.latestEvent;

    const normalized = normalizeCameraIdentifier(cameraId);
    const normState = this.cameraStates.get(normalized);
    return normState?.latestEvent ?? null;
  }

  private sendAction(action: WebSocketClientAction) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      this.ws.send(JSON.stringify(action));
    } catch (err) {
      console.error(
        '[DetectionWS] Failed to send WebSocket action:',
        action,
        err,
      );
    }
  }

  private syncSubscriptions() {
    const cameraIds = Array.from(this.activeSubscriptions.keys());
    if (cameraIds.length > 0) {
      this.sendAction({
        action: 'set_subscriptions',
        camera_ids: Array.from(new Set(['*', ...cameraIds])),
      });
    }
  }

  private handleIncomingMessage(msg: IncomingWebSocketMessage) {
    if (!msg || typeof msg !== 'object') return;

    const action =
      (msg as { action?: unknown }).action || (msg as { type?: unknown }).type;
    if (action === 'pong') {
      return;
    }

    // Server confirmed the active subscription set
    if (action === 'subscription_ack') {
      const cameras =
        (msg as { subscribed_cameras?: unknown }).subscribed_cameras ||
        (msg as { camera_ids?: unknown }).camera_ids;
      if (Array.isArray(cameras)) {
        for (const listener of this.ackListeners) {
          try {
            listener(cameras.filter((c): c is string => typeof c === 'string'));
          } catch (err) {
            console.error('[DetectionWS] Error in ack listener:', err);
          }
        }
      }
      return;
    }

    // Server reported a protocol-level error
    if (action === 'error') {
      const message = (msg as { message?: unknown }).message;
      const text =
        typeof message === 'string' && message.trim().length > 0
          ? message
          : 'Unknown detection server error';
      console.error('[DetectionWS] Server error:', text);
      for (const listener of this.errorListeners) {
        try {
          listener(text);
        } catch (err) {
          console.error('[DetectionWS] Error in error listener:', err);
        }
      }
      return;
    }

    const rawData =
      action === 'detection' && (msg as Record<string, unknown>).data
        ? ((msg as Record<string, unknown>).data as Record<string, unknown>)
        : (msg as Record<string, unknown>);

    if (
      rawData &&
      typeof rawData === 'object' &&
      'camera_id' in rawData &&
      ('frame' in rawData || 'frame_id' in rawData || 'detections' in rawData)
    ) {
      const raw = rawData;
      let frame: FrameInfo;
      if (raw.frame && typeof raw.frame === 'object') {
        frame = raw.frame as FrameInfo;
      } else {
        frame = {
          id: typeof raw.frame_id === 'number' ? raw.frame_id : 1,
          timestamp:
            typeof raw.frame_timestamp === 'number'
              ? raw.frame_timestamp
              : Date.now() / 1000,
          width: typeof raw.width === 'number' ? raw.width : 1920,
          height: typeof raw.height === 'number' ? raw.height : 1080,
        };
      }

      const rawDetections = Array.isArray(raw.detections) ? raw.detections : [];
      const normalizedDetections: Detection[] = rawDetections.map(
        (det: any, idx: number) => {
          let bbox: BoundingBox;
          if (det.bbox) {
            if ('x_min' in det.bbox && !('x1' in det.bbox)) {
              const sourceW = frame.width || 1920;
              const sourceH = frame.height || 1080;
              const isNorm = det.bbox.x_max <= 1.0 && det.bbox.y_max <= 1.0;
              bbox = {
                x1: isNorm ? det.bbox.x_min * sourceW : det.bbox.x_min,
                y1: isNorm ? det.bbox.y_min * sourceH : det.bbox.y_min,
                x2: isNorm ? det.bbox.x_max * sourceW : det.bbox.x_max,
                y2: isNorm ? det.bbox.y_max * sourceH : det.bbox.y_max,
              };
            } else {
              bbox = {
                x1: det.bbox.x1 ?? det.bbox.x ?? 0,
                y1: det.bbox.y1 ?? det.bbox.y ?? 0,
                x2: det.bbox.x2 ?? (det.bbox.x ?? 0) + (det.bbox.w ?? 0),
                y2: det.bbox.y2 ?? (det.bbox.y ?? 0) + (det.bbox.h ?? 0),
              };
            }
          } else {
            bbox = { x1: 0, y1: 0, x2: 0, y2: 0 };
          }

          return {
            class_id: typeof det.class_id === 'number' ? det.class_id : idx,
            class_name: String(det.class_name || 'object'),
            confidence:
              typeof det.confidence === 'number' ? det.confidence : 1.0,
            bbox,
          };
        },
      );

      const event: DetectionEvent = {
        camera_id: String(raw.camera_id),
        frame,
        detections: normalizedDetections,
      };
      this.processDetectionEvent(event);
    }
  }

  private processDetectionEvent(event: DetectionEvent) {
    const { camera_id, frame } = event;
    if (!camera_id || !frame) return;

    const normalizedId = normalizeCameraIdentifier(camera_id);
    const keys = Array.from(new Set([camera_id, normalizedId]));
    let deliveredKeys: string[] | null = null;

    for (const key of keys) {
      let state = this.cameraStates.get(key);
      if (!state) {
        state = {
          lastFrameId: -1,
          lastFrameTimestamp: 0,
          latestEvent: null,
          staleTimer: null,
        };
        this.cameraStates.set(key, state);
      }

      // Frame ordering check
      if (
        typeof frame.id === 'number' &&
        state.lastFrameId >= 0 &&
        frame.id < state.lastFrameId
      ) {
        continue;
      }

      deliveredKeys = deliveredKeys ?? [];
      deliveredKeys.push(key);

      if (typeof frame.id === 'number') {
        state.lastFrameId = frame.id;
      }
      if (typeof frame.timestamp === 'number') {
        state.lastFrameTimestamp = frame.timestamp;
      }

      state.latestEvent = event;

      // Stale timer cleanup & reset
      if (state.staleTimer !== null) {
        window.clearTimeout(state.staleTimer);
        state.staleTimer = null;
      }

      if (Array.isArray(event.detections) && event.detections.length > 0) {
        state.staleTimer = window.setTimeout(() => {
          this.handleStaleTimeout(key);
        }, this.staleTimeoutMs);
      }
    }

    if (deliveredKeys && deliveredKeys.length > 0) {
      this.notifyCameraListeners(deliveredKeys, event);
    }
  }

  private handleStaleTimeout(key: string) {
    const state = this.cameraStates.get(key);
    if (!state) return;

    state.staleTimer = null;
    if (state.latestEvent && state.latestEvent.detections.length > 0) {
      const clearedEvent: DetectionEvent = {
        camera_id: state.latestEvent.camera_id,
        frame: {
          ...state.latestEvent.frame,
          timestamp: Date.now() / 1000,
        },
        detections: [],
      };
      state.latestEvent = clearedEvent;
      this.notifyCameraListeners([key], clearedEvent);
    }
  }

  private notifyCameraListeners(keys: string[], event: DetectionEvent | null) {
    const targetListeners = new Set<DetectionListener>();

    for (const key of keys) {
      const camListeners = this.listeners.get(key);
      if (camListeners) {
        for (const listener of camListeners) {
          targetListeners.add(listener);
        }
      }
    }

    // 1. Wildcard listeners
    const wildcardListeners = this.listeners.get('*');
    if (wildcardListeners) {
      for (const listener of wildcardListeners) {
        targetListeners.add(listener);
      }
    }

    // 2. Resilient fallback matching (e.g. 'Cam-1' matches active single camera player or 'cama' / 'stream1')
    if (targetListeners.size === 0) {
      const allUniqueListeners = new Set<DetectionListener>();
      for (const set of this.listeners.values()) {
        for (const l of set) {
          allUniqueListeners.add(l);
        }
      }

      // If only 1 camera player component is active in the application, forward directly
      if (allUniqueListeners.size === 1) {
        for (const l of allUniqueListeners) {
          targetListeners.add(l);
        }
      } else {
        // Multi-camera matching
        for (const [registeredKey, camListeners] of this.listeners.entries()) {
          const normReg = normalizeCameraIdentifier(registeredKey).replace(
            /[^a-z0-9]/g,
            '',
          );
          for (const k of keys) {
            const normK = normalizeCameraIdentifier(k).replace(
              /[^a-z0-9]/g,
              '',
            );
            if (
              normReg &&
              normK &&
              (normReg === normK ||
                normReg.includes(normK) ||
                normK.includes(normReg))
            ) {
              for (const listener of camListeners) {
                targetListeners.add(listener);
              }
            }
          }
        }
      }
    }

    for (const listener of targetListeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[DetectionWS] Error in detection listener:', err);
      }
    }
  }

  private notifyStatusListeners(connected: boolean) {
    for (const listener of this.statusListeners) {
      try {
        listener(connected);
      } catch (err) {
        console.error('[DetectionWS] Error in status listener:', err);
      }
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingInterval = window.setInterval(() => {
      this.sendAction({ action: 'ping' });
    }, 30000);
  }

  private stopHeartbeat() {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    if (this.activeSubscriptions.size === 0) return;
    if (!this.getWebSocketUrl()) return;

    // Standard exponential backoff (1s, 2s, 4s, 8s, 10s), then 30s quiet interval after repeated failures
    const delay =
      this.reconnectAttempt >= 5
        ? 30000
        : Math.min(1000 * 2 ** this.reconnectAttempt, 10000);
    this.reconnectAttempt += 1;
    console.log(
      `[DetectionWS] Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempt})`,
    );

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }
}

export const detectionWebSocketService = new DetectionWebSocketService();
