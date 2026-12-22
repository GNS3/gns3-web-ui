import { DrawingElement } from '../../models/drawings/drawing-element';
import { EllipseElement } from '../../models/drawings/ellipse-element';
import { LineElement } from '../../models/drawings/line-element';

export type ShapeType = 'rectangle' | 'ellipse' | 'line';

export interface Point {
  x: number;
  y: number;
}

export interface BuiltShape {
  x: number;
  y: number;
  element: DrawingElement;
}

/** Snaps to the drawing grid when there is one, otherwise to whole pixels like the saved drawings. */
export function snapPoint(point: Point, gridSize: number | null | undefined): Point {
  const size = gridSize && gridSize > 0 ? gridSize : 1;
  return { x: size * Math.round(point.x / size), y: size * Math.round(point.y / size) };
}

/**
 * Sizes a default element so that it spans the two drawn points.
 * Returns null when nothing visible would be created.
 */
export function buildShapeElement(type: ShapeType, element: DrawingElement, a: Point, b: Point): BuiltShape | null {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x);
  const height = Math.abs(b.y - a.y);

  if (type === 'line') {
    if (width === 0 && height === 0) {
      return null;
    }
    const line = element as LineElement;
    line.x1 = a.x - x;
    line.y1 = a.y - y;
    line.x2 = b.x - x;
    line.y2 = b.y - y;
  } else {
    if (width === 0 || height === 0) {
      return null;
    }
    if (type === 'ellipse') {
      const ellipse = element as EllipseElement;
      ellipse.cx = width / 2;
      ellipse.cy = height / 2;
      ellipse.rx = width / 2;
      ellipse.ry = height / 2;
    }
  }
  element.width = width;
  element.height = height;
  return { x, y, element };
}
