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
 * NATS subject names may only contain letters, digits, dots, underscores,
 * hyphens, and the wildcard tokens `*` / `>` (as standalone dot-delimited
 * tokens). Colons, slashes, `@`, spaces, etc. are illegal and will cause
 * the NATS server to immediately close the connection with a protocol
 * violation (code 1002) the moment it parses a SUB line containing them.
 * Camera identifiers sometimes arrive as full RTSP/HTTP URLs (a caller
 * bug elsewhere), so every subject must be validated before it is ever
 * placed on the wire — one bad SUB kills the whole session for every
 * other camera sharing that connection, not just the offending one.
 */
export function isValidNatsSubject(subject: string): boolean {
  if (!subject) return false;
  return /^[A-Za-z0-9_.-]+$|^[A-Za-z0-9_.-]*\*$|^[A-Za-z0-9_.-]*>$/.test(
    subject,
  );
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

const toPositiveDimension = (value: unknown): number | undefined => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  }
  return undefined;
};

const parseResolutionString = (
  value: unknown,
): { width: number; height: number } | null => {
  if (typeof value !== 'string') return null;
  const match = value
    .trim()
    .match(/^(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { width, height };
};

const pickDimensionPair = (
  candidates: Array<{ w: unknown; h: unknown }>,
): { width: number; height: number } | null => {
  for (const { w, h } of candidates) {
    const width = toPositiveDimension(w);
    const height = toPositiveDimension(h);
    if (width !== undefined && height !== undefined) {
      return { width, height };
    }
  }
  return null;
};

const resolveFrameDimensions = (
  raw: Record<string, any>,
  msgObj: Record<string, unknown>,
): { width: number; height: number; hasExplicitDimensions: boolean } => {
  const rawFrame =
    raw.frame && typeof raw.frame === 'object'
      ? (raw.frame as Record<string, unknown>)
      : undefined;
  const telemetryList = Array.isArray(raw.telemetry)
    ? (raw.telemetry as Array<Record<string, any>>)
    : [];

  // Prefer explicit media_width / media_height (the exact inference/snapshot frame space),
  // then frame/media width & height, then resolution strings.
  const mediaPair = pickDimensionPair([
    { w: raw.media_width, h: raw.media_height },
    { w: rawFrame?.media_width, h: rawFrame?.media_height },
    { w: raw.media?.media_width, h: raw.media?.media_height },
    { w: raw.source?.media?.media_width, h: raw.source?.media?.media_height },
    { w: raw.source?.frame?.media_width, h: raw.source?.frame?.media_height },
    { w: msgObj.media_width, h: msgObj.media_height },
    ...telemetryList.map((tel) => ({
      w: tel?.media_width,
      h: tel?.media_height,
    })),
  ]);
  if (mediaPair) {
    return { ...mediaPair, hasExplicitDimensions: true };
  }

  const framePair = pickDimensionPair([
    { w: rawFrame?.width, h: rawFrame?.height },
    { w: raw.source?.frame?.width, h: raw.source?.frame?.height },
    { w: raw.media?.width, h: raw.media?.height },
    { w: raw.source?.media?.width, h: raw.source?.media?.height },
    { w: raw.frame_width, h: raw.frame_height },
    { w: raw.width, h: raw.height },
    { w: msgObj.frame_width, h: msgObj.frame_height },
    { w: msgObj.width, h: msgObj.height },
    ...telemetryList.flatMap((tel) => [
      { w: tel?.frame?.width, h: tel?.frame?.height },
      { w: tel?.frame_width, h: tel?.frame_height },
      { w: tel?.width, h: tel?.height },
    ]),
  ]);
  if (framePair) {
    return { ...framePair, hasExplicitDimensions: true };
  }

  const resStrings = [
    raw.media_resolution,
    raw.resolution,
    rawFrame?.resolution,
    raw.media?.resolution,
    raw.source?.media?.resolution,
    msgObj.resolution,
  ];
  for (const res of resStrings) {
    const parsed = parseResolutionString(res);
    if (parsed) {
      return { ...parsed, hasExplicitDimensions: true };
    }
  }

  return { width: 1920, height: 1080, hasExplicitDimensions: false };
};

/**
 * Safely parses and normalizes raw bounding box inputs:
 * 1. Array tuple format [x1, y1, x2, y2] (e.g. [997, 137, 1336, 507] or [0.5, 0.1, 0.7, 0.5])
 * 2. Object formats: { x_min, y_min, x_max, y_max }, { xmin, ymin, xmax, ymax }, { x, y, w, h }, { x1, y1, x2, y2 }
 */
export function parseBoundingBox(
  rawBbox: unknown,
  frameWidth = 1920,
  frameHeight = 1080,
): BoundingBox {
  if (!rawBbox) return { x1: 0, y1: 0, x2: 0, y2: 0 };

  const sourceW = frameWidth > 0 ? frameWidth : 1920;
  const sourceH = frameHeight > 0 ? frameHeight : 1080;

  // Some producers serialize bbox as a JSON string. Parse it before
  // handling the supported array/object representations below.
  if (typeof rawBbox === 'string') {
    try {
      return parseBoundingBox(JSON.parse(rawBbox), sourceW, sourceH);
    } catch {
      return { x1: 0, y1: 0, x2: 0, y2: 0 };
    }
  }

  // 1. Array format [x1, y1, x2, y2] or [xmin, ymin, xmax, ymax]
  if (Array.isArray(rawBbox) && rawBbox.length >= 4) {
    const b0 =
      typeof rawBbox[0] === 'number' && !Number.isNaN(rawBbox[0])
        ? rawBbox[0]
        : 0;
    const b1 =
      typeof rawBbox[1] === 'number' && !Number.isNaN(rawBbox[1])
        ? rawBbox[1]
        : 0;
    const b2 =
      typeof rawBbox[2] === 'number' && !Number.isNaN(rawBbox[2])
        ? rawBbox[2]
        : 0;
    const b3 =
      typeof rawBbox[3] === 'number' && !Number.isNaN(rawBbox[3])
        ? rawBbox[3]
        : 0;

    // Check if normalized (< 1.0)
    const isNorm =
      b0 <= 1.0 &&
      b1 <= 1.0 &&
      b2 <= 1.0 &&
      b3 <= 1.0 &&
      (b0 > 0 || b1 > 0 || b2 > 0 || b3 > 0);
    return {
      x1: isNorm ? b0 * sourceW : b0,
      y1: isNorm ? b1 * sourceH : b1,
      x2: isNorm ? b2 * sourceW : b2,
      y2: isNorm ? b3 * sourceH : b3,
    };
  }

  if (typeof rawBbox === 'object') {
    const obj = rawBbox as Record<string, unknown>;

    // Also accept common detector names such as xyxy and left/top/right/bottom.
    const xyxy = obj.xyxy;
    if (Array.isArray(xyxy) && xyxy.length >= 4) {
      return parseBoundingBox(xyxy, sourceW, sourceH);
    }

    // 2. { x_min, y_min, x_max, y_max } or { xmin, ymin, xmax, ymax }
    const xmin =
      typeof obj.x_min === 'number'
        ? obj.x_min
        : typeof obj.xmin === 'number'
          ? obj.xmin
          : undefined;
    const ymin =
      typeof obj.y_min === 'number'
        ? obj.y_min
        : typeof obj.ymin === 'number'
          ? obj.ymin
          : undefined;
    const xmax =
      typeof obj.x_max === 'number'
        ? obj.x_max
        : typeof obj.xmax === 'number'
          ? obj.xmax
          : undefined;
    const ymax =
      typeof obj.y_max === 'number'
        ? obj.y_max
        : typeof obj.ymax === 'number'
          ? obj.ymax
          : undefined;

    if (
      xmin !== undefined &&
      ymin !== undefined &&
      xmax !== undefined &&
      ymax !== undefined
    ) {
      const isNorm =
        xmax <= 1.0 &&
        ymax <= 1.0 &&
        (xmin > 0 || ymin > 0 || xmax > 0 || ymax > 0);
      return {
        x1: isNorm ? xmin * sourceW : xmin,
        y1: isNorm ? ymin * sourceH : ymin,
        x2: isNorm ? xmax * sourceW : xmax,
        y2: isNorm ? ymax * sourceH : ymax,
      };
    }

    // 3. { x, y, w, h } or { x, y, width, height } or { x1, y1, x2, y2 }
    const x1 =
      typeof obj.x1 === 'number'
        ? obj.x1
        : typeof obj.left === 'number'
          ? obj.left
          : typeof obj.x === 'number'
            ? obj.x
            : 0;
    const y1 =
      typeof obj.y1 === 'number'
        ? obj.y1
        : typeof obj.top === 'number'
          ? obj.top
          : typeof obj.y === 'number'
            ? obj.y
            : 0;
    const w =
      typeof obj.w === 'number'
        ? obj.w
        : typeof obj.width === 'number'
          ? obj.width
          : undefined;
    const h =
      typeof obj.h === 'number'
        ? obj.h
        : typeof obj.height === 'number'
          ? obj.height
          : undefined;
    const x2 =
      typeof obj.x2 === 'number'
        ? obj.x2
        : typeof obj.right === 'number'
          ? obj.right
          : w !== undefined
            ? x1 + w
            : x1;
    const y2 =
      typeof obj.y2 === 'number'
        ? obj.y2
        : typeof obj.bottom === 'number'
          ? obj.bottom
          : h !== undefined
            ? y1 + h
            : y1;

    return { x1, y1, x2, y2 };
  }

  return { x1: 0, y1: 0, x2: 0, y2: 0 };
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
  private staleTimeoutMs = 1200;
  private reconnectResetTimer: number | null = null;
  private isNatsProtocol = false;
  private isNatsHandshakeComplete = false;
  private natsSid = 1;
  private natsBuffer = new Uint8Array(0);

  private sendNatsCommand(cmd: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        const payload = cmd.endsWith('\r\n') ? cmd : `${cmd}\r\n`;
        // NATS requires binary WebSocket frames only — a JS string here
        // sends as a TEXT frame, which NATS rejects.
        this.ws.send(new TextEncoder().encode(payload));
      } catch (err) {
        console.error('[DetectionWS] Failed to send NATS command:', cmd, err);
      }
    }
  }

  private appendNatsBytes(chunk: Uint8Array): void {
    if (chunk.length === 0) {
      return;
    }

    const combined = new Uint8Array(this.natsBuffer.length + chunk.length);

    combined.set(this.natsBuffer, 0);
    combined.set(chunk, this.natsBuffer.length);

    this.natsBuffer = combined;
  }

  private processNatsBuffer(): void {
    const decoder = new TextDecoder();

    while (this.natsBuffer.length > 0) {
      let lineEnd = -1;
      let newlineLength = 0;

      for (let i = 0; i < this.natsBuffer.length; i += 1) {
        if (this.natsBuffer[i] !== 10) {
          continue;
        }

        if (i > 0 && this.natsBuffer[i - 1] === 13) {
          lineEnd = i - 1;
          newlineLength = 2;
        } else {
          lineEnd = i;
          newlineLength = 1;
        }

        break;
      }

      if (lineEnd === -1) {
        return;
      }

      const line = decoder.decode(this.natsBuffer.slice(0, lineEnd)).trim();

      this.natsBuffer = this.natsBuffer.slice(lineEnd + newlineLength);

      if (!line) {
        continue;
      }

      if (line.startsWith('INFO ')) {
        this.isNatsProtocol = true;

        this.sendNatsCommand(
          'CONNECT ' +
            JSON.stringify({
              verbose: false,
              pedantic: false,
              tls_required: false,
              name: 'atomo-vision-frontend',
              lang: 'typescript',
              version: '1.0.0',
              protocol: 1,
            }),
        );

        this.isNatsHandshakeComplete = true;
        this.syncSubscriptions();

        continue;
      }

      if (line === 'PING') {
        this.sendNatsCommand('PONG');
        continue;
      }

      if (line.startsWith('+OK') || line.startsWith('-ERR')) {
        if (line.startsWith('-ERR')) {
          console.warn('[DetectionWS] NATS Server reported:', line);
        }

        continue;
      }

      if (line.startsWith('MSG ')) {
        const parts = line.split(/\s+/);
        const subject = parts[1] || 'person.detection';

        const byteCount = Number.parseInt(parts[parts.length - 1], 10);

        if (!Number.isFinite(byteCount) || byteCount < 0) {
          console.warn('[DetectionWS] Invalid NATS MSG header:', line);
          continue;
        }

        if (this.natsBuffer.length < byteCount + 2) {
          const headerBytes = new TextEncoder().encode(`${line}\r\n`);

          const restored = new Uint8Array(
            headerBytes.length + this.natsBuffer.length,
          );

          restored.set(headerBytes, 0);
          restored.set(this.natsBuffer, headerBytes.length);

          this.natsBuffer = restored;

          return;
        }

        const payloadBytes = this.natsBuffer.slice(0, byteCount);

        const payload = decoder.decode(payloadBytes);

        this.natsBuffer = this.natsBuffer.slice(byteCount);

        if (
          this.natsBuffer.length >= 2 &&
          this.natsBuffer[0] === 13 &&
          this.natsBuffer[1] === 10
        ) {
          this.natsBuffer = this.natsBuffer.slice(2);
        } else if (this.natsBuffer.length >= 1 && this.natsBuffer[0] === 10) {
          this.natsBuffer = this.natsBuffer.slice(1);
        } else {
          console.warn('[DetectionWS] NATS payload missing CRLF terminator');
        }

        try {
          const data = JSON.parse(payload) as IncomingWebSocketMessage;

          this.handleIncomingMessage(data, subject);
        } catch (parseErr) {
          console.warn(
            '[DetectionWS] Failed to parse complete NATS payload:',
            parseErr,
          );

          console.warn(
            '[DetectionWS] Payload byte length:',
            payloadBytes.length,
          );

          console.warn('[DetectionWS] Payload tail:', payload.slice(-300));
        }

        continue;
      }

      if (line.startsWith('{') || line.startsWith('[')) {
        try {
          const data = JSON.parse(line) as IncomingWebSocketMessage;

          this.handleIncomingMessage(data);
        } catch (parseErr) {
          console.warn('[DetectionWS] Failed to parse JSON line:', parseErr);
        }

        continue;
      }

      console.debug('[DetectionWS] Ignoring NATS line:', line);
    }
  }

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

    // 2. For test / Vitest runner environments, allow standard test mock fallback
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

    // 3. Custom WebSocket URL from env (takes precedence in dev/prod)
    if (rawWsUrl?.trim()) {
      return rawWsUrl.trim();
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

    this.isNatsProtocol = Boolean(
      url.includes(':9222') || url.includes(':4222') || url.includes('nats'),
    );
    // Reset handshake state for this connection attempt — a fresh WebSocket
    // means a fresh NATS session, so any handshake completed on a previous
    // (now-dead) connection must not leak forward.
    this.isNatsHandshakeComplete = false;
    this.natsSid = 1;
    this.natsBuffer = new Uint8Array(0);

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.isConnecting = false;
        this.isConnected = true;
        this.notifyStatusListeners(true);
        console.log('[DetectionWS] WebSocket connected');

        // Wait for INFO before sending CONNECT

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

      socket.onmessage = async (event: MessageEvent) => {
        try {
          let bytes: Uint8Array;

          if (typeof event.data === 'string') {
            bytes = new TextEncoder().encode(event.data);
          } else if (event.data instanceof Blob) {
            bytes = new Uint8Array(await event.data.arrayBuffer());
          } else if (event.data instanceof ArrayBuffer) {
            bytes = new Uint8Array(event.data);
          } else {
            console.warn(
              '[DetectionWS] Unsupported WebSocket message type:',
              typeof event.data,
            );
            return;
          }

          if (bytes.length === 0) {
            return;
          }

          // NATS protocol.
          //
          // WebSocket message boundaries are not NATS message
          // boundaries, so every chunk must be appended to the
          // persistent byte buffer.
          if (this.isNatsProtocol) {
            this.appendNatsBytes(bytes);
            this.processNatsBuffer();
            return;
          }

          // Detect NATS protocol before switching modes.
          const preview = new TextDecoder().decode(
            bytes.slice(0, Math.min(bytes.length, 64)),
          );

          if (
            preview.startsWith('INFO ') ||
            preview.startsWith('MSG ') ||
            preview.startsWith('PING') ||
            preview.startsWith('+OK') ||
            preview.startsWith('-ERR')
          ) {
            this.isNatsProtocol = true;

            this.appendNatsBytes(bytes);
            this.processNatsBuffer();

            return;
          }

          // Standard JSON WebSocket / FastAPI.
          const text = new TextDecoder().decode(bytes);

          if (!text.trim()) {
            return;
          }

          try {
            const data = JSON.parse(text) as IncomingWebSocketMessage;

            this.handleIncomingMessage(data);
          } catch (parseErr) {
            console.warn(
              '[DetectionWS] Failed to parse WebSocket JSON:',
              parseErr,
            );

            console.warn('[DetectionWS] Message length:', bytes.length);
          }
        } catch (err) {
          console.error(
            '[DetectionWS] Error handling incoming WebSocket message:',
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
      if (this.isNatsProtocol) {
        if (this.isNatsHandshakeComplete) {
          for (const id of newSubscribedIds) {
            if (isValidNatsSubject(id)) {
              this.sendNatsCommand(`SUB ${id} ${this.natsSid++}`);
            } else {
              console.warn(
                `[DetectionWS] Skipping SUB for invalid NATS subject (likely a URL, not a camera id): "${id}"`,
              );
            }
            const norm = normalizeCameraIdentifier(id);
            if (norm && norm !== id && isValidNatsSubject(norm)) {
              this.sendNatsCommand(`SUB ${norm} ${this.natsSid++}`);
            }
          }
        }
      } else {
        this.sendAction({
          action: 'subscribe',
          camera_ids: Array.from(new Set(['*', ...newSubscribedIds])),
        });
      }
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
    if (this.isNatsProtocol) {
      return;
    }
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
    const allIds = Array.from(new Set(['*', ...cameraIds]));
    const defaultTopic =
      (import.meta.env.VITE_REALTIME_DETECTION_TOPIC as string) ||
      'person.detection';

    if (this.isNatsProtocol) {
      // NEVER send SUB before the CONNECT handshake has completed — NATS
      // treats any protocol command sent before CONNECT as a protocol
      // violation and closes the socket (code 1002). onopen calls this
      // function optimistically before INFO/CONNECT have happened, so this
      // guard makes that call a no-op; the real sync runs once
      // isNatsHandshakeComplete flips to true after CONNECT is sent.
      if (!this.isNatsHandshakeComplete) {
        return;
      }
      // Send NATS SUB commands ONLY
      this.sendNatsCommand(`SUB ${defaultTopic} ${this.natsSid++}`);
      this.sendNatsCommand(`SUB person.> ${this.natsSid++}`);
      this.sendNatsCommand(`SUB detections.> ${this.natsSid++}`);
      // Master publishes live AI detections on devices.*.detections.
      // Subscribe to the hierarchy explicitly; SUB * only matches one token.
      this.sendNatsCommand(`SUB devices.> ${this.natsSid++}`);
      this.sendNatsCommand(`SUB * ${this.natsSid++}`);

      for (const id of allIds) {
        if (id !== '*') {
          if (isValidNatsSubject(id)) {
            this.sendNatsCommand(`SUB ${id} ${this.natsSid++}`);
          } else {
            console.warn(
              `[DetectionWS] Skipping SUB for invalid NATS subject (likely a URL, not a camera id): "${id}"`,
            );
          }
          const norm = normalizeCameraIdentifier(id);
          if (norm && norm !== id && isValidNatsSubject(norm)) {
            this.sendNatsCommand(`SUB ${norm} ${this.natsSid++}`);
          }
        }
      }
    } else {
      // Send standard JSON actions for FastAPI WebSocket servers
      this.sendAction({
        action: 'set_subscriptions',
        camera_ids: allIds,
      });
      this.sendAction({
        action: 'subscribe',
        camera_ids: allIds,
      });
    }
  }

  private handleIncomingMessage(
    msg: IncomingWebSocketMessage,
    msgSubject?: string,
  ) {
    if (!msg || typeof msg !== 'object') return;

    const action =
      (msg as { action?: unknown }).action ||
      (msg as { type?: unknown }).type ||
      (msg as { event?: unknown }).event;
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

    const msgObj = msg as Record<string, unknown>;
    const rawData =
      (action === 'detection' ||
        Boolean(msgObj.topic) ||
        Boolean(msgObj.data)) &&
      msgObj.data &&
      typeof msgObj.data === 'object'
        ? (msgObj.data as Record<string, unknown>)
        : msgObj;

    const topic =
      typeof rawData.topic === 'string'
        ? rawData.topic
        : typeof msgObj.topic === 'string'
          ? msgObj.topic
          : msgSubject || undefined;

    const raw = rawData as any;

    const isFaceMessage =
      String(
        raw.event_type || raw.event || raw.topic || msgObj.event_type || '',
      )
        .toLowerCase()
        .includes('face') ||
      String(raw.class_name || '')
        .toLowerCase()
        .includes('face') ||
      (Array.isArray(raw.telemetry) &&
        raw.telemetry.some((tel: any) =>
          String(tel?.event_type || tel?.event || tel?.class_name || '')
            .toLowerCase()
            .includes('face'),
        ));

    if (isFaceMessage) {
      console.log('[FACE BBOX][NATS]', {
        topic: msgSubject,
        event_type: raw.event_type || raw.event,
        camera_id:
          raw.source?.camera?.camera_id || raw.camera_id || raw.cameraId,
        frame_id: raw.frame_id || raw.frame?.id,
        telemetry: raw.telemetry,
      });
    }

    let rawDetections: any[] = [];
    if (Array.isArray(raw.telemetry)) {
      raw.telemetry.forEach((tel: any) => {
        // Master/model payloads use telemetry[].detections. Older payloads
        // used telemetry[].detection, so accept both.
        const objects = Array.isArray(tel.detections)
          ? tel.detections
          : Array.isArray(tel.detection)
            ? tel.detection
            : tel.detection && typeof tel.detection === 'object'
              ? [tel.detection]
              : Array.isArray(tel.value?.detections)
                ? tel.value.detections
                : tel.value?.detection &&
                    typeof tel.value.detection === 'object'
                  ? [tel.value.detection]
                  : [];

        objects.forEach((det: any) => {
          if (!det || typeof det !== 'object') return;
          rawDetections.push({
            ...det,
            class_name: det.class_name || tel.class_name,
            class_id:
              typeof det.class_id === 'number' ? det.class_id : tel.class_id,
          });
        });
      });
    } else {
      rawDetections = Array.isArray(raw.detections)
        ? raw.detections
        : Array.isArray(raw.objects)
          ? raw.objects
          : Array.isArray(raw.boxes)
            ? raw.boxes
            : Array.isArray(msgObj.detections)
              ? (msgObj.detections as unknown[])
              : Array.isArray(msgObj.objects)
                ? (msgObj.objects as unknown[])
                : Array.isArray(msgObj.boxes)
                  ? (msgObj.boxes as unknown[])
                  : Array.isArray(msg)
                    ? (msg as unknown[])
                    : [];
    }

    const hasCamera =
      Boolean(raw.source?.camera?.camera_id) ||
      'camera_id' in raw ||
      'camera_id' in msgObj ||
      'cameraId' in raw ||
      'cameraId' in msgObj ||
      'camera' in raw;
    const hasDetections =
      rawDetections.length > 0 ||
      'detections' in raw ||
      'detections' in msgObj ||
      'telemetry' in raw;
    const hasFrame = 'frame' in raw || 'frame_id' in raw || 'frame' in msgObj;

    if (
      raw &&
      typeof raw === 'object' &&
      (hasCamera || hasDetections || hasFrame || Boolean(topic))
    ) {
      let parsedTimestamp = Date.now() / 1000;
      if (raw.occurred_at && typeof raw.occurred_at === 'string') {
        const parsedTime = Date.parse(raw.occurred_at);
        if (!isNaN(parsedTime)) parsedTimestamp = parsedTime / 1000;
      }

      const resolvedDims = resolveFrameDimensions(raw, msgObj);
      const rawFrameObj =
        raw.frame && typeof raw.frame === 'object'
          ? (raw.frame as Record<string, unknown>)
          : undefined;
      const frame: FrameInfo = {
        id:
          typeof rawFrameObj?.id === 'number'
            ? rawFrameObj.id
            : typeof raw.frame_id === 'number'
              ? raw.frame_id
              : typeof msgObj.frame_id === 'number'
                ? msgObj.frame_id
                : 1,
        timestamp:
          typeof rawFrameObj?.timestamp === 'number'
            ? rawFrameObj.timestamp
            : typeof raw.frame_timestamp === 'number'
              ? raw.frame_timestamp
              : typeof msgObj.frame_timestamp === 'number'
                ? msgObj.frame_timestamp
                : parsedTimestamp,
        width: resolvedDims.width,
        height: resolvedDims.height,
        hasExplicitDimensions: resolvedDims.hasExplicitDimensions,
      };

      const normalizedDetections: Detection[] = rawDetections.map(
        (det: any, idx: number) => {
          const bbox = parseBoundingBox(
            det?.bbox || det?.box || det?.value?.bbox || det?.value?.box || det,
            frame.width,
            frame.height,
          );
          return {
            class_id: typeof det?.class_id === 'number' ? det.class_id : idx,
            class_name: String(
              det?.class_name ||
                det?.label ||
                det?.name ||
                det?.category ||
                'person',
            ),
            confidence:
              typeof det?.confidence === 'number'
                ? det.confidence
                : typeof det?.score === 'number'
                  ? det.score
                  : 1.0,
            bbox,
          };
        },
      );

      const resolvedCameraId = String(
        raw.source?.camera?.camera_id ||
          raw.camera_id ||
          raw.cameraId ||
          raw.camera ||
          msgObj.camera_id ||
          msgObj.cameraId ||
          (topic && topic.startsWith('devices.')
            ? topic.split('.')[1] || ''
            : topic && topic.includes('.') && !topic.startsWith('person')
              ? topic.split('.')[0]
              : '') ||
          '*',
      );

      const event: DetectionEvent = {
        camera_id: resolvedCameraId,
        topic,
        frame,
        detections: normalizedDetections,
      };

      if (
        normalizedDetections.some((det) =>
          String(det.class_name).toLowerCase().includes('face'),
        )
      ) {
        console.log('[FACE BBOX][PARSED]', {
          camera_id: resolvedCameraId,
          topic,
          frame,
          detections: normalizedDetections,
        });
      }

      this.processDetectionEvent(event);
    }
  }

  private processDetectionEvent(event: DetectionEvent) {
    const { camera_id, topic, frame } = event;
    if (!camera_id || !frame) return;

    const normalizedId = normalizeCameraIdentifier(camera_id);
    const keys = Array.from(
      new Set(
        [
          camera_id,
          normalizedId,
          topic,
          topic ? normalizeCameraIdentifier(topic) : '',
        ].filter((k): k is string => Boolean(k)),
      ),
    );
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

      // Do not globally reject an older frame for a camera.
      // Different AI models publish independently (person, vehicle, plate,
      // face, fire, etc.), so their frame counters can arrive out of order.
      // Rejecting by one shared camera frame counter can silently discard a
      // valid license-plate event behind a newer person/vehicle event.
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
      if (
        event.detections.some((det) =>
          String(det.class_name).toLowerCase().includes('face'),
        )
      ) {
        console.log('[FACE BBOX][ROUTED]', {
          camera_id,
          normalized_id: normalizedId,
          delivered_keys: deliveredKeys,
          listener_count: deliveredKeys.reduce(
            (count, key) => count + (this.listeners.get(key)?.size || 0),
            0,
          ),
          frame: event.frame,
          detections: event.detections,
        });
      }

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
    // Live detection routing is intentionally strict. A bbox from camera A
    // must never be delivered to camera B/C merely because their names,
    // stream aliases, or normalized identifiers happen to resemble each other.
    const targetListeners = new Set<DetectionListener>();

    for (const key of keys) {
      const camListeners = this.listeners.get(key);
      if (!camListeners) continue;

      for (const listener of camListeners) {
        targetListeners.add(listener);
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
      if (this.isNatsProtocol) {
        this.sendNatsCommand('PING');
      } else {
        this.sendAction({ action: 'ping' });
      }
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

    // Standard exponential backoff (1s, 2s, 4s, 8s, 10s), then 30s-60s quiet interval after repeated failures
    const delay =
      this.reconnectAttempt >= 15
        ? 60000
        : this.reconnectAttempt >= 5
          ? 30000
          : Math.min(1000 * 2 ** this.reconnectAttempt, 10000);
    this.reconnectAttempt += 1;
    if (import.meta.env?.DEV || this.reconnectAttempt <= 3) {
      console.log(
        `[DetectionWS] Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempt})`,
      );
    }

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  /**
   * Manually inject a detection event (used for verification or simulated preview)
   */
  public injectDetectionEvent(event: DetectionEvent) {
    this.processDetectionEvent(event);
  }
}

export const detectionWebSocketService = new DetectionWebSocketService();

// Attach global helper for quick diagnosis in browser console
if (typeof window !== 'undefined') {
  (window as any).__atomo_inject_test_detection = (cameraId = '*') => {
    detectionWebSocketService.injectDetectionEvent({
      camera_id: cameraId,
      topic: 'person.detection',
      frame: { id: 1, timestamp: Date.now() / 1000, width: 1920, height: 1080 },
      detections: [
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.94,
          bbox: { x1: 520, y1: 180, x2: 920, y2: 680 },
        },
        {
          class_id: 1,
          class_name: 'person',
          confidence: 0.88,
          bbox: { x1: 980, y1: 220, x2: 1340, y2: 640 },
        },
      ],
    });
    console.log(
      `[DetectionWS] Injected test detection boxes for camera '${cameraId}'`,
    );
  };
}
