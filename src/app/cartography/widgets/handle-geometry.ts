// Ported from the GUI's ResizableItem, so both clients resize and rotate the same way.
// A drawing's position is its top left corner and it is rotated around that point, as saved.

export type Edge = 't' | 'b' | 'l' | 'r' | 'tl' | 'tr' | 'bl' | 'br';

export const CORNERS: Edge[] = ['tl', 'tr', 'bl', 'br'];
export const SIDES: Edge[] = ['t', 'b', 'l', 'r'];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

interface Vector {
  x: number;
  y: number;
}

const MIN_SIZE = 1;

export function rotate(vector: Vector, degrees: number): Vector {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: vector.x * cos - vector.y * sin, y: vector.x * sin + vector.y * cos };
}

/** New box after dragging an edge or corner by (dx, dy) scene units; the opposite side stays where it is. */
export function resizeBox(start: Box, edge: Edge, dx: number, dy: number, keepAspectRatio: boolean): Box {
  // Measured along the drawing's own axes, so rotation is handled
  const delta = rotate({ x: dx, y: dy }, -start.rotation);
  let width = start.width + (edge.includes('l') ? -delta.x : edge.includes('r') ? delta.x : 0);
  let height = start.height + (edge.includes('t') ? -delta.y : edge.includes('b') ? delta.y : 0);
  width = Math.max(MIN_SIZE, width);
  height = Math.max(MIN_SIZE, height);

  if (keepAspectRatio && start.width > 0 && start.height > 0) {
    let scale: number;
    if (edge.length === 2) {
      // Projected onto the diagonal, so the size does not jump when the dominant axis changes
      scale = (start.width * width + start.height * height) / (start.width ** 2 + start.height ** 2);
    } else {
      scale = edge === 't' || edge === 'b' ? height / start.height : width / start.width;
    }
    scale = Math.max(scale, MIN_SIZE / start.width, MIN_SIZE / start.height);
    width = start.width * scale;
    height = start.height * scale;
  }
  width = Math.max(MIN_SIZE, Math.round(width));
  height = Math.max(MIN_SIZE, Math.round(height));

  const shift = rotate(
    { x: edge.includes('l') ? start.width - width : 0, y: edge.includes('t') ? start.height - height : 0 },
    start.rotation
  );
  return {
    x: Math.round(start.x + shift.x),
    y: Math.round(start.y + shift.y),
    width,
    height,
    rotation: start.rotation,
  };
}

/** New box after rotating around the center, by the angle the pointer moved around it. */
export function rotateBox(
  start: Box,
  from: Vector,
  to: Vector,
  // relative to the drawing's position, for drawings whose box does not start there
  middle: Vector = { x: start.width / 2, y: start.height / 2 }
): Box {
  const offset = rotate(middle, start.rotation);
  const center = { x: start.x + offset.x, y: start.y + offset.y };
  const angle =
    ((Math.atan2(to.y - center.y, to.x - center.x) - Math.atan2(from.y - center.y, from.x - center.x)) * 180) / Math.PI;
  // Whole degrees, like the rotation saved by the server
  const rotation = (((Math.round(start.rotation + angle) % 360) + 360) % 360);
  const newOffset = rotate(middle, rotation);
  return {
    x: Math.round(center.x - newOffset.x),
    y: Math.round(center.y - newOffset.y),
    width: start.width,
    height: start.height,
    rotation,
  };
}
