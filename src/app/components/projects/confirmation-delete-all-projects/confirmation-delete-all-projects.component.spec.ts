import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ConfirmationDeleteAllProjectsComponent } from './confirmation-delete-all-projects.component';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { of, throwError } from 'rxjs';

describe('ConfirmationDeleteAllProjectsComponent', () => {
  let fixture: ComponentFixture<ConfirmationDeleteAllProjectsComponent>;
  let mockProjectService: any;
  let mockToasterService: any;

  const mockDialogData = {
    controller: 'test-controller',
    deleteFilesPaths: [
      { project_id: 'project-1', filename: 'project1.gns3' },
      { project_id: 'project-2', filename: 'project2.gns3' },
    ],
    autoStart: false,
  };

  /**
   * The dialog runs one of two operations: `discard` (the projects page
   * bulk action, the default) or `delete` (the discarded view purge). Each
   * suite compiles the component with the matching dialog data.
   */
  const createComponent = async (dialogData: Record<string, unknown>): Promise<void> => {
    mockProjectService = {
      delete: vi.fn().mockReturnValue(of(null)),
      discard: vi.fn().mockReturnValue(of({})),
    };

    mockToasterService = {
      error: vi.fn(),
      success: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ConfirmationDeleteAllProjectsComponent, MatDialogModule, NoopAnimationsModule],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: ProjectService, useValue: mockProjectService },
        { provide: ToasterService, useValue: mockToasterService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmationDeleteAllProjectsComponent);
    fixture.detectChanges();
  };

  afterEach(() => {
    if (fixture) fixture.destroy();
  });

  describe('delete mode (operation: delete — the discarded view purge)', () => {
    beforeEach(async () => {
      await createComponent({ ...mockDialogData, operation: 'delete' });
    });

    describe('initial state', () => {
      it('should display deletion progress', () => {
        const compiled = fixture.nativeElement as HTMLElement;

        expect(compiled.querySelector('h1[mat-dialog-title]')?.textContent).toContain('Deleting projects');
        expect(compiled.querySelector('mat-spinner')).toBeTruthy();
      });

      it('should not duplicate confirmation actions', () => {
        const compiled = fixture.nativeElement as HTMLElement;
        const buttons = compiled.querySelectorAll('button[mat-button], button[mat-raised-button]');

        expect(buttons.length).toBe(0);
      });

      it('should start in the deleting state', () => {
        expect(fixture.componentInstance.isDelete()).toBeTruthy();
        expect(fixture.componentInstance.isUsedFiles()).toBeFalsy();
      });
    });

    describe('deleteAll()', () => {
      it('should set isDelete signal to true when called', () => {
        mockProjectService.delete.mockReturnValue(of({}));
        fixture.componentInstance.deleteAll();
        fixture.detectChanges();

        expect(fixture.componentInstance.isDelete()).toBeTruthy();
      });
    });

    describe('deleteFile()', () => {
      it('should call projectService.delete for each project', () => {
        mockProjectService.delete.mockReturnValue(of(null));

        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        expect(mockProjectService.delete).toHaveBeenCalledTimes(2);
        expect(mockProjectService.delete).toHaveBeenCalledWith('test-controller', 'project-1');
        expect(mockProjectService.delete).toHaveBeenCalledWith('test-controller', 'project-2');
      });

      it('should set isUsedFiles to true after successful deletions (null = 204 No Content)', () => {
        mockProjectService.delete.mockReturnValue(of(null));

        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        expect(fixture.componentInstance.isUsedFiles()).toBeTruthy();
        // null response means successful deletion (204 No Content)
        expect(fixture.componentInstance.successfulDeletions().length).toBe(2);
        expect(fixture.componentInstance.failedDeletions().length).toBe(0);
      });

      it('should set failedDeletions when HTTP errors occur', () => {
        const httpError = { status: 403, error: { message: 'Forbidden' } };
        mockProjectService.delete.mockReturnValue(throwError(() => httpError));

        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        // HTTP errors are caught and added to failedDeletions
        expect(fixture.componentInstance.failedDeletions().length).toBe(2);
        expect(fixture.componentInstance.successfulDeletions().length).toBe(0);
        expect(fixture.componentInstance.isUsedFiles()).toBeTruthy();
      });

      it('should correctly handle mixed success and failure deletions independently', () => {
        let callCount = 0;
        mockProjectService.delete.mockImplementation(() => {
          callCount++;
          // First call succeeds (null), second fails with HTTP error
          return callCount === 1
            ? of(null)
            : throwError(() => ({ status: 403, error: { message: 'Forbidden' } }));
        });

        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        // Each request is handled independently
        expect(fixture.componentInstance.successfulDeletions().length).toBe(1);
        expect(fixture.componentInstance.failedDeletions().length).toBe(1);
        expect(fixture.componentInstance.successfulDeletions()[0]).toEqual(mockDialogData.deleteFilesPaths[0]);
        expect(fixture.componentInstance.failedDeletions()[0].project).toEqual(mockDialogData.deleteFilesPaths[1]);
      });
    });

    describe('results view', () => {
      it('should render successful deletions as uniform list rows', () => {
        mockProjectService.delete.mockReturnValue(of(null));
        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        const compiled = fixture.nativeElement as HTMLElement;
        expect(compiled.querySelector('.deletion-result__section-title')?.textContent).toContain(
          '2 Projects deleted successfully'
        );

        const rows = compiled.querySelectorAll('.deletion-result__list li');
        expect(rows.length).toBe(2);
        expect(rows[0].textContent).toContain('1. project1.gns3');
        expect(rows[1].textContent).toContain('2. project2.gns3');
      });

      it('should render failed deletions with their error messages', () => {
        mockProjectService.delete.mockReturnValue(
          throwError(() => ({ error: { message: 'Forbidden' } }))
        );
        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        const compiled = fixture.nativeElement as HTMLElement;
        const errorTitle = compiled.querySelector('.deletion-result__section-title--error');
        expect(errorTitle?.textContent).toContain('2 Projects failed to delete');

        const rows = compiled.querySelectorAll('.deletion-result__list li');
        expect(rows.length).toBe(2);
        expect(rows[0].querySelector('strong')?.textContent).toContain('project1.gns3');
        expect(rows[0].querySelector('.deletion-result__error')?.textContent).toContain('Forbidden');
      });

      it('should render both sections for mixed outcomes', () => {
        let callCount = 0;
        mockProjectService.delete.mockImplementation(() => {
          callCount++;
          return callCount === 1 ? of(null) : throwError(() => ({ error: { message: 'Forbidden' } }));
        });
        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        const compiled = fixture.nativeElement as HTMLElement;
        const titles = compiled.querySelectorAll('.deletion-result__section-title');
        expect(titles.length).toBe(2);
        expect(titles[0].textContent).toContain('1 Project deleted successfully');
        expect(titles[1].textContent).toContain('1 Project failed to delete');
      });

      it('should not apply the dialog-title directive inside the results content', () => {
        mockProjectService.delete.mockReturnValue(of(null));
        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        const compiled = fixture.nativeElement as HTMLElement;
        const content = compiled.querySelector('div[mat-dialog-content]');
        expect(content).toBeTruthy();
        // Regression guard: a mat-dialog-title element nested in the content
        // inflates the list spacing via Material's title pseudo-element styles.
        expect(content?.querySelector('[mat-dialog-title]')).toBeNull();
        expect(compiled.querySelectorAll('.deletion-result__list p').length).toBe(0);
      });
    });

    describe('error handling', () => {
      beforeEach(() => {
        vi.clearAllMocks();
      });

      it('should handle HTTP errors gracefully without throwing', async () => {
        mockProjectService.delete.mockReturnValue(
          throwError(() => ({ error: { message: 'Delete failed' } }))
        );

        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        // Errors are caught per-request, forkJoin doesn't fail
        expect(mockToasterService.error).not.toHaveBeenCalled();
        expect(fixture.componentInstance.isUsedFiles()).toBeTruthy();
      });

      it('should call markForCheck when handling errors', async () => {
        mockProjectService.delete.mockReturnValue(
          throwError(() => ({ error: { message: 'Delete failed' } }))
        );

        const cdrSpy = vi.spyOn(fixture.componentInstance['cd'], 'markForCheck');
        fixture.componentInstance.deleteFile();
        fixture.detectChanges();

        expect(cdrSpy).toHaveBeenCalled();
      });
    });
  });

  describe('discard mode (operation: discard — the projects page bulk action)', () => {
    beforeEach(async () => {
      await createComponent({ ...mockDialogData });
    });

    it('should label the progress title as discarding', () => {
      const compiled = fixture.nativeElement as HTMLElement;

      expect(compiled.querySelector('h1[mat-dialog-title]')?.textContent).toContain('Discarding projects');
    });

    it('should call projectService.discard for each project', () => {
      mockProjectService.discard.mockReturnValue(of({}));

      fixture.componentInstance.deleteFile();
      fixture.detectChanges();

      expect(mockProjectService.discard).toHaveBeenCalledTimes(2);
      expect(mockProjectService.discard).toHaveBeenCalledWith('test-controller', 'project-1');
      expect(mockProjectService.discard).toHaveBeenCalledWith('test-controller', 'project-2');
      expect(mockProjectService.delete).not.toHaveBeenCalled();
    });

    it('should count a 200-with-body response as a success (discard answers the updated project)', () => {
      // Regression guard: the delete flow classified any non-null response as
      // a failure; discard answers 200 with the project object, so the
      // classification must key off the error wrapper, not null-ness.
      mockProjectService.discard.mockReturnValue(of({ name: 'project1', discarded_at: '2026-12-05T00:00:00Z' }));

      fixture.componentInstance.deleteFile();
      fixture.detectChanges();

      expect(fixture.componentInstance.successfulDeletions().length).toBe(2);
      expect(fixture.componentInstance.failedDeletions().length).toBe(0);
    });

    it('should label the results as discarded', () => {
      mockProjectService.discard.mockReturnValue(of({}));
      fixture.componentInstance.deleteFile();
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('.deletion-result__section-title')?.textContent).toContain(
        '2 Projects discarded successfully'
      );
    });
  });
});
