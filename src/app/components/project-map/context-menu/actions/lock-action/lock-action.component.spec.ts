import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { LockActionComponent } from './lock-action.component';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { NodesDataSource } from '../../../../../cartography/datasources/nodes-datasource';
import { DrawingsDataSource } from '../../../../../cartography/datasources/drawings-datasource';
import { NodeService } from '@services/node.service';
import { DrawingService } from '@services/drawing.service';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { ChangeDetectorRef } from '@angular/core';
import { Node } from '../../../../../cartography/models/node';
import { Drawing } from '../../../../../cartography/models/drawing';
import { Controller } from '@models/controller';
import { of, throwError } from 'rxjs';

describe('LockActionComponent', () => {
  let component: LockActionComponent;
  let fixture: ComponentFixture<LockActionComponent>;
  let mockDialog: MatDialog;
  let mockDialogRef: any;
  let mockNodesDataSource: NodesDataSource;
  let mockDrawingsDataSource: DrawingsDataSource;
  let mockNodeService: NodeService;
  let mockDrawingService: DrawingService;
  let mockProjectService: ProjectService;
  let mockToasterService: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let mockCdr: { markForCheck: ReturnType<typeof vi.fn> };

  const mockController: Controller = {
    id: 1,
    name: 'Test Controller',
    authToken: 'token',
    location: 'local',
    host: 'localhost',
    port: 8080,
    path: '/',
    ubridge_path: '/usr/local/bin/ubridge',
    protocol: 'http:',
    username: 'admin',
    password: 'admin',
    tokenExpired: false,
    status: 'stopped',
  };

  const createMockNode = (locked: boolean): Node => ({ locked } as Node);
  const createMockDrawing = (locked: boolean): Drawing => ({ locked } as Drawing);

  beforeEach(async () => {
    vi.clearAllMocks();

    mockDialogRef = {
      afterClosed: vi.fn().mockReturnValue(of(true)),
    } as any;

    mockDialog = {
      open: vi.fn().mockReturnValue(mockDialogRef),
    } as any;

    mockNodesDataSource = {
      update: vi.fn(),
    } as any;

    mockDrawingsDataSource = {
      update: vi.fn(),
    } as any;

    mockNodeService = {
      updateNode: vi.fn().mockReturnValue(of({})),
    } as any;

    mockDrawingService = {
      update: vi.fn().mockReturnValue(of({})),
    } as any;

    mockProjectService = {
      projectUpdateLockIcon: vi.fn(),
    } as any;

    mockToasterService = { success: vi.fn(), error: vi.fn() };
    mockCdr = { markForCheck: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [LockActionComponent, MatButtonModule, MatIconModule, MatMenuModule, MatDialogModule],
    })
      .overrideProvider(MatDialog, { useValue: mockDialog })
      .overrideProvider(NodesDataSource, { useValue: mockNodesDataSource })
      .overrideProvider(DrawingsDataSource, { useValue: mockDrawingsDataSource })
      .overrideProvider(NodeService, { useValue: mockNodeService })
      .overrideProvider(DrawingService, { useValue: mockDrawingService })
      .overrideProvider(ProjectService, { useValue: mockProjectService })
      .overrideProvider(ToasterService, { useValue: mockToasterService })
      .overrideProvider(ChangeDetectorRef, { useValue: mockCdr })
      .compileComponents();

    fixture = TestBed.createComponent(LockActionComponent);
    component = fixture.componentInstance;
  });

  describe('command label', () => {
    it('should show "Lock item" when one unlocked node is selected', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Lock item');
    });

    it('should show "Unlock item" when one locked node is selected', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(true)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Unlock item');
    });

    it('should show "Lock item" when one unlocked drawing is selected', () => {
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [createMockDrawing(false)]);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Lock item');
    });

    it('should show "Unlock item" when one locked drawing is selected', () => {
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [createMockDrawing(true)]);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Unlock item');
    });

    it('should show "Lock/unlock items" when multiple nodes are selected', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Lock/unlock items');
    });

    it('should show "Lock/unlock items" when nodes and drawings are both selected', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false)]);
      fixture.componentRef.setInput('drawings', [createMockDrawing(false)]);
      fixture.componentRef.setInput('controller', mockController);

      component.ngOnChanges();

      expect(component.command).toBe('Lock/unlock items');
    });
  });

  describe('lock()', () => {
    it('should directly perform lock/unlock for single node without dialog', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      component.lock();

      expect(mockDialog.open).not.toHaveBeenCalled();
    });

    it('should open confirmation dialog when multiple items are selected', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      component.lock();

      expect(mockDialog.open).toHaveBeenCalled();
    });

    it('should open dialog with correct data when locking multiple items', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      component.lock();

      expect(mockDialog.open).toHaveBeenCalledWith(
        ConfirmationDialogComponent,
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Lock selected items?',
            message: expect.stringContaining('2 selected items'),
            confirmButtonText: 'Lock items',
            tone: 'warning',
          }),
        })
      );
    });

    it('should perform lock/unlock after dialog confirmation', () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      component.lock();

      expect(mockDialogRef.afterClosed).toHaveBeenCalled();
    });
  });

  describe('performLockUnlock()', () => {
    it('should toggle lock state on all nodes', async () => {
      const mockNode = createMockNode(false);
      fixture.componentRef.setInput('nodes', [mockNode]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();

      expect(mockNode.locked).toBe(true);
      expect(mockNodeService.updateNode).toHaveBeenCalledWith(mockController, mockNode);
    });

    it('should toggle lock state on all drawings', async () => {
      const mockDrawing = createMockDrawing(false);
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [mockDrawing]);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();

      expect(mockDrawing.locked).toBe(true);
      expect(mockDrawingService.update).toHaveBeenCalledWith(mockController, mockDrawing);
    });

    it('should update nodesDataSource after node update', async () => {
      const mockNode = createMockNode(false);
      fixture.componentRef.setInput('nodes', [mockNode]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();

      expect(mockNodesDataSource.update).toHaveBeenCalled();
    });

    it('should update drawingsDataSource after drawing update', async () => {
      const mockDrawing = createMockDrawing(false);
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [mockDrawing]);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();

      expect(mockDrawingsDataSource.update).toHaveBeenCalled();
    });

    it('should update project lock icon', async () => {
      fixture.componentRef.setInput('nodes', [createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();

      expect(mockProjectService.projectUpdateLockIcon).toHaveBeenCalled();
    });

    it('should show error toast when nodeService.updateNode fails', async () => {
      (mockNodeService.updateNode as any).mockReturnValue(
        throwError(() => ({ error: { message: 'Failed to update node' } }))
      );
      const mockNode = createMockNode(false);
      fixture.componentRef.setInput('nodes', [mockNode]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      const cdrSpy = vi.spyOn(fixture.componentInstance['cdr'], 'markForCheck');
      await component.performLockUnlock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update node');
      expect(cdrSpy).toHaveBeenCalled();
    });

    it('should use fallback message when node error has no message', async () => {
      (mockNodeService.updateNode as any).mockReturnValue(throwError(() => ({})));
      const mockNode = createMockNode(false);
      fixture.componentRef.setInput('nodes', [mockNode]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update node lock status');
    });

    it('should show error toast when drawingService.update fails', async () => {
      (mockDrawingService.update as any).mockReturnValue(
        throwError(() => ({ error: { message: 'Failed to update drawing' } }))
      );
      const mockDrawing = createMockDrawing(false);
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [mockDrawing]);
      fixture.componentRef.setInput('controller', mockController);

      const cdrSpy = vi.spyOn(fixture.componentInstance['cdr'], 'markForCheck');
      await component.performLockUnlock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update drawing');
      expect(cdrSpy).toHaveBeenCalled();
    });

    it('should use fallback message when drawing error has no message', async () => {
      (mockDrawingService.update as any).mockReturnValue(throwError(() => ({})));
      const mockDrawing = createMockDrawing(false);
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', [mockDrawing]);
      fixture.componentRef.setInput('controller', mockController);

      await component.performLockUnlock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update drawing lock status');
    });
  });

  describe('lock() error handling', () => {
    it('should show error toast when afterClosed fails', async () => {
      (mockDialogRef.afterClosed as any).mockReturnValue(
        throwError(() => ({ error: { message: 'Dialog failed' } }))
      );
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      const cdrSpy = vi.spyOn(fixture.componentInstance['cdr'], 'markForCheck');
      component.lock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Dialog failed');
      expect(cdrSpy).toHaveBeenCalled();
    });

    it('should use fallback message when afterClosed error has no message', async () => {
      (mockDialogRef.afterClosed as any).mockReturnValue(throwError(() => ({})));
      fixture.componentRef.setInput('nodes', [createMockNode(false), createMockNode(false)]);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      component.ngOnChanges();

      component.lock();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to process lock confirmation');
    });
  });
  describe('mixed selection', () => {
    it('should lock every item instead of toggling each one', () => {
      const nodes = [createMockNode(true), createMockNode(false)];
      const drawings = [createMockDrawing(true), createMockDrawing(false)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);

      component.performLockUnlock();

      expect([...nodes, ...drawings].map((item) => item.locked)).toEqual([true, true, true, true]);
    });
  });

});
