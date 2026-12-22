import { drag } from 'd3-drag';
import { select } from 'd3-selection';
import { Context } from '../models/context';
import { CurveElement } from '../models/drawings/curve-element';
import { EllipseElement } from '../models/drawings/ellipse-element';
import { ImageElement } from '../models/drawings/image-element';
import { LineElement } from '../models/drawings/line-element';
import { RectElement } from '../models/drawings/rect-element';
import { TextElement } from '../models/drawings/text-element';
import { MapDrawing } from '../models/map/map-drawing';
import { Box, CORNERS, Edge, resizeBox, rotate, rotateBox, SIDES } from './handle-geometry';

type LineEnd = 'p1' | 'p2';
const LINE_ENDS: LineEnd[] = ['p1', 'p2'];

function isResizable(datum: MapDrawing) {
  const element = datum.element;
  return element instanceof RectElement || element instanceof EllipseElement || element instanceof ImageElement;
}

/** Bounds of a drawing in its own coordinates, for the dashed outline. */
function bounds(body: SVGGElement, datum: MapDrawing) {
  const element = datum.element;
  let points: { x: number; y: number }[];
  if (element instanceof LineElement) {
    points = [
      { x: element.x1, y: element.y1 },
      { x: element.x2, y: element.y2 },
    ];
  } else if (element instanceof CurveElement) {
    points = element.points ?? [];
  } else if (isResizable(datum)) {
    return { x: 0, y: 0, width: element.width, height: element.height };
  } else {
    // text: only the browser knows its size, the text widget has measured it
    const area = body.querySelector('rect.text_hit_area');
    const value = (name: string) => Number(area.getAttribute(name));
    return area && { x: value('x'), y: value('y'), width: value('width'), height: value('height') };
  }
  if (!points.length) {
    return null;
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

// A tiny non scaling stroke with square caps is a square of the same size at any zoom level
const dot = (x: number, y: number) => `M ${x} ${y} l 0.01 0`;

function cursorFor(edge: Edge, rotation: number) {
  const angle = { r: 0, l: 0, br: 45, tl: 45, b: 90, t: 90, bl: 135, tr: 135 }[edge] + (rotation || 0);
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(angle / 45) % 4) + 4) % 4];
}

/**
 * Keeps the outline and the handles of one drawing up to date. They are shown by CSS while the drawing
 * is selected. Elements are updated in place, one of them can be in the middle of a drag.
 */
export function renderHandles(body: SVGGElement, datum: MapDrawing) {
  const root = select<SVGGElement, MapDrawing>(body);
  let group = root.select<SVGGElement>('g.drawing_handles');
  if (group.empty()) {
    group = root.append('g').attr('class', 'drawing_handles');
    group.append('rect').attr('class', 'selection_outline');
  }

  const box = bounds(body, datum);
  group
    .select('rect.selection_outline')
    .attr('x', box?.x ?? 0)
    .attr('y', box?.y ?? 0)
    .attr('width', box?.width ?? 0)
    .attr('height', box?.height ?? 0)
    .attr('visibility', box ? null : 'hidden');

  const handle = (name: string, kind: string) => {
    let element = group.select<SVGPathElement>(`path.handle_${name}`);
    if (element.empty()) {
      element = group.append('path').attr('class', `drawing_handle ${kind} handle_${name}`);
    }
    return element;
  };

  // A square that shows where the handle is, under the wider area that is dragged
  const squareHandle = (name: Edge | LineEnd, kind: string, x: number, y: number, cursor: string) => {
    handle(`${name}_border`, 'handle_border').attr('d', dot(x, y));
    handle(`${name}_fill`, 'handle_fill').attr('d', dot(x, y));
    handle(name, `handle_target ${kind}`).attr('d', dot(x, y)).attr('cursor', cursor);
  };
  const cornerHandles = (area: { x: number; y: number; width: number; height: number }, cursor: (edge: Edge) => string) =>
    CORNERS.forEach((edge) => {
      const x = edge[1] === 'l' ? area.x : area.x + area.width;
      const y = edge[0] === 't' ? area.y : area.y + area.height;
      squareHandle(edge, 'corner_handle', x, y, cursor(edge));
    });

  if (datum.locked) {
    group.selectAll('path.drawing_handle').remove();
  } else if (isResizable(datum)) {
    const { width, height } = datum.element;
    SIDES.forEach((edge) => {
      const path = {
        l: `M 0 0 V ${height}`,
        r: `M ${width} 0 V ${height}`,
        t: `M 0 0 H ${width}`,
        b: `M 0 ${height} H ${width}`,
      }[edge];
      handle(edge, 'side_handle').attr('d', path).attr('cursor', cursorFor(edge, datum.rotation));
    });
    cornerHandles(box, (edge) => cursorFor(edge, datum.rotation));
  } else if (datum.element instanceof TextElement && box) {
    // The size of a text comes from its font, so its corners only rotate
    cornerHandles(box, () => 'default');
  } else if (datum.element instanceof LineElement) {
    const { x1, y1, x2, y2 } = datum.element;
    squareHandle('p1', '', x1, y1, 'crosshair');
    squareHandle('p2', '', x2, y2, 'crosshair');
  }
}

interface Gesture {
  box: Box;
  pointer: { x: number; y: number };
  ends?: { x1: number; y1: number; x2: number; y2: number };
  cancelled: boolean;
  onKeyDown: (event: KeyboardEvent) => void;
}

