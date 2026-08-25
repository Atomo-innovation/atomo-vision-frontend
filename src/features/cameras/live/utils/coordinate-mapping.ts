import type { BoundingBox } from '../types/detection-types';

export interface DisplayRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ObjectFitMode = 'cover' | 'contain' | 'fill';

export interface VideoViewportTransform {
  renderedX: number;
  renderedY: number;
  renderedWidth: number;
  renderedHeight: number;
  scaleX: number;
  scaleY: number;
}

/**
 * Calculates the exact rendered video boundaries inside the container
 * based on the container dimensions, source frame dimensions, and object-fit mode.
 */
export function calculateVideoViewport(
  containerWidth: number,
  containerHeight: number,
  sourceWidth: number,
  sourceHeight: number,
  objectFit: ObjectFitMode = 'cover',
): VideoViewportTransform {
  if (
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return {
      renderedX: 0,
      renderedY: 0,
      renderedWidth: containerWidth,
      renderedHeight: containerHeight,
      scaleX: 1,
      scaleY: 1,
    };
  }

  const containerAspect = containerWidth / containerHeight;
  const sourceAspect = sourceWidth / sourceHeight;

  if (objectFit === 'fill') {
    return {
      renderedX: 0,
      renderedY: 0,
      renderedWidth: containerWidth,
      renderedHeight: containerHeight,
      scaleX: containerWidth / sourceWidth,
      scaleY: containerHeight / sourceHeight,
    };
  }

  if (objectFit === 'contain') {
    let renderedWidth: number;
    let renderedHeight: number;

    if (containerAspect > sourceAspect) {
      // Letterbox on left & right
      renderedHeight = containerHeight;
      renderedWidth = containerHeight * sourceAspect;
    } else {
      // Letterbox on top & bottom
      renderedWidth = containerWidth;
      renderedHeight = containerWidth / sourceAspect;
    }

    const renderedX = (containerWidth - renderedWidth) / 2;
    const renderedY = (containerHeight - renderedHeight) / 2;
    const scale = renderedWidth / sourceWidth;

    return {
      renderedX,
      renderedY,
      renderedWidth,
      renderedHeight,
      scaleX: scale,
      scaleY: scale,
    };
  }

  // objectFit === 'cover'
  let renderedWidth: number;
  let renderedHeight: number;

  if (containerAspect > sourceAspect) {
    // Video is wider than source aspect -> crop top & bottom
    renderedWidth = containerWidth;
    renderedHeight = containerWidth / sourceAspect;
  } else {
    // Video is taller than source aspect -> crop left & right
    renderedHeight = containerHeight;
    renderedWidth = containerHeight * sourceAspect;
  }

  const renderedX = (containerWidth - renderedWidth) / 2;
  const renderedY = (containerHeight - renderedHeight) / 2;
  const scale = renderedWidth / sourceWidth;

  return {
    renderedX,
    renderedY,
    renderedWidth,
    renderedHeight,
    scaleX: scale,
    scaleY: scale,
  };
}

/**
 * Maps a bounding box in source frame coordinate space (e.g. 1920x1080)
 * to container canvas coordinate space (e.g. 640x360).
 */
export function mapBoundingBoxToDisplay(
  bbox: BoundingBox,
  viewport: VideoViewportTransform,
): DisplayRect {
  const x1 = Math.min(bbox.x1, bbox.x2);
  const y1 = Math.min(bbox.y1, bbox.y2);
  const x2 = Math.max(bbox.x1, bbox.x2);
  const y2 = Math.max(bbox.y1, bbox.y2);

  const displayX = viewport.renderedX + x1 * viewport.scaleX;
  const displayY = viewport.renderedY + y1 * viewport.scaleY;
  const displayWidth = (x2 - x1) * viewport.scaleX;
  const displayHeight = (y2 - y1) * viewport.scaleY;

  return {
    x: displayX,
    y: displayY,
    width: displayWidth,
    height: displayHeight,
  };
}
