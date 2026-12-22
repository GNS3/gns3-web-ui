import { ChangeDetectionStrategy, Component, inject, input, OnDestroy, OnInit } from '@angular/core';
import { select, Selection } from 'd3-selection';
import { Subscription } from 'rxjs';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { DrawingService } from '@services/drawing.service';
import { ToasterService } from '@services/toaster.service';
import { ToolsService } from '@services/tools.service';
import { MapDrawingToSvgConverter } from '../../converters/map/map-drawing-to-svg-converter';
import { DrawingsDataSource } from '../../datasources/drawings-datasource';
import { DrawingsEventSource } from '../../events/drawings-event-source';
import { DefaultDrawingsFactory } from '../../helpers/default-drawings-factory';
import { Drawing } from '../../models/drawing';
import { Context } from '../../models/context';
import { buildShapeElement, Point, ShapeType, snapPoint } from './shape-geometry';

const SHAPE_TYPES: string[] = ['rectangle', 'ellipse', 'line'];
// Same as the GUI: below this distance a press and release is a click, the next click is the other end
const DRAG_DISTANCE = 5;

/**
 * Draws rectangles, ellipses and lines with the mouse: drag, or click once for each end,
 * with a preview that follows the pointer. Escape or a right click cancels.
 */
@Component({
  selector: 'app-shape-drawing',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShapeDrawingComponent implements OnInit, OnDestroy {
  readonly svg = input<SVGSVGElement>(undefined);
  readonly controller = input<Controller>(undefined);
  readonly project = input<Project>(undefined);

  private subscription: Subscription;
  private toolType: ShapeType | null = null;
  private origin: Point | null = null;
  private originScreen: Point | null = null;
  private secondPress = false;
  private preview: Selection<SVGElement, unknown, null, undefined> | null = null;

  private drawingsEventSource = inject(DrawingsEventSource);
  private context = inject(Context);
  private drawingsDataSource = inject(DrawingsDataSource);
  private drawingService = inject(DrawingService);
  private toolsService = inject(ToolsService);
  private toasterService = inject(ToasterService);
  private drawingsFactory = inject(DefaultDrawingsFactory);
  private converter = inject(MapDrawingToSvgConverter);

  ngOnInit() {
    this.subscription = this.drawingsEventSource.selected.subscribe((type) => {
      // The curve tool manages the selection tool itself when it takes over
      this.deactivate(type !== 'curve');
      if (SHAPE_TYPES.includes(type)) {
        this.activate(type as ShapeType);
      }
    });
  }

  private activate(type: ShapeType) {
    this.toolType = type;
    // The selection rectangle would compete with the drag
    this.toolsService.selectionToolActivation(false);
    // Capture: nodes and drawings stop these events, and a shape can be drawn on top of them
    this.svg().addEventListener('mousedown', this.onMouseDown, true);
    this.svg().addEventListener('contextmenu', this.onContextMenu, true);
    document.addEventListener('keydown', this.onKeyDown);
  }

  private deactivate(enableSelection = true) {
    if (!this.toolType) {
      return;
    }
    this.toolType = null;
    this.reset();
    if (enableSelection) {
      this.toolsService.selectionToolActivation(true);
    }
    this.svg().removeEventListener('mousedown', this.onMouseDown, true);
    this.svg().removeEventListener('contextmenu', this.onContextMenu, true);
    document.removeEventListener('keydown', this.onKeyDown);
  }

  /** Forgets the drawing in progress, keeps the tool. */
  private reset() {
    this.origin = null;
    this.originScreen = null;
    this.secondPress = false;
    this.preview?.remove();
    this.preview = null;
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
  }

  /** Stops drawing and releases the tool in the menu. */
  private cancel() {
    const type = this.toolType;
    this.reset();
    if (type) {
      this.drawingsEventSource.drawingCompleted.emit(type);
    }
  }

  private onMouseDown = (event: MouseEvent) => {
    if (event.button === 2) {
      // Cancelling is left to contextmenu: releasing the tool here would stop listening before Windows sends it
      if (this.origin) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    if (this.origin) {
      this.secondPress = true;
      return;
    }
    this.origin = this.canvasPoint(event);
    this.originScreen = { x: event.clientX, y: event.clientY };
    this.createPreview();
    this.updatePreview(this.origin);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
  };

  private onMouseMove = (event: MouseEvent) => {
    if (this.origin) {
      this.updatePreview(this.canvasPoint(event));
    }
  };

  private onMouseUp = (event: MouseEvent) => {
    if (!this.origin || event.button !== 0) {
      return;
    }
    const dragged =
      Math.abs(event.clientX - this.originScreen.x) + Math.abs(event.clientY - this.originScreen.y) >= DRAG_DISTANCE;
    if (!dragged && !this.secondPress) {
      return; // a click, the next one is the other end
    }
    this.finish(this.canvasPoint(event));
  };

  // A right click cancels, and keeps the item under the pointer from opening its menu
  private onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    this.cancel();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      this.cancel();
    }
  };

  /** Scene point under the pointer, on the drawing grid when snapping is on. */
  private canvasPoint(event: MouseEvent): Point {
    const transform = this.context.transformation;
    const zeroZero = this.context.getZeroZeroTransformationPoint();
    const point = {
      x: (event.pageX - (zeroZero.x + transform.x)) / transform.k,
      y: (event.pageY - (zeroZero.y + transform.y)) / transform.k,
    };
    const project = this.project();
    return snapPoint(point, project?.snap_to_grid ? project.drawing_grid_size : null);
  }

  private createPreview() {
    const canvas = select(this.svg()).select<SVGGElement>('g.canvas');
    const tag = this.toolType === 'rectangle' ? 'rect' : this.toolType === 'ellipse' ? 'ellipse' : 'line';
    this.preview = canvas
      .append<SVGElement>(tag)
      .attr('class', 'shape-preview')
      .attr('fill', 'none')
      .attr('stroke', 'var(--mat-sys-primary)')
      .attr('stroke-width', 2)
      .attr('vector-effect', 'non-scaling-stroke')
      .style('pointer-events', 'none');
  }

  private updatePreview(end: Point) {
    const a = this.origin;
    const x = Math.min(a.x, end.x);
    const y = Math.min(a.y, end.y);
    const width = Math.abs(end.x - a.x);
    const height = Math.abs(end.y - a.y);
    switch (this.toolType) {
      case 'rectangle':
        this.preview.attr('x', x).attr('y', y).attr('width', width).attr('height', height);
        break;
      case 'ellipse':
        this.preview
          .attr('cx', x + width / 2)
          .attr('cy', y + height / 2)
          .attr('rx', width / 2)
          .attr('ry', height / 2);
        break;
      default:
        this.preview.attr('x1', a.x).attr('y1', a.y).attr('x2', end.x).attr('y2', end.y);
    }
  }

  private finish(end: Point) {
    const type = this.toolType;
    const mock = this.drawingsFactory.getDrawingMock(type);
    const built = buildShapeElement(type, mock.element, this.origin, end);
    this.reset();
    this.drawingsEventSource.drawingCompleted.emit(type);
    if (!built) {
      return;
    }
    mock.element = built.element;
    const svg = this.converter.convert(mock);

    this.drawingService.add(this.controller(), this.project().project_id, built.x, built.y, svg).subscribe({
      next: (drawing: Drawing) => {
        this.drawingsDataSource.add(drawing);
        this.toasterService.success('Drawing created.');
      },
      error: (err) => {
        this.toasterService.error(err.error?.message || err.message || 'Failed to create drawing');
      },
    });
  }

  ngOnDestroy() {
    this.deactivate();
    this.subscription?.unsubscribe();
  }
}
