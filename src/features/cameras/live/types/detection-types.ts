/**
 * Detection WebSocket protocol and bounding box data types.
 */

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Detection {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: BoundingBox;
}

export interface FrameInfo {
  id: number;
  timestamp: number;
  width: number;
  height: number;
}

export interface DetectionEvent {
  camera_id: string;
  frame: FrameInfo;
  detections: Detection[];
}

/** Alias for DetectionEvent */
export type DetectionData = DetectionEvent;

export interface DetectionEventMessage {
  action: 'detection';
  data: DetectionData;
}

export type WebSocketClientAction =
  | {
      action: 'subscribe';
      camera_ids: string[];
    }
  | {
      action: 'unsubscribe';
      camera_ids: string[];
    }
  | {
      action: 'set_subscriptions';
      camera_ids: string[];
    }
  | {
      action: 'ping';
    };

/** Alias for WebSocketClientAction */
export type ClientWebSocketMessage = WebSocketClientAction;

export interface PongMessage {
  action: 'pong';
  timestamp: number;
}

export interface SubscriptionAckMessage {
  action: 'subscription_ack';
  subscribed_cameras: string[];
}

export interface ErrorMessage {
  action: 'error';
  message: string;
}

export type IncomingWebSocketMessage =
  | DetectionEvent
  | DetectionEventMessage
  | PongMessage
  | SubscriptionAckMessage
  | ErrorMessage
  | { [key: string]: unknown };

/** Alias for IncomingWebSocketMessage */
export type ServerWebSocketMessage = IncomingWebSocketMessage;

export type ConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'disconnected';
export type StreamConnectionStatus = ConnectionStatus;
