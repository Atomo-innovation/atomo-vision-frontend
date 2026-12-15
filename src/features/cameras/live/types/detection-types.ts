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
  hasExplicitDimensions?: boolean;
}

export interface DetectionEvent {
  // Canonical database camera UUID from source.camera.camera_id.
  // Live overlays must use this field for camera isolation.
  camera_id: string;
  topic?: string;
  frame: FrameInfo;
  detections: Detection[];
}

/** Alias for DetectionEvent */
type DetectionData = DetectionEvent;

interface DetectionEventMessage {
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

interface PongMessage {
  action: 'pong';
  timestamp: number;
}

interface SubscriptionAckMessage {
  action: 'subscription_ack';
  subscribed_cameras: string[];
}

interface ErrorMessage {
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
