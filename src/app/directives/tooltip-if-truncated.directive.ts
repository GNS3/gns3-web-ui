import { Directive, ElementRef, inject } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';

/**
 * Shows the sibling `matTooltip` only while the host element truncates its
 * text (ellipsis). Measures scrollWidth vs clientWidth on mouseenter and
 * toggles MatTooltip.disabled — show() re-checks that flag on every hover,
 * so a fully visible value stays silent while an ellipsised one reveals the
 * full text.
 *
 * The host must clip its own text (overflow hidden + white-space nowrap)
 * for the measurement to mean anything.
 *
 * Usage:
 *   <span
 *     class="my-filename"
 *     matTooltipPosition="above"
 *     [matTooltipPositionAtOrigin]="true"
 *     appTooltipIfTruncated
 *     [matTooltip]="row.filename"
 *   >{{ row.filename }}</span>
 */
@Directive({
  selector: '[appTooltipIfTruncated]',
  standalone: true,
  host: {
    '(mouseenter)': 'onMouseEnter()',
  },
})
export class TooltipIfTruncatedDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tooltip = inject(MatTooltip, { optional: true });

  protected onMouseEnter(): void {
    if (!this.tooltip) {
      return;
    }
    const el = this.element.nativeElement;
    this.tooltip.disabled = el.scrollWidth <= el.clientWidth;
  }
}
