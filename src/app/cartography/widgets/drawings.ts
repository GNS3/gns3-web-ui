import { EventEmitter, Injectable } from '@angular/core';
import { drag } from 'd3-drag';

import { Draggable } from '../events/draggable';
import { DrawingContextMenu } from '../events/event-source';
import { ResizingEnd } from '../events/resizing';
import { SvgToDrawingConverter } from '../helpers/svg-to-drawing-converter';
import { MapSettingsManager } from '../managers/map-settings-manager';
import { Context } from '../models/context';
import { LineElement } from '../models/drawings/line-element';
import { Layer } from '../models/layer';
import { MapDrawing } from '../models/map/map-drawing';
import { SVGSelection } from '../models/types';
import { DrawingWidget } from './drawing';
import { HANDLE_NAMES, handleDrag } from './drawing-handles';
import { Widget } from './widget';
import { StyleTranslator } from './links/style-translator';

@Injectable()
export class DrawingsWidget implements Widget {
  public draggable = new Draggable<SVGGElement, MapDrawing>();
  public draggingEnabled = false;
  public resizingFinished = new EventEmitter<ResizingEnd<MapDrawing>>();
  public onContextMenu = new EventEmitter<DrawingContextMenu>();

  // public onContextMenu = new EventEmitter<NodeContextMenu>();
  // public onDrawingClicked = new EventEmitter<NodeClicked>();
  // public onDrawingDragged = new EventEmitter<NodeDragged>();
  // public onDrawingDragging = new EventEmitter<NodeDragging>();

  constructor(
    private drawingWidget: DrawingWidget,
    private svgToDrawingConverter: SvgToDrawingConverter,
    private context: Context,
    private mapSettings: MapSettingsManager
  ) {
    this.svgToDrawingConverter = new SvgToDrawingConverter();
  }

  public redrawDrawing(view: SVGSelection, drawing: MapDrawing) {
    this.drawingWidget.draw(this.selectDrawing(view, drawing));
  }

  public draw(view: SVGSelection) {
    const drawing = view.selectAll<SVGGElement, MapDrawing>('g.drawing').data(
      (layer: Layer) => {
        layer.drawings.forEach((d: MapDrawing) => {
          try {
            d.element = this.svgToDrawingConverter.convert(d.svg);
          } catch (error) {}
        });
        return layer.drawings;
      },
      (l: MapDrawing) => {
        return l.id;
      }
    );

    const drawing_enter = drawing
      .enter()
      .append<SVGGElement>('g')
      .attr('class', 'drawing')
      .attr('drawing_id', (l: MapDrawing) => l.id)
      .on('contextmenu', (event: any, l: MapDrawing) => {
        event.preventDefault();
        this.onContextMenu.emit(new DrawingContextMenu(event, l));
      });

    const merge = drawing.merge(drawing_enter);

    this.drawingWidget.draw(merge);

    drawing.exit().remove();

    if (!this.mapSettings.isReadOnly) {
      this.draggable.call(merge);
    }

    if (this.mapSettings.isReadOnly) {
      merge.selectAll('.drawing_handle').remove();
    } else {
      const callbacks = {
        redraw: (datum: MapDrawing) => this.redrawDrawing(view, datum),
        done: (datum: MapDrawing, rotated: boolean) => {
          const evt = this.createResizingEvent(datum);
          if (rotated) {
            evt.rotation = datum.rotation;
          }
          this.resizingFinished.emit(evt);
        },
      };
      HANDLE_NAMES.forEach((name) => {
        // select() hands the current datum down to the handle
        merge.select<SVGPathElement>(`path.handle_${name}`).call(handleDrag(name, this.context, callbacks));
      });
    }

    // Add drag behavior for freeform lines (similar to links)
    merge.each((datum: MapDrawing) => {
      if (datum.element instanceof LineElement && (datum.element as LineElement).drawing_type === 'freeform') {
        const line = datum.element as LineElement;
        const pathElement = view.select<SVGPathElement>(`g.drawing[drawing_id="${datum.id}"] path.line_element_freeform`);

        if (!pathElement.empty()) {
          const dragState = {
            startX: 0,
            startY: 0,
            startOffset: [0, 0] as [number, number],
          };

          pathElement.call(
            drag<SVGPathElement, MapDrawing>()
              .on('start', (event: any) => {
                document.body.style.cursor = 'grabbing';
                dragState.startX = event.x;
                dragState.startY = event.y;

                if (line.control_offset) {
                  dragState.startOffset = [line.control_offset[0], line.control_offset[1]];
                } else {
                  const midX = (line.x1 + line.x2) / 2;
                  const midY = (line.y1 + line.y2) / 2;
                  dragState.startOffset = [midX, midY];
                }
              })
              .on('drag', (event: any) => {
                const mousePos: [number, number] = [event.x, event.y];

                const startX = dragState.startX;
                const startY = dragState.startY;
                const startOffset = dragState.startOffset;

                const deltaX = mousePos[0] - startX;
                const deltaY = mousePos[1] - startY;

                const controlX = startOffset[0] + deltaX;
                const controlY = startOffset[1] + deltaY;

                // Update control offset (absolute coordinates like links)
                line.control_offset = [controlX, controlY];

                // Recalculate path
                const source: [number, number] = [line.x1, line.y1];
                const target: [number, number] = [line.x2, line.y2];
                const newPath = StyleTranslator.getFreeformBezierPath(source, target, [controlX, controlY]);
                pathElement.attr('d', newPath);

                this.redrawDrawing(view, datum);
              })
              .on('end', () => {
                document.body.style.cursor = 'initial';
                this.resizingFinished.emit(this.createResizingEvent(datum));
              })
          );
        }
      }
    });
  }

  private createResizingEvent(datum: MapDrawing) {
    const evt = new ResizingEnd<MapDrawing>();
    evt.x = datum.x;
    evt.y = datum.y;
    evt.width = datum.element.width;
    evt.height = datum.element.height;
    evt.datum = datum;
    return evt;
  }

  private selectDrawing(view: SVGSelection, drawing: MapDrawing) {
    return view.selectAll<SVGGElement, MapDrawing>(`g.drawing[drawing_id="${drawing.id}"]`);
  }
}