interface HandleCallbacks {
  redraw: (datum: MapDrawing) => void;
  done: (datum: MapDrawing, rotated: boolean) => void;
}

function applyBox(datum: MapDrawing, box: Box) {
  datum.x = box.x;
  datum.y = box.y;
  datum.rotation = box.rotation;
  if (datum.element instanceof TextElement) {
    return;
  }
  const element = datum.element;
  element.width = box.width;
  element.height = box.height;
  if (element instanceof EllipseElement) {
    element.cx = element.rx = box.width / 2;
    element.cy = element.ry = box.height / 2;
  }
}

/** Drag behaviour of one handle: resize, rotate with Ctrl from a corner, or move the end of a line. */
export function handleDrag(name: Edge | LineEnd, context: Context, callbacks: HandleCallbacks) {
  let gesture: Gesture;
  // center of a text, relative to its position
  let textMiddle: { x: number; y: number } | undefined;

  const scenePoint = (event: MouseEvent) => {
    const zeroZero = context.getZeroZeroTransformationPoint();
    const { x, y, k } = context.transformation;
    return { x: (event.pageX - (zeroZero.x + x)) / k, y: (event.pageY - (zeroZero.y + y)) / k };
  };

  // The pointer can leave the handle during the drag, so the cursor is set on the whole page
  const showRotating = (rotating: boolean) => document.body.classList.toggle('gns3-rotating', rotating);

  const restore = (datum: MapDrawing) => {
    if (gesture.ends) {
      Object.assign(datum.element, gesture.ends);
      datum.element.width = Math.abs(gesture.ends.x2 - gesture.ends.x1);
      datum.element.height = Math.abs(gesture.ends.y2 - gesture.ends.y1);
    } else {
      applyBox(datum, gesture.box);
    }
    callbacks.redraw(datum);
  };

  return (
    drag<SVGPathElement, MapDrawing>()
      // unlike the default filter, Ctrl must start a drag: it rotates
      .filter((event: MouseEvent) => !event.button)
      .on('start', function (this: SVGPathElement, event: any, datum: MapDrawing) {
        textMiddle = undefined;
        if (datum.element instanceof TextElement) {
          const box = bounds(this.closest('g.drawing_body') as SVGGElement, datum);
          textMiddle = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        }
        const line = datum.element instanceof LineElement ? datum.element : null;
        gesture = {
          box: {
            x: datum.x,
            y: datum.y,
            width: datum.element.width,
            height: datum.element.height,
            rotation: datum.rotation || 0,
          },
          pointer: scenePoint(event.sourceEvent),
          ends: line ? { x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2 } : undefined,
          cancelled: false,
          onKeyDown: (key: KeyboardEvent) => {
            if (key.key === 'Escape') {
              gesture.cancelled = true;
              showRotating(false);
              restore(datum);
            }
          },
        };
        document.addEventListener('keydown', gesture.onKeyDown);
      })
      .on('drag', (event: any, datum: MapDrawing) => {
        if (gesture.cancelled) {
          return;
        }
        const source: MouseEvent = event.sourceEvent;
        const pointer = scenePoint(source);
        const dx = pointer.x - gesture.pointer.x;
        const dy = pointer.y - gesture.pointer.y;
        const rotating = CORNERS.includes(name as Edge) && (source.ctrlKey || source.metaKey);
        showRotating(rotating);

        if (name === 'p1' || name === 'p2') {
          const line = datum.element as LineElement;
          const delta = rotate({ x: dx, y: dy }, -gesture.box.rotation);
          const start = name === 'p1' ? [gesture.ends.x1, gesture.ends.y1] : [gesture.ends.x2, gesture.ends.y2];
          const other = name === 'p1' ? [line.x2, line.y2] : [line.x1, line.y1];
          const x = Math.round(start[0] + delta.x);
          const y = Math.round(start[1] + delta.y);
          if (x === other[0] && y === other[1]) {
            return; // the two ends cannot be the same point
          }
          if (name === 'p1') {
            line.x1 = x;
            line.y1 = y;
          } else {
            line.x2 = x;
            line.y2 = y;
          }
          line.width = Math.abs(line.x2 - line.x1);
          line.height = Math.abs(line.y2 - line.y1);
        } else if (rotating) {
          applyBox(datum, rotateBox(gesture.box, gesture.pointer, pointer, textMiddle));
        } else if (datum.element instanceof TextElement) {
          return;
        } else {
          applyBox(datum, resizeBox(gesture.box, name as Edge, dx, dy, source.shiftKey));
        }
        callbacks.redraw(datum);
      })
      .on('end', (_event: any, datum: MapDrawing) => {
        document.removeEventListener('keydown', gesture.onKeyDown);
        showRotating(false);
        if (gesture.cancelled) {
          return;
        }
        const { box, ends } = gesture;
        const rotated = (datum.rotation || 0) !== box.rotation;
        const element = datum.element as LineElement;
        const changed = ends
          ? element.x1 !== ends.x1 || element.y1 !== ends.y1 || element.x2 !== ends.x2 || element.y2 !== ends.y2
          : rotated || element.width !== box.width || element.height !== box.height;
        if (changed) {
          callbacks.done(datum, rotated);
        }
      })
  );
}

export const HANDLE_NAMES: (Edge | LineEnd)[] = [...SIDES, ...CORNERS, ...LINE_ENDS];
