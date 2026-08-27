import { useCallback, useEffect, useRef, useState } from 'react';

import type {
  ClientWebSocketMessage,
  DetectionData,
  ServerWebSocketMessage,
  StreamConnectionStatus,
} from '../types/detection-types';

export interface UseDetectionStreamOptions {
  /** Target camera ID (e.g., "Cam-1" or "*" for all cameras) */
  cameraId: string | string[];
  /** WebSocket Server URL. Defaults to env variable or ws://localhost:8000/ws/detections */
  wsUrl?: string;
  /** Whether the stream is actively enabled. Defaults to true */
  enabled?: boolean;
  /** Milliseconds before clearing bounding boxes if no frame arrives. Default 2500ms */
  staleTimeoutMs?: number;
  /** Heartbeat ping interval in milliseconds. Default 20000ms (0 to disable) */
  pingIntervalMs?: number;
}

export interface UseDetectionStreamReturn {
  /** Latest detection payload for the active camera */
  detection: DetectionData | null;
  /** WebSocket connection state */
  status: StreamConnectionStatus;
  /** Whether WebSocket is actively connected */
  isConnected: boolean;
  /** Manually trigger subscription update */
  subscribe: (cameraIds: string[]) => void;
  /** Manually send a ping */
  sendPing: () => void;
  /** Manually reconnect the socket */
  reconnect: () => void;
}

const DEFAULT_WS_URL =
  (typeof import.meta !== 'undefined' &&
    ((import.meta.env.VITE_REALTIME_WS_URL as string) ||
      (import.meta.env.VITE_DETECTION_WS_URL as string))) ||
  'ws://localhost:8000/ws/detections';

/**
 * Custom React hook that connects directly to the FastAPI live AI detection WebSocket,
 * auto-reconnects with exponential backoff + jitter on disconnect, and maintains active subscriptions.
 */
export function useDetectionStream({
  cameraId,
  wsUrl = DEFAULT_WS_URL,
  enabled = true,
  staleTimeoutMs = 2500,
  pingIntervalMs = 20000,
}: UseDetectionStreamOptions): UseDetectionStreamReturn {
  const [detection, setDetection] = useState<DetectionData | null>(null);
  const [status, setStatus] = useState<StreamConnectionStatus>('disconnected');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const staleTimerRef = useRef<number | null>(null);
  const isManuallyClosedRef = useRef(false);

  // Normalize camera IDs into array
  const targetCameraIds = useRef<string[]>([]);
  targetCameraIds.current = Array.isArray(cameraId) ? cameraId : [cameraId];

  const clearStaleTimer = useCallback(() => {
    if (staleTimerRef.current !== null) {
      window.clearTimeout(staleTimerRef.current);
      staleTimerRef.current = null;
    }
  }, []);

  const resetStaleTimer = useCallback(() => {
    clearStaleTimer();
    if (staleTimeoutMs > 0) {
      staleTimerRef.current = window.setTimeout(() => {
        setDetection(null);
      }, staleTimeoutMs);
    }
  }, [clearStaleTimer, staleTimeoutMs]);

  const sendMessage = useCallback((msg: ClientWebSocketMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const subscribe = useCallback(
    (cameraIds: string[]) => {
      sendMessage({
        action: 'subscribe',
        camera_ids: cameraIds,
      });
    },
    [sendMessage],
  );

  const sendPing = useCallback(() => {
    sendMessage({ action: 'ping' });
  }, [sendMessage]);

  const connect = useCallback(() => {
    if (!enabled || !wsUrl) return;

    // Clean up existing socket before reconnecting
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }

    setStatus(reconnectAttemptsRef.current > 0 ? 'reconnecting' : 'connecting');
    isManuallyClosedRef.current = false;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setStatus('connected');

        // 1. Send subscription on connection open
        if (targetCameraIds.current.length > 0) {
          ws.send(
            JSON.stringify({
              action: 'subscribe',
              camera_ids: targetCameraIds.current,
            }),
          );
        }

        // 2. Setup periodic heartbeat ping
        if (pingIntervalMs > 0) {
          if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ action: 'ping' }));
            }
          }, pingIntervalMs);
        }
      };

      ws.onmessage = (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as ServerWebSocketMessage;

          // Support topic-based, wrapped { action: "detection", data: {...} } and direct DetectionEvent
          let detectionPayload: DetectionData | null = null;
          const msgObj = payload as Record<string, unknown>;
          if (
            'action' in payload &&
            payload.action === 'detection' &&
            (payload as any).data
          ) {
            detectionPayload = (payload as any).data;
          } else if (
            ('camera_id' in msgObj || 'topic' in msgObj) &&
            ('frame' in msgObj || 'detections' in msgObj)
          ) {
            detectionPayload = payload as unknown as DetectionData;
          }

          if (detectionPayload) {
            const currentIds = targetCameraIds.current;
            const topic = (detectionPayload as any).topic;
            const matchesCamera =
              currentIds.includes('*') ||
              (detectionPayload.camera_id &&
                currentIds.includes(detectionPayload.camera_id)) ||
              (typeof topic === 'string' && currentIds.includes(topic));

            if (matchesCamera) {
              setDetection(detectionPayload);
              resetStaleTimer();
            }
          }
        } catch (err) {
          console.warn('[useDetectionStream] Malformed message received:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('[useDetectionStream] WebSocket error:', error);
      };

      ws.onclose = () => {
        if (pingIntervalRef.current) {
          clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = null;
        }

        if (!isManuallyClosedRef.current && enabled) {
          setStatus('reconnecting');
          // Exponential backoff with jitter (1s up to max 15s)
          const delay = Math.min(
            1000 * 2 ** reconnectAttemptsRef.current + Math.random() * 500,
            15000,
          );
          reconnectAttemptsRef.current += 1;

          reconnectTimerRef.current = window.setTimeout(() => {
            connect();
          }, delay);
        } else {
          setStatus('disconnected');
        }
      };
    } catch (err) {
      console.error('[useDetectionStream] Connection init failure:', err);
      setStatus('disconnected');
    }
  }, [enabled, wsUrl, pingIntervalMs, resetStaleTimer]);

  // Main lifecycle
  useEffect(() => {
    if (enabled) {
      connect();
    } else {
      setStatus('disconnected');
      setDetection(null);
    }

    return () => {
      isManuallyClosedRef.current = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
      }
      clearStaleTimer();

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, wsUrl, connect, clearStaleTimer]);

  // Handle dynamic camera subscription changes
  useEffect(() => {
    if (status === 'connected' && targetCameraIds.current.length > 0) {
      subscribe(targetCameraIds.current);
    }
  }, [cameraId, status, subscribe]);

  return {
    detection,
    status,
    isConnected: status === 'connected',
    subscribe,
    sendPing,
    reconnect: connect,
  };
}
