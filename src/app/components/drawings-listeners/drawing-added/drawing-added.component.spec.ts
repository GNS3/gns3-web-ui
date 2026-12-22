import { TestBed, ComponentFixture } from '@angular/core/testing';
import { DrawingAddedComponent } from './drawing-added.component';
import { DrawingsEventSource } from '../../../cartography/events/drawings-event-source';
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('DrawingAddedComponent', () => {
  let component: DrawingAddedComponent;
  let fixture: ComponentFixture<DrawingAddedComponent>;
  let mockDrawingsEventSource: any;

  beforeEach(async () => {
    mockDrawingsEventSource = { selected: { emit: vi.fn() } };
    await TestBed.configureTestingModule({
      imports: [DrawingAddedComponent],
      providers: [{ provide: DrawingsEventSource, useValue: mockDrawingsEventSource }],
    }).compileComponents();
    fixture = TestBed.createComponent(DrawingAddedComponent);
    component = fixture.componentInstance;
  });

  describe('ngOnChanges - selectedDrawing', () => {
    it('should emit drawingsEventSource.selected when selectedDrawing changes to non-text value', () => {
      fixture.detectChanges();

      component.selectedDrawing = 'rectangle';
      component.ngOnChanges({
        selectedDrawing: {
          currentValue: 'rectangle',
          previousValue: undefined,
          firstChange: false,
          isFirstChange: () => false,
        },
      });

      expect(mockDrawingsEventSource.selected.emit).toHaveBeenCalledWith('rectangle');
    });

    it('should release the previous tool when selectedDrawing changes to text', () => {
      fixture.detectChanges();

      component.selectedDrawing = 'text';
      component.ngOnChanges({
        selectedDrawing: {
          currentValue: 'text',
          previousValue: undefined,
          firstChange: false,
          isFirstChange: () => false,
        },
      });

      expect(mockDrawingsEventSource.selected.emit).toHaveBeenCalledWith('');
    });

    it('should not react to first change of selectedDrawing', () => {
      fixture.detectChanges();

      component.ngOnChanges({
        selectedDrawing: {
          currentValue: 'rectangle',
          previousValue: undefined,
          firstChange: true,
          isFirstChange: () => true,
        },
      });

      expect(mockDrawingsEventSource.selected.emit).not.toHaveBeenCalled();
    });
  });
});
