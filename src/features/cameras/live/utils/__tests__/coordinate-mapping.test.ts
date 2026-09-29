import { describe, expect, it } from 'vitest';

import {
  calculateVideoViewport,
  mapBoundingBoxToDisplay,
} from '../coordinate-mapping';

describe('Coordinate Mapping Utility', () => {
  it('maps coordinates accurately with same aspect ratio in cover mode', () => {
    // Container: 640x360 (16:9), Source: 1920x1080 (16:9)
    const viewport = calculateVideoViewport(640, 360, 1920, 1080, 'cover');

    expect(viewport.renderedX).toBe(0);
    expect(viewport.renderedY).toBe(0);
    expect(viewport.renderedWidth).toBe(640);
    expect(viewport.renderedHeight).toBe(360);
    expect(viewport.scaleX).toBeCloseTo(640 / 1920);
    expect(viewport.scaleY).toBeCloseTo(360 / 1080);

    const bbox = { x1: 960, y1: 540, x2: 1920, y2: 1080 };
    const display = mapBoundingBoxToDisplay(bbox, viewport);

    expect(display.x).toBeCloseTo(320);
    expect(display.y).toBeCloseTo(180);
    expect(display.width).toBeCloseTo(320);
    expect(display.height).toBeCloseTo(180);
  });

  it('accounts for top/bottom cropping when container is wider than source in cover mode', () => {
    // Container: 800x300 (wider than 16:9), Source: 1920x1080 (16:9)
    const viewport = calculateVideoViewport(800, 300, 1920, 1080, 'cover');

    // Expected rendered height = 800 / (16/9) = 450
    expect(viewport.renderedWidth).toBe(800);
    expect(viewport.renderedHeight).toBe(450);
    // Cropped vertically: renderedY = (300 - 450) / 2 = -75
    expect(viewport.renderedY).toBeCloseTo(-75);
    expect(viewport.renderedX).toBe(0);

    const bbox = { x1: 0, y1: 0, x2: 1920, y2: 1080 };
    const display = mapBoundingBoxToDisplay(bbox, viewport);

    expect(display.x).toBe(0);
    expect(display.y).toBeCloseTo(-75);
    expect(display.width).toBe(800);
    expect(display.height).toBe(450);
  });

  it('accounts for letterboxing in contain mode', () => {
    // Container: 800x800 (1:1), Source: 1920x1080 (16:9)
    const viewport = calculateVideoViewport(800, 800, 1920, 1080, 'contain');

    // Expected rendered width = 800, height = 800 / (16/9) = 450
    expect(viewport.renderedWidth).toBe(800);
    expect(viewport.renderedHeight).toBe(450);
    // Letterbox on top & bottom: renderedY = (800 - 450) / 2 = 175
    expect(viewport.renderedY).toBe(175);
    expect(viewport.renderedX).toBe(0);

    const bbox = { x1: 0, y1: 0, x2: 960, y2: 540 };
    const display = mapBoundingBoxToDisplay(bbox, viewport);

    expect(display.x).toBe(0);
    expect(display.y).toBe(175);
    expect(display.width).toBe(400);
    expect(display.height).toBe(225);
  });

  it('handles zero or negative dimensions gracefully without crashing', () => {
    const viewport = calculateVideoViewport(0, 0, 1920, 1080, 'cover');
    expect(viewport.scaleX).toBe(1);
    expect(viewport.scaleY).toBe(1);

    const bbox = { x1: 100, y1: 100, x2: 200, y2: 200 };
    const display = mapBoundingBoxToDisplay(bbox, viewport);
    expect(display.width).toBe(100);
  });
});
