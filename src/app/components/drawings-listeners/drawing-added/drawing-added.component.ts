import { ChangeDetectionStrategy, Component, inject, Input, OnChanges, SimpleChange } from '@angular/core';
import { DrawingsEventSource } from '../../../cartography/events/drawings-event-source';

/**
 * Relays the drawing tool chosen in the menu to the canvas tools.
 * Rectangles, ellipses and lines are drawn by ShapeDrawingComponent, curves by CurveDrawingComponent.
 */
@Component({
  selector: 'app-drawing-added',
  templateUrl: './drawing-added.component.html',
  styleUrl: './drawing-added.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawingAddedComponent implements OnChanges {
  @Input() selectedDrawing: string;

  private drawingsEventSource = inject(DrawingsEventSource);

  ngOnChanges(changes: { [propKey: string]: SimpleChange }) {
    if (changes['selectedDrawing'] && !changes['selectedDrawing'].isFirstChange()) {
      this.selectedDrawing = changes['selectedDrawing'].currentValue;

      // Text has its own click handling (TextEditorComponent), so it only releases the previous tool
      this.drawingsEventSource.selected.emit(this.selectedDrawing === 'text' ? '' : this.selectedDrawing);
    }
  }
}
