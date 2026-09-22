/**
 * Detection WebSocket protocol and bounding box data types.
 */

type BoundingBoxTuple = [number, number, number, number];

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

type RawBoundingBox =
  | BoundingBoxTuple
  | BoundingBox
  | {
      x_min?: number;
      y_min?: number;
      x_max?: number;
      y_max?: number;
      xmin?: number;
      ymin?: number;
      xmax?: number;
      ymax?: number;
      x?: number;
      y?: number;
      w?: number;
      h?: number;
      width?: number;
      height?: number;
      x1?: number;
      y1?: number;
      x2?: number;
      y2?: number;
    };

interface RawDetection {
  class_id?: number;
  class_name?: string;
  confidence?: number;
  bbox?: RawBoundingBox;
  [key: string]: unknown;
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

/** Alias for WebSocketClientAction */
type ClientWebSocketMessage = WebSocketClientAction;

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

/** Alias for IncomingWebSocketMessage */
type ServerWebSocketMessage = IncomingWebSocketMessage;

type ConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'disconnected';
type StreamConnectionStatus = ConnectionStatus;
