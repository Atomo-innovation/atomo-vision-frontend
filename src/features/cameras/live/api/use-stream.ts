/**
 * useStream Hook — React integration for camera streaming service.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  createStreamConnection,
  getDefaultGatewayUrl,
  resolveStreamEndpoints,
} from './stream-service';
import type {
  ResolvedStreamEndpoints,
  StreamConnection,
  StreamProtocol,
  StreamQualityProfile,
  StreamStatus,
  UseStreamOptions,
} from './stream-types';

const IDLE_CONNECTION: StreamConnection = {
  id: 'idle',
  protocol: 'simulated',
  status: 'idle',
  mediaStream: null,
  mjpegUrl: null,
  directUrl: null,
  error: null,
  disconnect: () => {},
  switchProtocol: async () => {},
  reconnect: () => {},
};

export function useStream(options: UseStreamOptions) {
  const {
    cameraId,
    rtspUrl,
    serverUrl = getDefaultGatewayUrl(),
    preferredProtocol = 'webrtc',
    enableAudio: initialEnableAudio = false,
    qualityProfile: initialQualityProfile = 'hd',
    autoConnect = true,
    pauseOffscreen = true,
    cameraStatus,
    cameraErrorMessage,
  } = options;

  const rawUrl = rtspUrl && rtspUrl.trim() ? rtspUrl.trim() : null;

  // Local state for dynamic quality & audio toggling
  const [enableAudio, setEnableAudio] = useState(initialEnableAudio);
  const [qualityProfile, setQualityProfile] = useState<StreamQualityProfile>(
    initialQualityProfile,
  );

  // Resolve endpoints
  const endpoints = useMemo<ResolvedStreamEndpoints>(
    () =>
      resolveStreamEndpoints(rawUrl, serverUrl, cameraId, {
        enableAudio,
        qualityProfile,
      }),
    [rawUrl, serverUrl, cameraId, enableAudio, qualityProfile],
  );

  // State
  const [connection, setConnection] =
    useState<StreamConnection>(IDLE_CONNECTION);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [protocol, setProtocol] = useState<StreamProtocol | 'simulated'>(
    'simulated',
  );
  const [isVisible, setIsVisible] = useState(true);
  const [reconnectKey, setReconnectKey] = useState(0);

  const containerRef = useRef<HTMLDivElement>(
    null,
  ) as React.RefObject<HTMLDivElement>;
  const connectionRef = useRef<StreamConnection | null>(null);

  // IntersectionObserver for visibility detection
  useEffect(() => {
    if (!pauseOffscreen) return;
    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry?.isIntersecting ?? true);
      },
      { threshold: 0.05 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [pauseOffscreen]);

  // Main connection lifecycle
  useEffect(() => {
    if (!autoConnect) return;

    if (cameraStatus === 'Error' && !rawUrl) {
      setStatus('error');
      setError(cameraErrorMessage || 'Camera is currently offline');
      return;
    }

    const abortController = new AbortController();

    const conn = createStreamConnection({
      serverUrl,
      cameraId,
      rtspUrl: rawUrl,
      preferredProtocol,
      enableAudio,
      qualityProfile,
      signal: abortController.signal,
      onStatusChange: (newStatus, newError) => {
        setStatus(newStatus);
        setError(newError ?? null);
      },
      onProtocolChange: (newProtocol) => {
        setProtocol(newProtocol);
      },
    });

    connectionRef.current = conn;
    setConnection(conn);
    setProtocol(conn.protocol);
    setStatus(conn.status);
    setError(conn.error);

    return () => {
      abortController.abort();
      conn.disconnect();
      connectionRef.current = null;
    };
  }, [
    cameraId,
    rawUrl,
    serverUrl,
    preferredProtocol,
    enableAudio,
    qualityProfile,
    autoConnect,
    cameraStatus,
    cameraErrorMessage,
    reconnectKey,
  ]);

  const switchProtocol = useCallback(async (newProtocol: StreamProtocol) => {
    if (connectionRef.current) {
      await connectionRef.current.switchProtocol(newProtocol);
    }
  }, []);

  const reconnect = useCallback(() => {
    setReconnectKey((k) => k + 1);
  }, []);

  return {
    connection,
    endpoints,
    protocol,
    status,
    error,
    switchProtocol,
    reconnect,
    containerRef,
    isVisible,
    enableAudio,
    setEnableAudio,
    qualityProfile,
    setQualityProfile,
  };
}
