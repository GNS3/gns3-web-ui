import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { select } from 'd3-selection';
import { LineElement } from '../models/drawings/line-element';
import { RectElement } from '../models/drawings/rect-element';
import { TextElement } from '../models/drawings/text-element';
import { MapDrawing } from '../models/map/map-drawing';
import { handleDrag, renderHandles } from './drawing-handles';

describe('drawing handles', () => {
  let svg: SVGSVGElement;
  let body: SVGGElement;
  let datum: MapDrawing;
  const redraw = vi.fn();
  const done = vi.fn();
  const context: any = {
    transformation: { x: 0, y: 0, k: 1 },
    getZeroZeroTransformationPoint: () => ({ x: 0, y: 0 }),
  };

  beforeEach(() => {
    redraw.mockClear();
    done.mockClear();
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    body = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    body.setAttribute('class', 'drawing_body');
    svg.appendChild(body);
    document.body.appendChild(svg);
    const element = Object.assign(new RectElement(), { width: 100, height: 50 });
    datum = Object.assign(new MapDrawing(), { x: 0, y: 0, rotation: 0, locked: false, element });
    select(body).datum(datum);
  });

  afterEach(() => {
    vi.runAllTimers();
    svg.remove();
  });

  const mouse = (target: EventTarget, type: string, x: number, y: number, init: MouseEventInit = {}) => {
    const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, ...init });
    // d3-drag listens on event.view, which jsdom refuses to take in the constructor
    Object.defineProperty(event, 'view', { value: window });
    target.dispatchEvent(event);
  };

  const start = (name: 'br' | 'p2') => {
    renderHandles(body, datum);
    const handle = select(body).select<SVGPathElement>(`path.handle_${name}`);
    handle.call(handleDrag(name, context, { redraw, done }));
    mouse(handle.node(), 'mousedown', 100, 50);
  };

  it('draws the outline with four corners and four sides', () => {
    renderHandles(body, datum);
    expect(body.querySelector('rect.selection_outline').getAttribute('width')).toBe('100');
    expect(body.querySelectorAll('path.handle_target')).toHaveLength(4);
    expect(body.querySelectorAll('path.side_handle')).toHaveLength(4);
  });

  // what the text widget leaves in the DOM: the measured box of the text
  const useText = () => {
    datum.element = Object.assign(new TextElement(), { text: 'note' });
    const area = body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'rect'));
    area.setAttribute('class', 'text_hit_area');
    Object.entries({ x: 0, y: 5, width: 100, height: 40 }).forEach(([name, value]) =>
      area.setAttribute(name, `${value}`)
    );
  };

  it('outlines a text where it is drawn, with corner handles only', () => {
    useText();
    renderHandles(body, datum);
    expect(body.querySelector('rect.selection_outline').getAttribute('y')).toBe('5');
    expect(body.querySelectorAll('path.handle_target')).toHaveLength(4);
    expect(body.querySelectorAll('path.side_handle')).toHaveLength(0);
  });

  it('rotates a text around the center of what is drawn', () => {
    useText();
    start('br');
    // center (50, 25): a quarter turn from the pointer's start at (100, 50)
    mouse(window, 'mousemove', 25, 75, { ctrlKey: true });
    mouse(window, 'mouseup', 25, 75);
    expect([datum.x, datum.y, datum.rotation]).toEqual([75, -25, 90]);
    expect(done).toHaveBeenCalledWith(datum, true);
  });

  it('does not resize a text', () => {
    useText();
    start('br');
    mouse(window, 'mousemove', 140, 70);
    mouse(window, 'mouseup', 140, 70);
    expect([datum.x, datum.y, datum.element.width]).toEqual([0, 0, undefined]);
    expect(done).not.toHaveBeenCalled();
  });

  it('draws a handle at each end of a line', () => {
    datum.element = Object.assign(new LineElement(), { x1: 0, y1: 0, x2: 30, y2: 40 });
    renderHandles(body, datum);
    expect(body.querySelectorAll('path.handle_target')).toHaveLength(2);
    expect(body.querySelector('rect.selection_outline').getAttribute('height')).toBe('40');
  });

  it('keeps only the outline when locked', () => {
    datum.locked = true;
    renderHandles(body, datum);
    expect(body.querySelector('path.drawing_handle')).toBeNull();
    expect(body.querySelector('rect.selection_outline')).not.toBeNull();
  });

  it('resizes by dragging a corner', () => {
    start('br');
    mouse(window, 'mousemove', 140, 70);
    mouse(window, 'mouseup', 140, 70);
    expect([datum.element.width, datum.element.height]).toEqual([140, 70]);
    expect(done).toHaveBeenCalledWith(datum, false);
  });

  it('rotates by dragging a corner with Ctrl', () => {
    start('br');
    mouse(window, 'mousemove', 25, 75, { ctrlKey: true });
    mouse(window, 'mouseup', 25, 75);
    expect(datum.rotation).toBe(90);
    expect(done).toHaveBeenCalledWith(datum, true);
  });

  it('shows the rotate cursor only while rotating', () => {
    start('br');
    mouse(window, 'mousemove', 25, 75, { ctrlKey: true });
    expect(document.body.classList.contains('gns3-rotating')).toBe(true);
    mouse(window, 'mousemove', 140, 70);
    expect(document.body.classList.contains('gns3-rotating')).toBe(false);
    mouse(window, 'mousemove', 25, 75, { ctrlKey: true });
    mouse(window, 'mouseup', 25, 75);
    expect(document.body.classList.contains('gns3-rotating')).toBe(false);
  });

  it('goes back on Escape', () => {
    start('br');
    mouse(window, 'mousemove', 140, 70);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    mouse(window, 'mousemove', 180, 90);
    mouse(window, 'mouseup', 180, 90);
    expect(datum.element.width).toBe(100);
    expect(done).not.toHaveBeenCalled();
  });

  it('saves nothing on a click', () => {
    start('br');
    mouse(window, 'mouseup', 100, 50);
    expect(done).not.toHaveBeenCalled();
  });

  it('moves the end of a line', () => {
    datum.element = Object.assign(new LineElement(), { x1: 0, y1: 0, x2: 100, y2: 50 });
    start('p2');
    mouse(window, 'mousemove', 60, 80);
    mouse(window, 'mouseup', 60, 80);
    const line = datum.element as LineElement;
    expect([line.x2, line.y2, line.width, line.height]).toEqual([60, 80, 60, 80]);
  });

  it('leaves no click blocker behind', () => {
    const button = document.body.appendChild(document.createElement('button'));
    const clicked = vi.fn();
    button.addEventListener('click', clicked);
    button.click();
    button.remove();
    expect(clicked).toHaveBeenCalled();
  });
});
