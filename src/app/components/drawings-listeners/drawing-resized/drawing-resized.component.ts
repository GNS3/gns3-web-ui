import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, inject, input } from '@angular/core';
import { Subscription } from 'rxjs';
import { MapDrawingToSvgConverter } from '../../../cartography/converters/map/map-drawing-to-svg-converter';
import { DrawingsDataSource } from '../../../cartography/datasources/drawings-datasource';
import { DrawingsEventSource } from '../../../cartography/events/drawings-event-source';
import { ResizedDataEvent } from '../../../cartography/events/event-source';
import { resizeImageSvg } from '../../../cartography/helpers/resize-image-svg';
import { ImageElement } from '../../../cartography/models/drawings/image-element';
import { TextElement } from '../../../cartography/models/drawings/text-element';
import { Drawing } from '../../../cartography/models/drawing';
import { MapDrawing } from '../../../cartography/models/map/map-drawing';
import { Controller } from '@models/controller';
import { DrawingService } from '@services/drawing.service';
import { MapChangeDetectorRef } from '../../../cartography/services/map-change-detector-ref';
import { ToasterService } from '@services/toaster.service';

@Component({
  selector: 'app-drawing-resized',
  templateUrl: './drawing-resized.component.html',
  styleUrl: './drawing-resized.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawingResizedComponent implements OnInit, OnDestroy {
  readonly controller = input<Controller>(undefined);
  private drawingResized: Subscription;

  private drawingService = inject(DrawingService);
  private drawingsDataSource = inject(DrawingsDataSource);
  private drawingsEventSource = inject(DrawingsEventSource);
  private mapDrawingToSvgConverter = inject(MapDrawingToSvgConverter);
  private mapChangeDetectorRef = inject(MapChangeDetectorRef);
  private toasterService = inject(ToasterService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    this.drawingResized = this.drawingsEventSource.resized.subscribe((evt) => this.onDrawingResized(evt));
  }

  onDrawingResized(resizedEvent: ResizedDataEvent<MapDrawing>) {
    const drawing = this.drawingsDataSource.get(resizedEvent.datum.id);

    // Check if this is a rotation event (has rotation field)
    const isRotation = resizedEvent.rotation !== undefined;

    if (isRotation) {
      // Rotation: use update() method which includes rotation
      const previousRotation = drawing.rotation;
      const previousSvg = drawing.svg;
      const { x: previousX, y: previousY } = drawing;
      drawing.rotation = resizedEvent.rotation;
      // Rotating around the center moves the top left corner too
      drawing.x = resizedEvent.x;
      drawing.y = resizedEvent.y;
      drawing.svg = this.toSvg(drawing, resizedEvent);

      this.drawingService
        .update(this.controller(), drawing)
        .subscribe({
          next: (controllerDrawing: Drawing) => {
            this.drawingsDataSource.update(controllerDrawing);
          },
          error: (err) => {
            // The server rejected the rotation (e.g. RBAC: no Drawing.Modify):
            // revert the optimistic rotation/svg and force an un-gated redraw —
            // the restored signature equals the last rendered one, so the
            // gated redraw would skip and keep the rotated DOM.
            drawing.rotation = previousRotation;
            drawing.svg = previousSvg;
            drawing.x = previousX;
            drawing.y = previousY;
            this.drawingsDataSource.update(drawing);
            this.mapChangeDetectorRef.detectChanges();
            const message = err.error?.message || err.message || 'Failed to update drawing rotation';
            this.toasterService.error(message);
            this.cdr.markForCheck();
          },
        });
    } else {
      // Resize: use updateSizeAndPosition() method
      const svgString = this.toSvg(drawing, resizedEvent);

      this.drawingService
        .updateSizeAndPosition(this.controller(), drawing, resizedEvent.x, resizedEvent.y, svgString)
        .subscribe({
          next: (controllerDrawing: Drawing) => {
            this.drawingsDataSource.update(controllerDrawing);
          },
          error: (err) => {
            // The datasource still holds the accepted geometry (only the DOM
            // was resized during the gesture), so reverting is just an
            // un-gated redraw from the datasource.
            this.mapChangeDetectorRef.detectChanges();
            const message = err.error?.message || err.message || 'Failed to update drawing size';
            this.toasterService.error(message);
            this.cdr.markForCheck();
          },
        });
    }
  }

  private toSvg(drawing: Drawing, event: ResizedDataEvent<MapDrawing>): string {
    // Rotating a text does not change it, and building it again would lose its attributes
    if (event.datum.element instanceof TextElement) {
      return drawing.svg;
    }
    // The converter cannot build images
    return event.datum.element instanceof ImageElement
      ? resizeImageSvg(drawing.svg, event.width, event.height)
      : this.mapDrawingToSvgConverter.convert(event.datum);
  }

  ngOnDestroy() {
    this.drawingResized.unsubscribe();
  }
}
