import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { of, throwError } from 'rxjs';
import { BringToFrontActionComponent } from './bring-to-front-action.component';
import { Node } from '../../../../../cartography/models/node';
import { Drawing } from '../../../../../cartography/models/drawing';
import { Controller } from '@models/controller';
import { NodeService } from '@services/node.service';
import { DrawingService } from '@services/drawing.service';
import { NodesDataSource } from '../../../../../cartography/datasources/nodes-datasource';
import { DrawingsDataSource } from '../../../../../cartography/datasources/drawings-datasource';
import { ToasterService } from '@services/toaster.service';
import { ChangeDetectorRef } from '@angular/core';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('BringToFrontActionComponent', () => {
  let component: BringToFrontActionComponent;
  let fixture: ComponentFixture<BringToFrontActionComponent>;
  let mockNodeService: { update: ReturnType<typeof vi.fn> };
  let mockDrawingService: { update: ReturnType<typeof vi.fn> };
  let mockNodesDataSource: { update: ReturnType<typeof vi.fn>; getItems: ReturnType<typeof vi.fn> };
  let mockDrawingsDataSource: { update: ReturnType<typeof vi.fn>; getItems: ReturnType<typeof vi.fn> };
  let mockToasterService: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let mockCdr: { markForCheck: ReturnType<typeof vi.fn> };

  const mockController: Controller = {
    id: 1,
    name: 'Test Controller',
    location: 'local',
    host: 'localhost',
    port: 3080,
    path: '/',
    ubridge_path: '',
    protocol: 'http:',
    username: 'admin',
    password: 'admin',
    authToken: 'token',
    status: 'running',
    tokenExpired: false,
  };

  const createMockNode = (z = 0): Node => ({
    node_id: `node-${z}`,
    name: `Node ${z}`,
    status: 'started',
    console_host: '0.0.0.0',
    node_type: 'vpcs',
    project_id: 'proj1',
    command_line: '',
    compute_id: 'compute1',
    height: 50,
    width: 50,
    x: 0,
    y: 0,
    z,
    label: { text: '', x: 0, y: 0, style: '', rotation: 0 },
    locked: false,
    first_port_name: '',
    port_name_format: '',
    port_segment_size: 1,
    ports: [],
    properties: {} as any,
    symbol: '',
    symbol_url: '',
    console: 0,
    console_auto_start: false,
    console_type: '',
    node_directory: '',
  });

  const createMockDrawing = (z = 0): Drawing => ({
    drawing_id: `drawing-${z}`,
    project_id: 'proj1',
    rotation: 0,
    svg: '<svg></svg>',
    locked: false,
    x: 0,
    y: 0,
    z,
    element: { type: 'rect' } as any,
  });

  beforeEach(async () => {
    mockNodeService = { update: vi.fn().mockReturnValue(of({})) };
    mockDrawingService = { update: vi.fn().mockReturnValue(of({})) };
    mockNodesDataSource = { update: vi.fn(), getItems: vi.fn().mockReturnValue([createMockNode(50)]) };
    mockDrawingsDataSource = { update: vi.fn(), getItems: vi.fn().mockReturnValue([]) };
    mockToasterService = { success: vi.fn(), error: vi.fn() };
    mockCdr = { markForCheck: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [MatButtonModule, MatIconModule, MatMenuModule],
      providers: [
        { provide: NodeService, useValue: mockNodeService },
        { provide: DrawingService, useValue: mockDrawingService },
        { provide: NodesDataSource, useValue: mockNodesDataSource },
        { provide: DrawingsDataSource, useValue: mockDrawingsDataSource },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: ChangeDetectorRef, useValue: mockCdr },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BringToFrontActionComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('bringToFront', () => {
    // Selected items are given with the other items of the project, which are kept in the data sources.
    const select = (nodes: Node[], drawings: Drawing[], otherNodes: Node[] = [], otherDrawings: Drawing[] = []) => {
      mockNodesDataSource.getItems.mockReturnValue([...nodes, ...otherNodes]);
      mockDrawingsDataSource.getItems.mockReturnValue([...drawings, ...otherDrawings]);
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();
    };

    it('should move a drawing above a higher drawing that is not selected', () => {
      const lower = createMockDrawing(1);
      select([], [lower], [], [createMockDrawing(5)]);

      component.bringToFront();

      expect(lower.z).toBe(6);
    });

    it('should compare against nodes as well as drawings', () => {
      const drawing = createMockDrawing(2);
      select([], [drawing], [createMockNode(10)]);

      component.bringToFront();

      expect(drawing.z).toBe(11);
    });

    it('should not cap the layer at 100', () => {
      const node = createMockNode(1);
      select([node], [], [createMockNode(150)]);

      component.bringToFront();

      expect(node.z).toBe(151);
    });

    it('should send no requests when the selection is already above everything else', () => {
      const node = createMockNode(8);
      select([node], [], [createMockNode(2)], [createMockDrawing(5)]);

      component.bringToFront();

      expect(node.z).toBe(8);
      expect(mockNodeService.update).not.toHaveBeenCalled();
      expect(mockDrawingService.update).not.toHaveBeenCalled();
      expect(mockNodesDataSource.update).not.toHaveBeenCalled();
    });

    it('should keep the relative order of several selected items', () => {
      const nodes = [createMockNode(2), createMockNode(4)];
      const drawings = [createMockDrawing(3)];
      select(nodes, drawings, [createMockNode(9)]);

      component.bringToFront();

      expect(nodes[0].z).toBe(10);
      expect(drawings[0].z).toBe(11);
      expect(nodes[1].z).toBe(12);
    });

    it('should call nodesDataSource.update for each node', () => {
      const nodes = [createMockNode(0), createMockNode(1)];
      const drawings: Drawing[] = [];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();

      expect(mockNodesDataSource.update).toHaveBeenCalledTimes(2);
      expect(mockNodesDataSource.update).toHaveBeenCalledWith(nodes[0]);
      expect(mockNodesDataSource.update).toHaveBeenCalledWith(nodes[1]);
    });

    it('should call nodeService.update for each node', () => {
      const nodes = [createMockNode(0), createMockNode(1)];
      const drawings: Drawing[] = [];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();

      expect(mockNodeService.update).toHaveBeenCalledTimes(2);
      expect(mockNodeService.update).toHaveBeenCalledWith(mockController, nodes[0]);
      expect(mockNodeService.update).toHaveBeenCalledWith(mockController, nodes[1]);
    });

    it('should call drawingsDataSource.update for each drawing', () => {
      const nodes: Node[] = [];
      const drawings = [createMockDrawing(0), createMockDrawing(1)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();

      expect(mockDrawingsDataSource.update).toHaveBeenCalledTimes(2);
      expect(mockDrawingsDataSource.update).toHaveBeenCalledWith(drawings[0]);
      expect(mockDrawingsDataSource.update).toHaveBeenCalledWith(drawings[1]);
    });

    it('should call drawingService.update for each drawing', () => {
      const nodes: Node[] = [];
      const drawings = [createMockDrawing(0), createMockDrawing(1)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();

      expect(mockDrawingService.update).toHaveBeenCalledTimes(2);
      expect(mockDrawingService.update).toHaveBeenCalledWith(mockController, drawings[0]);
      expect(mockDrawingService.update).toHaveBeenCalledWith(mockController, drawings[1]);
    });

    it('should handle empty nodes and drawings arrays', () => {
      fixture.componentRef.setInput('nodes', []);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      expect(() => component.bringToFront()).not.toThrow();
    });
  });

  describe('button click', () => {
    it('should call bringToFront when button is clicked', () => {
      const nodes = [createMockNode(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      const button = fixture.nativeElement.querySelector('button');
      const bringToFrontSpy = vi.spyOn(component, 'bringToFront');

      button.click();

      expect(bringToFrontSpy).toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should show error toast when nodeService.update fails', async () => {
      mockNodeService.update.mockReturnValue(
        throwError(() => ({ error: { message: 'Failed to update node' } }))
      );
      const nodes = [createMockNode(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update node');
    });

    it('should use fallback message when nodeService.update error has no message', async () => {
      mockNodeService.update.mockReturnValue(throwError(() => ({})));
      const nodes = [createMockNode(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to bring node to front');
    });

    it('should call markForCheck when nodeService.update fails', async () => {
      mockNodeService.update.mockReturnValue(
        throwError(() => ({ error: { message: 'Failed' } }))
      );
      const nodes = [createMockNode(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', []);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      const cdrSpy = vi.spyOn(component['cdr'], 'markForCheck');
      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(cdrSpy).toHaveBeenCalled();
    });

    it('should show error toast when drawingService.update fails', async () => {
      mockDrawingService.update.mockReturnValue(
        throwError(() => ({ error: { message: 'Failed to update drawing' } }))
      );
      const nodes: Node[] = [];
      const drawings = [createMockDrawing(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update drawing');
    });

    it('should use fallback message when drawingService.update error has no message', async () => {
      mockDrawingService.update.mockReturnValue(throwError(() => ({})));
      const nodes: Node[] = [];
      const drawings = [createMockDrawing(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to bring drawing to front');
    });

    it('should call markForCheck when drawingService.update fails', async () => {
      mockDrawingService.update.mockReturnValue(
        throwError(() => ({ error: { message: 'Failed' } }))
      );
      const nodes: Node[] = [];
      const drawings = [createMockDrawing(0)];
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('drawings', drawings);
      fixture.componentRef.setInput('controller', mockController);
      fixture.detectChanges();

      const cdrSpy = vi.spyOn(component['cdr'], 'markForCheck');
      component.bringToFront();
      await vi.runAllTimersAsync();

      expect(cdrSpy).toHaveBeenCalled();
    });
  });
});
