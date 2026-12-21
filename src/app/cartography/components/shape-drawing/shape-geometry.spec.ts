import { describe, expect, it } from 'vitest';
import { EllipseElement } from '../../models/drawings/ellipse-element';
import { LineElement } from '../../models/drawings/line-element';
import { RectElement } from '../../models/drawings/rect-element';
import { buildShapeElement, snapPoint } from './shape-geometry';

describe('shape-geometry', () => {
  describe('snapPoint', () => {
    it('snaps to the grid', () => {
      expect(snapPoint({ x: 37, y: 12 }, 25)).toEqual({ x: 25, y: 0 });
    });

    it('rounds to whole pixels without a grid', () => {
      expect(snapPoint({ x: 1.6, y: 2.4 }, null)).toEqual({ x: 2, y: 2 });
      expect(snapPoint({ x: 1.6, y: 2.4 }, 0)).toEqual({ x: 2, y: 2 });
    });
  });

  describe('buildShapeElement', () => {
    it('sizes a rectangle dragged up and left from its min corner', () => {
      const result = buildShapeElement('rectangle', new RectElement(), { x: 100, y: 100 }, { x: 40, y: 70 });
      expect([result.x, result.y, result.element.width, result.element.height]).toEqual([40, 70, 60, 30]);
    });

    it('fits an ellipse in the dragged box', () => {
      const result = buildShapeElement('ellipse', new EllipseElement(), { x: 0, y: 0 }, { x: 60, y: 30 });
      const e = result.element as EllipseElement;
      expect([e.width, e.height, e.cx, e.cy, e.rx, e.ry]).toEqual([60, 30, 30, 15, 30, 15]);
    });

    it('keeps line ends relative to the min corner', () => {
      const result = buildShapeElement('line', new LineElement(), { x: 100, y: 100 }, { x: 40, y: 130 });
      const l = result.element as LineElement;
      expect([result.x, result.y]).toEqual([40, 100]);
      expect([l.x1, l.y1, l.x2, l.y2, l.width, l.height]).toEqual([60, 0, 0, 30, 60, 30]);
    });

    it('creates nothing for zero size', () => {
      expect(buildShapeElement('rectangle', new RectElement(), { x: 5, y: 5 }, { x: 5, y: 40 })).toBeNull();
      expect(buildShapeElement('ellipse', new EllipseElement(), { x: 5, y: 5 }, { x: 40, y: 5 })).toBeNull();
      expect(buildShapeElement('line', new LineElement(), { x: 5, y: 5 }, { x: 5, y: 5 })).toBeNull();
    });

    it('allows a horizontal line', () => {
      expect(buildShapeElement('line', new LineElement(), { x: 5, y: 5 }, { x: 45, y: 5 })).not.toBeNull();
    });
  });
});
