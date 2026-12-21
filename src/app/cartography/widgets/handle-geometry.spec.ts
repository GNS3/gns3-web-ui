import { describe, expect, it } from 'vitest';
import { resizeBox, rotate, rotateBox } from './handle-geometry';

const box = { x: 10, y: 20, width: 100, height: 50, rotation: 0 };

describe('handle-geometry', () => {
  it('resizes from the bottom right without moving the drawing', () => {
    expect(resizeBox(box, 'br', 30, 10, false)).toEqual({ x: 10, y: 20, width: 130, height: 60, rotation: 0 });
  });

  it('keeps the opposite corner when resizing from the top left', () => {
    expect(resizeBox(box, 'tl', 30, 10, false)).toEqual({ x: 40, y: 30, width: 70, height: 40, rotation: 0 });
  });

  it('changes one side from an edge', () => {
    expect(resizeBox(box, 'r', 30, 999, false)).toMatchObject({ width: 130, height: 50 });
  });

  it('keeps the aspect ratio', () => {
    expect(resizeBox(box, 'r', 100, 0, true)).toMatchObject({ width: 200, height: 100 });
  });

  it('stops at 1 px instead of flipping', () => {
    expect(resizeBox(box, 'r', -500, 0, false)).toMatchObject({ x: 10, width: 1 });
  });

  it('measures along the axes of a rotated drawing', () => {
    // rotated a quarter turn, the right edge points down
    expect(resizeBox({ ...box, rotation: 90 }, 'r', 0, 20, false)).toMatchObject({ x: 10, y: 20, width: 120 });
  });

  it('rotates around the center', () => {
    const center = { x: 60, y: 45 };
    const result = rotateBox(box, { x: center.x + 10, y: center.y }, { x: center.x, y: center.y + 10 });
    expect(result.rotation).toBe(90);
    const offset = rotate({ x: 50, y: 25 }, 90);
    expect({ x: result.x + offset.x, y: result.y + offset.y }).toEqual(center);
  });
});
