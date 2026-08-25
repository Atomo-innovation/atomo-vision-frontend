import { useCallback, useEffect, useMemo, useState } from 'react';

import type { DetectionEvent } from '../types/detection-types';

import { detectionWebSocketService } from './detection-websocket-service';

export interface UseCameraDetectionsOptions {
  /**
   * Canonical camera identifiers used for server-side subscription payloads.
   * Per the backend contract this must be the database camera_id (UUID).
   */
  cameraId: string | string[];
  /**
   * Additional alias identifiers to listen on without subscribing
   * (e.g. camera_name / RTSP stream name) so detections keyed by an alias
   * still resolve. Never sent in subscribe/unsubscribe payloads.
   */
  listenAliases?: string | string[];
  enabled?: boolean;
}

export interface UseCameraDetectionsReturn {
  detectionEvent: DetectionEvent | null;
  isConnected: boolean;
  /** Explicit protocol actions exposed per the backend WS contract */
  subscribe: (cameraIds: string[]) => void;
  unsubscribe: (cameraIds: string[]) => void;
  setSubscriptions: (cameraIds: string[]) => void;
  ping: () => void;
}

/**
 * Hook to subscribe a camera component to realtime detection events.
 * Multi-camera isolated: only updates when detection events for this specific cameraId/aliases arrive.
 */
export function useCameraDetections({
  cameraId,
  listenAliases,
  enabled = true,
}: UseCameraDetectionsOptions): UseCameraDetectionsReturn {
  const ids = useMemo(() => {
    const raw = Array.isArray(cameraId) ? cameraId : [cameraId];
    return raw.filter(Boolean);
  }, [cameraId]);

  const aliases = useMemo(() => {
    const raw = listenAliases
      ? Array.isArray(listenAliases)
        ? listenAliases
        : [listenAliases]
      : [];
    // Never include canonical subscription ids in the alias set
    const idSet = new Set(ids);
    return Array.from(new Set(raw.filter((a) => a && !idSet.has(a))));
  }, [listenAliases, ids]);

  const [detectionEvent, setDetectionEvent] = useState<DetectionEvent | null>(
    () => {
      if (!enabled || ids.length === 0) return null;
      for (const id of [...ids, ...aliases]) {
        const cached = detectionWebSocketService.getLatestDetection(id);
        if (cached) return cached;
      }
      return null;
    },
  );
  const [isConnected, setIsConnected] = useState<boolean>(false);

  useEffect(() => {
    const unsubStatus = detectionWebSocketService.onConnectionStatusChange(
      (connected) => {
        setIsConnected(connected);
      },
    );
    return unsubStatus;
  }, []);

  useEffect(() => {
    if (!enabled || ids.length === 0) {
      setDetectionEvent(null);
      return;
    }

    // Subscribe using canonical ids and aliases so the server sends detection events
    const subscriptionIds = Array.from(new Set([...ids, ...aliases]));
    const unsubscribe = detectionWebSocketService.subscribeCamera(
      subscriptionIds,
      (event) => {
        setDetectionEvent(event);
      },
    );
    const unregisterAliases =
      aliases.length > 0
        ? detectionWebSocketService.registerListener(aliases, (event) => {
            setDetectionEvent(event);
          })
        : undefined;

    return () => {
      unsubscribe();
      unregisterAliases?.();
    };
  }, [ids, aliases, enabled]);

  return {
    detectionEvent,
    isConnected,
    subscribe: useCallback(
      (cameraIds: string[]) => detectionWebSocketService.subscribe(cameraIds),
      [],
    ),
    unsubscribe: useCallback(
      (cameraIds: string[]) => detectionWebSocketService.unsubscribe(cameraIds),
      [],
    ),
    setSubscriptions: useCallback(
      (cameraIds: string[]) =>
        detectionWebSocketService.setSubscriptions(cameraIds),
      [],
    ),
    ping: useCallback(() => detectionWebSocketService.ping(), []),
  };
}
