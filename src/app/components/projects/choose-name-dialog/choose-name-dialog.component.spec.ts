import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ProjectService } from '@services/project.service';
import { ChooseNameDialogComponent } from './choose-name-dialog.component';
import { ToasterService } from '@services/toaster.service';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ResourcePoolsService } from '@services/resource-pools.service';
import { PermissionService } from '@services/permission.service';

describe('ChooseNameDialogComponent', () => {
  let fixture: ComponentFixture<ChooseNameDialogComponent>;
  let mockDialogRef: any;
  let mockProjectService: any;
  let mockToasterService: any;
  let mockController: Controller;
  let mockProject: Project;

  const createMockController = (): Controller =>
    ({
      id: 1,
      authToken: 'token',
      name: 'Test Controller',
      location: 'local',
      host: '192.168.1.100',
      port: 3080,
      path: '',
      ubridge_path: '',
      status: 'running',
      protocol: 'http:',
      username: '',
      password: '',
      tokenExpired: false,
    }) as Controller;

  const createMockProject = (): Project =>
    ({
      project_id: 'proj-123',
      name: 'Original Project Name',
      filename: 'test.gns3',
      status: 'opened',
      created_by: '',
      auto_close: true,
      auto_open: false,
      auto_start: false,
      scene_width: 2000,
      scene_height: 1000,
      zoom: 100,
      show_layers: false,
      snap_to_grid: false,
      show_grid: false,
      grid_size: 75,
      drawing_grid_size: 25,
      show_interface_labels: false,
      variables: [],
      path: '/path/to/project',
      readonly: false,
    }) as Project;

  beforeEach(async () => {
    mockDialogRef = {
      close: vi.fn(),
    };

    mockProjectService = {
      duplicate: vi.fn().mockReturnValue(of(undefined)),
    };

    mockToasterService = {
      success: vi.fn(),
      error: vi.fn(),
    };

    const mockResourcePoolsService = {
      getAll: vi.fn().mockReturnValue(of([{ resource_pool_id: 'pool-1', name: 'Pool 1' }])),
    };

    const mockPermissionService = {
      hasAny: vi.fn().mockReturnValue(true),
    };

    mockController = createMockController();
    mockProject = createMockProject();

    await TestBed.configureTestingModule({
      imports: [ChooseNameDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: ProjectService, useValue: mockProjectService },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: ResourcePoolsService, useValue: mockResourcePoolsService },
        { provide: PermissionService, useValue: mockPermissionService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChooseNameDialogComponent);
    fixture.componentRef.setInput('controller', mockController);
    fixture.componentRef.setInput('project', mockProject);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('Creation', () => {
    it('should create the component', () => {
      expect(fixture.componentInstance).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should initialize name from project name', () => {
      expect(fixture.componentInstance.name()).toBe(mockProject.name);
    });
  });

  describe('onCloseClick', () => {
    it('should close the dialog', () => {
      fixture.componentInstance.onCloseClick();

      expect(mockDialogRef.close).toHaveBeenCalled();
    });
  });

  describe('onSaveClick', () => {
    it('should call projectService.duplicate with correct parameters', () => {
      const newName = 'New Project Name';
      fixture.componentInstance.name.set(newName);

      fixture.componentInstance.onSaveClick();

      expect(mockProjectService.duplicate).toHaveBeenCalledWith(
        mockController,
        mockProject.project_id,
        newName,
        undefined,
      );
    });

    it('should pass targetPoolId when explicit pool selected', () => {
      fixture.componentInstance.name.set('Pool Project');
      fixture.componentInstance.selectedPoolId.set('pool-1');

      fixture.componentInstance.onSaveClick();

      expect(mockProjectService.duplicate).toHaveBeenCalledWith(
        mockController,
        mockProject.project_id,
        'Pool Project',
        'pool-1',
      );
    });

    it('should pass none when private pool selected', () => {
      fixture.componentInstance.name.set('Private Project');
      fixture.componentInstance.selectedPoolId.set('none');

      fixture.componentInstance.onSaveClick();

      expect(mockProjectService.duplicate).toHaveBeenCalledWith(
        mockController,
        mockProject.project_id,
        'Private Project',
        'none',
      );
    });

    it('should close the dialog when duplicate succeeds', async () => {
      fixture.componentInstance.onSaveClick();

      // Run fake timers to trigger the async callback
      await vi.runAllTimersAsync();

      expect(mockDialogRef.close).toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should show error toaster when duplicate fails with error.message', async () => {
      mockProjectService.duplicate.mockReturnValue(throwError(() => ({ error: { message: 'Duplicate failed' } })));

      fixture.componentInstance.onSaveClick();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Duplicate failed');
    });

    it('should use fallback message when duplicate error has no message', async () => {
      mockProjectService.duplicate.mockReturnValue(throwError(() => ({})));

      fixture.componentInstance.onSaveClick();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to duplicate project');
    });

    it('should call markForCheck when duplicate fails', async () => {
      mockProjectService.duplicate.mockReturnValue(throwError(() => ({ error: { message: 'Duplicate failed' } })));

      const cdrSpy = vi.spyOn(fixture.componentInstance['cd'], 'markForCheck');
      fixture.componentInstance.onSaveClick();
      await vi.runAllTimersAsync();

      expect(cdrSpy).toHaveBeenCalled();
    });
  });
});
