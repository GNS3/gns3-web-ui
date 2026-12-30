import { formatDate } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ImageManagerComponent } from './image-manager.component';
import { ControllerService } from '@services/controller.service';
import { ImageManagerService } from '@services/image-manager.service';
import { ImageUploadSessionService } from '@services/image-upload-session.service';
import { ToasterService } from '@services/toaster.service';
import { MatDialog } from '@angular/material/dialog';
import { Controller } from '@models/controller';
import { PermissionService } from '@services/permission.service';

describe('ImageManagerComponent', () => {
  it('keeps completed uploads until their exact nested path is in the catalog', () => {
    const row = { filename: 'router.qcow2', path: '/images/QEMU/VendorB/router.qcow2', uploadStatus: 'uploaded' };
    const context = {
      images: [{ filename: row.filename, path: '/images/QEMU/VendorA/router.qcow2' }],
      uploadRows: new Map([['upload', row]]),
    };
    const sync = (ImageManagerComponent.prototype as any).syncUploadedRowsWithPersistedData;
    sync.call(context);
    expect(context.uploadRows.size).toBe(1);
    context.images.push({ filename: row.filename, path: row.path });
    sync.call(context);
    expect(context.uploadRows.size).toBe(0);
  });

  describe('prototype methods', () => {
    it('should have ngOnInit method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).ngOnInit).toBe('function');
    });

    it('should have ngOnDestroy method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).ngOnDestroy).toBe('function');
    });

    it('should have getImages method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).getImages).toBe('function');
    });

    it('should have onPageEvent method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).onPageEvent).toBe('function');
    });

    it('should have onSearchChange method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).onSearchChange).toBe('function');
    });

    it('should have list and grid view controls', () => {
      expect(typeof (ImageManagerComponent.prototype as any).toggleView).toBe('function');
    });

    it('should have image detail controls', () => {
      expect(typeof (ImageManagerComponent.prototype as any).selectImage).toBe('function');
      expect(typeof (ImageManagerComponent.prototype as any).closeDetails).toBe('function');
    });

    it('should have filter and sort controls', () => {
      expect(typeof (ImageManagerComponent.prototype as any).onTypeFilterChange).toBe('function');
      expect(typeof (ImageManagerComponent.prototype as any).onSortByChange).toBe('function');
      expect(typeof (ImageManagerComponent.prototype as any).onSortChange).toBe('function');
    });

    it('should have isHighlighted method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).isHighlighted).toBe('function');
    });

    it('should have isPersistedRow method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).isPersistedRow).toBe('function');
    });

    it('should have hasUploadState method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).hasUploadState).toBe('function');
    });

    it('should have formatImageSize method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).formatImageSize).toBe('function');
    });

    it('should have deleteFile method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).deleteFile).toBe('function');
    });

    it('should have cancelUpload method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).cancelUpload).toBe('function');
    });

    it('should have onRowCheckboxClick method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).onRowCheckboxClick).toBe('function');
    });

    it('should have trackByRow method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).trackByRow).toBe('function');
    });

    it('should have isAllSelected method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).isAllSelected).toBe('function');
    });

    it('should have selectAllImages method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).selectAllImages).toBe('function');
    });

    it('should have unChecked method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).unChecked).toBe('function');
    });

    it('should have allChecked method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).allChecked).toBe('function');
    });

    it('should have hasSelection method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).hasSelection).toBe('function');
    });

    it('should have selectedCount method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).selectedCount).toBe('function');
    });

    it('should have installAllImages method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).installAllImages).toBe('function');
    });

    it('should have pruneImages method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).pruneImages).toBe('function');
    });

    it('should have addImageDialog method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).addImageDialog).toBe('function');
    });

    it('should have deleteAllFiles method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).deleteAllFiles).toBe('function');
    });

    it('should have isRowSelected method', () => {
      expect(typeof (ImageManagerComponent.prototype as any).isRowSelected).toBe('function');
    });
  });

  describe('component integration', () => {
    let component: ImageManagerComponent;
    let fixture: ComponentFixture<ImageManagerComponent>;
    let mockDialog: any;
    let controller: Controller;

    beforeEach(async () => {
      vi.clearAllMocks();

      controller = {
        id: 1,
        name: 'Test Controller',
        host: 'localhost',
        port: 3080,
        protocol: 'http:',
        authToken: 'test-token',
      } as Controller;

      mockDialog = {
        open: vi.fn().mockReturnValue({ afterClosed: () => of(undefined) }),
      };

      await TestBed.configureTestingModule({
        imports: [ImageManagerComponent],
        providers: [
          {
            provide: PermissionService,
            useValue: {
              has: () => true,
              hasAny: () => true,
              privileges: () => new Set<string>(['Image.Audit', 'Image.Allocate']),
              loaded: () => true,
            },
          },
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: { paramMap: { get: vi.fn().mockReturnValue('1') } },
              queryParams: of({}),
            },
          },
          { provide: Router, useValue: { navigate: vi.fn() } },
          { provide: ControllerService, useValue: { get: vi.fn().mockResolvedValue(controller) } },
          {
            provide: ImageManagerService,
            useValue: {
              getImages: vi.fn().mockReturnValue(
                of([
                  { filename: 'router1.qcow2', path: '/images/QEMU/router1.qcow2', image_type: 'qemu', availability: 'available' },
                  { filename: 'router2.qcow2', path: '/images/QEMU/router2.qcow2', image_type: 'qemu', availability: 'available' },
                  { filename: 'core1.bin', path: '/images/IOS/core1.bin', image_type: 'ios', availability: 'available', created_at: '2026-12-24T13:54:11' },
                ] as any)
              ),
            },
          },
          { provide: ImageUploadSessionService, useValue: { events$: new Subject() } },
          { provide: ToasterService, useValue: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } },
        ],
      })
        // The standalone component imports MatDialogModule, whose component-level
        // provider wins over TestBed providers; override the token instead.
        .overrideProvider(MatDialog, { useValue: mockDialog })
        .compileComponents();

      fixture = TestBed.createComponent(ImageManagerComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();
    });

    afterEach(() => {
      if (fixture) {
        fixture.destroy();
      }
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should show the creation date in local time', () => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(
        formatDate(Date.UTC(2026, 11, 24, 13, 54, 11), 'medium', 'en-US')
      );
    });

    describe('select all with filters', () => {
      it('selects only the images matching the type and search filters', () => {
        component.filterType.set('qemu');
        component.searchText.set('router');
        fixture.detectChanges();

        component.selectAllImages();
        fixture.detectChanges();

        expect(Array.from(component.selectedPaths).sort()).toEqual([
          '/images/QEMU/router1.qcow2',
          '/images/QEMU/router2.qcow2',
        ]);
      });

      it('renders the filtered rows as checked', () => {
        component.filterType.set('qemu');
        fixture.detectChanges();

        component.selectAllImages();
        fixture.detectChanges();

        const inputs = Array.from(
          fixture.nativeElement.querySelectorAll(
            '.image-manager__table-container mat-row input[type="checkbox"]'
          )
        ) as HTMLInputElement[];
        expect(inputs.filter((input) => input.checked).length).toBe(2);
        const headerInput = fixture.nativeElement.querySelector(
          'mat-header-row input[type="checkbox"]'
        ) as HTMLInputElement;
        expect(headerInput.checked).toBe(true);
      });
    });
  });
});
