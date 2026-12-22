import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrawingService } from '@services/drawing.service';
import { ToasterService } from '@services/toaster.service';
import { ToolsService } from '@services/tools.service';
import { MapDrawingToSvgConverter } from '../../converters/map/map-drawing-to-svg-converter';
import { DrawingsDataSource } from '../../datasources/drawings-datasource';
import { DrawingsEventSource } from '../../events/drawings-event-source';
import { DefaultDrawingsFactory } from '../../helpers/default-drawings-factory';
import { Context } from '../../models/context';
import { RectElement } from '../../models/drawings/rect-element';
import { ShapeDrawingComponent } from './shape-drawing.component';

describe('ShapeDrawingComponent', () => {
  let component: ShapeDrawingComponent;
  let svg: SVGSVGElement;
  let events: DrawingsEventSource;
  let drawingService: { add: ReturnType<typeof vi.fn> };
  let toolsService: { selectionToolActivation: ReturnType<typeof vi.fn> };
  let toaster: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let dataSource: { add: ReturnType<typeof vi.fn> };
  let project: any;
  let completed: string[];

  const mouse = (target: EventTarget, type: string, x: number, y: number, button = 0) =>
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button, bubbles: true, cancelable: true }));
  const preview = () => svg.querySelector('g.canvas .shape-preview');

  beforeEach(() => {
    events = new DrawingsEventSource();
    completed = [];
    events.drawingCompleted.subscribe((t) => completed.push(t));
    drawingService = { add: vi.fn().mockReturnValue(of({ drawing_id: 'd1' })) };
    toolsService = { selectionToolActivation: vi.fn() };
    toaster = { success: vi.fn(), error: vi.fn() };
    dataSource = { add: vi.fn() };
    project = { project_id: 'p1', snap_to_grid: false, drawing_grid_size: 25 };

    TestBed.configureTestingModule({
      providers: [
        { provide: DrawingsEventSource, useValue: events },
        { provide: DrawingService, useValue: drawingService },
        { provide: ToolsService, useValue: toolsService },
        { provide: ToasterService, useValue: toaster },
        { provide: DrawingsDataSource, useValue: dataSource },
        { provide: DefaultDrawingsFactory, useValue: { getDrawingMock: () => ({ element: new RectElement() }) } },
        { provide: MapDrawingToSvgConverter, useValue: { convert: () => '<svg/>' } },
        {
          provide: Context,
          useValue: {
            transformation: { x: 0, y: 0, k: 1 },
            getZeroZeroTransformationPoint: () => ({ x: 0, y: 0 }),
          },
        },
      ],
    });

    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.innerHTML = '<g class="canvas"></g>';
    document.body.appendChild(svg);

    component = TestBed.runInInjectionContext(() => new ShapeDrawingComponent());
    (component as any).svg = () => svg;
    (component as any).controller = () => ({});
    (component as any).project = () => project;
    component.ngOnInit();
  });

  afterEach(() => {
    component.ngOnDestroy();
    svg.remove();
  });

  it('creates the shape at the dragged size and releases the tool', () => {
    events.selected.emit('rectangle');
    mouse(svg, 'mousedown', 100, 100);
    expect(preview()).not.toBeNull();
    mouse(document, 'mousemove', 40, 70);
    mouse(document, 'mouseup', 40, 70);

    expect(drawingService.add).toHaveBeenCalledWith(expect.anything(), 'p1', 40, 70, '<svg/>');
    expect(dataSource.add).toHaveBeenCalled();
    expect(completed).toEqual(['rectangle']);
    expect(preview()).toBeNull();
  });

  it('creates the shape from two clicks', () => {
    events.selected.emit('line');
    mouse(svg, 'mousedown', 10, 10);
    mouse(document, 'mouseup', 10, 10);
    expect(drawingService.add).not.toHaveBeenCalled();
    expect(preview()).not.toBeNull();

    mouse(document, 'mousemove', 60, 40);
    mouse(svg, 'mousedown', 60, 40);
    mouse(document, 'mouseup', 60, 40);
    expect(drawingService.add).toHaveBeenCalledWith(expect.anything(), 'p1', 10, 10, '<svg/>');
  });

  it('starts on top of an item that keeps the mouse press to itself', () => {
    const item = svg.querySelector('g.canvas').appendChild(document.createElementNS(svg.namespaceURI, 'rect'));
    item.addEventListener('mousedown', (event) => event.stopImmediatePropagation());
    events.selected.emit('rectangle');
    mouse(item, 'mousedown', 10, 10);
    mouse(document, 'mouseup', 50, 50);
    expect(drawingService.add).toHaveBeenCalled();
  });

  it('cancels with Escape', () => {
    events.selected.emit('ellipse');
    mouse(svg, 'mousedown', 10, 10);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(preview()).toBeNull();
    expect(drawingService.add).not.toHaveBeenCalled();
    expect(completed).toEqual(['ellipse']);
  });

  it('cancels with a right click, also when the context menu event only comes on release', () => {
    // As in the app: completing releases the tool. Windows sends contextmenu after that.
    events.drawingCompleted.subscribe(() => events.selected.emit(''));
    events.selected.emit('rectangle');
    mouse(svg, 'mousedown', 10, 10);
    mouse(svg, 'mousedown', 20, 20, 2);
    const menu = new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true });
    svg.dispatchEvent(menu);

    expect(menu.defaultPrevented).toBe(true);
    expect(preview()).toBeNull();
    expect(drawingService.add).not.toHaveBeenCalled();
    expect(completed).toEqual(['rectangle']);
  });

  it('removes the preview and gives the selection tool back when the tool changes', () => {
    events.selected.emit('rectangle');
    expect(toolsService.selectionToolActivation).toHaveBeenLastCalledWith(false);
    mouse(svg, 'mousedown', 10, 10);
    events.selected.emit('');
    expect(preview()).toBeNull();
    expect(toolsService.selectionToolActivation).toHaveBeenLastCalledWith(true);
    mouse(svg, 'mousedown', 10, 10);
    expect(preview()).toBeNull();
  });

  it('leaves the selection tool to the curve tool when switching to it', () => {
    events.selected.emit('rectangle');
    toolsService.selectionToolActivation.mockClear();
    events.selected.emit('curve');
    expect(toolsService.selectionToolActivation).not.toHaveBeenCalled();
  });

  it('snaps to the drawing grid when snapping is on', () => {
    project.snap_to_grid = true;
    events.selected.emit('rectangle');
    mouse(svg, 'mousedown', 13, 13);
    mouse(document, 'mouseup', 62, 88);
    expect(drawingService.add).toHaveBeenCalledWith(expect.anything(), 'p1', 25, 25, '<svg/>');
  });

  it('ignores a drag with no size', () => {
    events.selected.emit('rectangle');
    mouse(svg, 'mousedown', 10, 10);
    mouse(document, 'mouseup', 10, 80);
    expect(drawingService.add).not.toHaveBeenCalled();
    expect(completed).toEqual(['rectangle']);
  });

  it('shows the error and keeps the tool released when the server refuses', () => {
    drawingService.add.mockReturnValue(throwError(() => ({ error: { message: 'nope' } })));
    events.selected.emit('rectangle');
    mouse(svg, 'mousedown', 10, 10);
    mouse(document, 'mouseup', 50, 50);
    expect(toaster.error).toHaveBeenCalledWith('nope');
    expect(dataSource.add).not.toHaveBeenCalled();
    expect(completed).toEqual(['rectangle']);
  });
});
