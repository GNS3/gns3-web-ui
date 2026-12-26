import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuxConsoleActionComponent } from './aux-console-action.component';
import { NodeConsoleService } from '@services/nodeConsole.service';
import { NodeService } from '@services/node.service';
import { ToasterService } from '@services/toaster.service';
import { MapSettingsService } from '@services/mapsettings.service';
import { ProtocolHandlerService } from '@services/protocol-handler.service';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('AuxConsoleActionComponent', () => {
  let fixture: ComponentFixture<AuxConsoleActionComponent>;
  let component: AuxConsoleActionComponent;
  let mockNodeConsoleService: { openAuxConsoleForNode: ReturnType<typeof vi.fn> };
  let mockNodeService: { getNode: ReturnType<typeof vi.fn> };
  let mockProtocolHandlerService: { open: ReturnType<typeof vi.fn> };
  let mockToasterService: { error: ReturnType<typeof vi.fn> };
  let mockMapSettingsService: { logConsoleSubject: { next: ReturnType<typeof vi.fn> } };
  let mockRouter: { url: string };

  const mockController: Controller = {
    id: 1,
    name: 'Test Controller',
    location: 'local',
    host: '192.168.1.100',
    port: 3080,
    path: '/',
    ubridge_path: '',
    protocol: 'http:',
    username: 'admin',
    password: 'admin',
    authToken: 'test-token',
    status: 'running',
    tokenExpired: false,
  };

  const createMockNode = (overrides: Partial<Node> = {}): Node => {
    const defaults: Node = {
      node_id: 'node-1',
      name: 'Test Node',
      status: 'started',
      console_host: '0.0.0.0',
      console: 3080,
      console_type: 'telnet',
      console_auto_start: false,
      node_type: 'dynamips',
      project_id: 'proj-1',
      command_line: '',
      compute_id: 'local',
      height: 50,
      width: 50,
      x: 0,
      y: 0,
      z: 0,
      label: { text: '', x: 0, y: 0, style: '', rotation: 0 },
      locked: false,
      first_port_name: '',
      port_name_format: '',
      port_segment_size: 1,
      ports: [],
      properties: {} as any,
      symbol: '',
      symbol_url: '',
      node_directory: '',
      aux: 0,
      aux_type: undefined,
    };
    return Object.assign({}, defaults, overrides);
  };

  beforeEach(async () => {
    mockNodeConsoleService = { openAuxConsoleForNode: vi.fn() };
    mockNodeService = { getNode: vi.fn().mockReturnValue(of(createMockNode())) };
    mockProtocolHandlerService = { open: vi.fn() };
    mockToasterService = { error: vi.fn() };
    mockMapSettingsService = { logConsoleSubject: { next: vi.fn() } };
    mockRouter = { url: '/controller/1/project/proj-1' };

    await TestBed.configureTestingModule({
      imports: [AuxConsoleActionComponent, MatButtonModule, MatIconModule, MatMenuModule],
    })
      .overrideProvider(NodeConsoleService, { useValue: mockNodeConsoleService })
      .overrideProvider(NodeService, { useValue: mockNodeService })
      .overrideProvider(ProtocolHandlerService, { useValue: mockProtocolHandlerService })
      .overrideProvider(ToasterService, { useValue: mockToasterService })
      .overrideProvider(MapSettingsService, { useValue: mockMapSettingsService })
      .overrideProvider(Router, { useValue: mockRouter })
      .compileComponents();

    fixture = TestBed.createComponent(AuxConsoleActionComponent);
    component = fixture.componentInstance;
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
    vi.spyOn(window, 'open').mockRestore?.();
  });

  const setNodes = (overrides: Partial<Node> = {}) => {
    fixture.componentRef.setInput('controller', mockController);
    fixture.componentRef.setInput('nodes', [createMockNode(overrides)]);
    fixture.detectChanges();
  };

  const clickButton = (index: number) => {
    const buttons = fixture.nativeElement.querySelectorAll('button[mat-menu-item]');
    buttons[index].click();
    fixture.detectChanges();
  };

  describe('template rendering', () => {
    it('should render web and native aux entries for a node with a terminal aux port', () => {
      setNodes({ aux: 5002, aux_type: 'telnet' });

      const buttons = fixture.nativeElement.querySelectorAll('button[mat-menu-item]');
      expect(buttons.length).toBe(3);
      expect(buttons[0].textContent).toContain('Aux console (Inline)');
      expect(buttons[1].textContent).toContain('Aux console in new tab');
      expect(buttons[2].textContent).toContain('Auxiliary console');
    });

    it('should render only the native entry when the aux type is not supported by the web console', () => {
      setNodes({ node_type: 'qemu', aux: 5002, aux_type: 'vnc' });

      const buttons = fixture.nativeElement.querySelectorAll('button[mat-menu-item]');
      expect(buttons.length).toBe(1);
      expect(buttons[0].textContent).toContain('Auxiliary console');
    });

    it('should render no web entries when the aux port is missing', () => {
      setNodes({ aux: 0 });

      const buttons = fixture.nativeElement.querySelectorAll('button[mat-menu-item]');
      expect(buttons.length).toBe(1);
      expect(buttons[0].textContent).toContain('Auxiliary console');
    });

    it('should render no entries for node types without native aux support', () => {
      setNodes({ node_type: 'iou', aux: 0 });

      const buttons = fixture.nativeElement.querySelectorAll('button[mat-menu-item]');
      expect(buttons.length).toBe(0);
    });
  });

  describe('openInlineConsole', () => {
    it('should open the auxiliary console in the embedded console window', async () => {
      const node = createMockNode({ aux: 5002, aux_type: 'telnet' });
      fixture.componentRef.setInput('controller', mockController);
      fixture.componentRef.setInput('nodes', [node]);
      fixture.detectChanges();
      clickButton(0);
      await vi.runAllTimersAsync();

      expect(mockMapSettingsService.logConsoleSubject.next).toHaveBeenCalledWith(true);
      expect(mockNodeConsoleService.openAuxConsoleForNode).toHaveBeenCalledWith(node);
    });

    it('should show error when the node is not started', async () => {
      setNodes({ status: 'stopped', aux: 5002, aux_type: 'telnet' });
      clickButton(0);
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        "Please start the node 'Test Node' before opening the console."
      );
      expect(mockNodeConsoleService.openAuxConsoleForNode).not.toHaveBeenCalled();
    });

    it('should show error when the node has no auxiliary console', async () => {
      fixture.componentRef.setInput('controller', mockController);
      fixture.componentRef.setInput('nodes', [createMockNode({ aux: 0 })]);
      fixture.detectChanges();
      // The inline button is hidden for a missing aux port, so the defensive branch is reached directly
      component.openInlineConsole();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith("Node 'Test Node' has no auxiliary console configured.");
      expect(mockNodeConsoleService.openAuxConsoleForNode).not.toHaveBeenCalled();
    });

    it('should show error for aux types not supported by the web console', async () => {
      fixture.componentRef.setInput('controller', mockController);
      fixture.componentRef.setInput('nodes', [createMockNode({ aux: 5002, aux_type: 'vnc' })]);
      fixture.detectChanges();
      // The web buttons are hidden for non-terminal aux types, so the defensive branch is reached directly
      component.openInlineConsole();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        "Auxiliary console type 'vnc' is not supported in the web console."
      );
      expect(mockNodeConsoleService.openAuxConsoleForNode).not.toHaveBeenCalled();
    });

    it('should do nothing when several nodes are selected', async () => {
      fixture.componentRef.setInput('controller', mockController);
      fixture.componentRef.setInput('nodes', [createMockNode({ aux: 5002 }), createMockNode()]);
      fixture.detectChanges();
      clickButton(0);
      await vi.runAllTimersAsync();

      expect(mockNodeConsoleService.openAuxConsoleForNode).not.toHaveBeenCalled();
    });
  });

  describe('openNewTabConsole', () => {
    it('should open the auxiliary console page in a new browser tab', async () => {
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
      setNodes({ aux: 5002, aux_type: 'telnet' });
      clickButton(1);
      await vi.runAllTimersAsync();

      expect(openSpy).toHaveBeenCalledWith(
        '/static/web-ui/controller/1/project/proj-1/nodes/node-1/aux',
        '_blank'
      );
    });

    it('should show error when the node is not started', async () => {
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
      setNodes({ status: 'stopped', aux: 5002, aux_type: 'telnet' });
      clickButton(1);
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        "Please start the node 'Test Node' before opening the console."
      );
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  describe('openNativeConsole', () => {
    it('should build the native aux URI from the fetched node', async () => {
      mockNodeService.getNode.mockReturnValue(
        of(
          createMockNode({
            console_host: '0.0.0.0',
            console: 5000,
            console_type: 'vnc',
            aux: 5002,
            aux_type: 'telnet',
            name: 'Router 1',
          })
        )
      );
      setNodes({ aux: 5002, aux_type: 'telnet' });
      clickButton(2);
      await vi.runAllTimersAsync();

      expect(mockProtocolHandlerService.open).toHaveBeenCalledWith(
        'gns3+telnet://192.168.1.100:5002?name=Router%201&project_id=proj-1&node_id=node-1'
      );
    });

    it('should show error when the fetched node is not started', async () => {
      mockNodeService.getNode.mockReturnValue(of(createMockNode({ status: 'stopped', aux: 5002 })));
      setNodes({ aux: 5002, aux_type: 'telnet' });
      clickButton(2);
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        'This node must be started before a console can be opened'
      );
      expect(mockProtocolHandlerService.open).not.toHaveBeenCalled();
    });

    it('should show error when the fetched node has no aux port', async () => {
      mockNodeService.getNode.mockReturnValue(of(createMockNode({ aux: null as any, aux_type: 'none' })));
      setNodes({ aux: 5002, aux_type: 'telnet' });
      clickButton(2);
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Auxiliary console port is not set.');
      expect(mockProtocolHandlerService.open).not.toHaveBeenCalled();
    });

    it('should show error toast when getNode fails', async () => {
      mockNodeService.getNode.mockReturnValue(throwError(() => ({ error: { message: 'Failed to fetch node' } })));
      setNodes({ aux: 5002, aux_type: 'telnet' });
      clickButton(2);
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to fetch node');
      expect(mockProtocolHandlerService.open).not.toHaveBeenCalled();
    });
  });
});
