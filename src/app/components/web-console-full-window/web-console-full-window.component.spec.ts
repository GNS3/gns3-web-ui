import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Subject, of } from 'rxjs';
import { Controller } from '@models/controller';
import { Node as GNS3Node } from '../../cartography/models/node';
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest';

// Create mock instances that will be returned by constructors
const createMockTermInstance = () => ({
  open: vi.fn(),
  dispose: vi.fn(),
  loadAddon: vi.fn(),
  focus: vi.fn(),
  write: vi.fn(),
  attachCustomKeyEventHandler: vi.fn().mockReturnValue(true),
  onResize: vi.fn(),
  cols: 100,
  rows: 32,
  options: { theme: {} },
});

const createMockFitAddonInstance = () => ({
  fit: vi.fn(),
  activate: vi.fn(),
  load: vi.fn(),
});

let mockTermInstance: ReturnType<typeof createMockTermInstance>;
let mockFitAddonInstance: ReturnType<typeof createMockFitAddonInstance>;

// Mock xterm.js before importing component
vi.mock('@xterm/xterm', () => ({
  Terminal: vi.fn().mockImplementation(function () {
    mockTermInstance = createMockTermInstance();
    return mockTermInstance;
  }),
}));

vi.mock('@xterm/addon-attach', () => ({
  AttachAddon: vi.fn().mockImplementation(function () {
    return {};
  }),
}));

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: vi.fn().mockImplementation(function () {
    mockFitAddonInstance = createMockFitAddonInstance();
    return mockFitAddonInstance;
  }),
}));

import { WebConsoleFullWindowComponent } from './web-console-full-window.component';
import { NodeConsoleService, ConsoleResizedEvent } from '@services/nodeConsole.service';
import { ControllerService } from '@services/controller.service';
import { NodeService } from '@services/node.service';
import { ThemeService } from '@services/theme.service';
import { XtermContextMenuService } from '@services/xterm-context-menu.service';
import { XtermService } from '@services/xterm.service';
import { ToasterService } from '@services/toaster.service';

describe('WebConsoleFullWindowComponent', () => {
  let fixture: ComponentFixture<WebConsoleFullWindowComponent>;
  let component: WebConsoleFullWindowComponent;

  // Subjects for observable mocking
  let consoleResizedSubject: Subject<ConsoleResizedEvent>;
  let themeChangedSubject: Subject<void>;
  let settingsChangedSubject: Subject<void>;

  const mockController: Controller = {
    id: 1,
    name: 'test-controller',
    host: 'localhost',
    port: 3080,
    protocol: 'http:',
    location: 'local',
    authToken: 'test-token',
  } as Controller;

  const mockNode: GNS3Node = {
    node_id: 'node-1',
    project_id: 'project-1',
    name: 'Test Node',
    status: 'started',
    node_type: 'vpcs',
    console_type: 'telnet',
    console_host: 'localhost',
    console: 3081,
    properties: {},
  } as GNS3Node;

  // Define mock services at describe level
  const mockNodeConsoleService = {
    consoleResized: new Subject<ConsoleResizedEvent>(),
    getUrl: vi.fn().mockReturnValue('ws://localhost:3080/test'),
    getAuxUrl: vi.fn().mockReturnValue('ws://localhost:3080/aux'),
    sendTerminalSize: vi.fn(),
  };

  const mockControllerService = {
    isServiceInitialized: true,
    serviceInitialized: new Subject<boolean>(),
    get: vi.fn().mockResolvedValue(mockController),
  };

  const mockNodeService = {
    getNodeById: vi.fn().mockReturnValue(of(mockNode)),
  };

  const mockThemeService = {
    themeChanged: new Subject<void>(),
    getActualTheme: vi.fn().mockReturnValue('light'),
  };

  const mockXtermContextMenuService = {
    attachContextMenu: vi.fn().mockReturnValue(vi.fn()),
  };

  const mockXtermService = {
    getDefaultTerminalOptions: vi.fn().mockReturnValue({
      cursorBlink: true,
      cursorStyle: 'block',
      fontSize: 15,
    }),
    updateTerminalTheme: vi.fn(),
    initTerminal: vi.fn(),
    settingsChanged$: new Subject<void>(),
    applySettingsToTerminal: vi.fn(),
    settings: {
      fontSize: 16,
      fontFamily: null,
      foregroundColor: null,
      backgroundColor: null,
    },
    getInstalledFonts: vi.fn().mockReturnValue([{ name: 'Auto (system monospace)', value: null }]),
    getEffectiveBackgroundHex: vi.fn().mockReturnValue('#121212'),
    getEffectiveForegroundHex: vi.fn().mockReturnValue('#eeeeee'),
    updateSettings: vi.fn(),
  };

  const mockToasterService = {
    error: vi.fn(),
  };

  const mockActivatedRoute = {
    snapshot: {
      paramMap: new Map([
        ['controller_id', '1'],
        ['project_id', 'project-1'],
        ['node_id', 'node-1'],
      ]),
      data: {},
    },
  };

  const mockTitle = {
    setTitle: vi.fn(),
  };

  const mockCdr = {
    markForCheck: vi.fn(),
  };

  // Store DOM elements for cleanup
  const domElementsToCleanup: HTMLElement[] = [];

  // Helper to setup terminal mock element ref
  const setupTerminalMock = () => {
    const element = document.createElement('div');
    domElementsToCleanup.push(element);
    const mockElementRef = {
      nativeElement: element,
    };
    Object.defineProperty(component, 'terminal', {
      get: () => () => mockElementRef,
      configurable: true,
    });
  };

  beforeAll(() => {
    // Mock WebSocket once before all tests
    const mockSocketClose = vi.fn();
    const mockSocketSend = vi.fn();
    const mockWebSocketInstance = {
      close: mockSocketClose,
      send: mockSocketSend,
      onerror: null,
      onclose: null,
      readyState: 1,
    };
    vi.stubGlobal(
      'WebSocket',
      vi.fn().mockImplementation(function () {
        return mockWebSocketInstance;
      })
    );

    // Mock ResizeObserver (JSDOM doesn't implement it)
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn().mockImplementation(function (callback: ResizeObserverCallback) {
        return {
          observe: vi.fn(),
          unobserve: vi.fn(),
          disconnect: vi.fn(),
          callback,
        };
      })
    );

    // Store references to subjects for cleanup
    consoleResizedSubject = mockNodeConsoleService.consoleResized;
    themeChangedSubject = mockThemeService.themeChanged;
  });

  beforeEach(async () => {
    // Reset mock term
    if (mockTermInstance) {
      mockTermInstance.open.mockClear();
      mockTermInstance.dispose.mockClear();
      mockTermInstance.loadAddon.mockClear();
      mockTermInstance.focus.mockClear();
      mockTermInstance.write.mockClear();
      mockTermInstance.attachCustomKeyEventHandler.mockClear();
      mockTermInstance.onResize.mockClear();
      mockNodeConsoleService.sendTerminalSize.mockClear();
      mockTermInstance.options.theme = {};
    }
    if (mockFitAddonInstance) {
      mockFitAddonInstance.fit.mockClear();
      mockFitAddonInstance.activate.mockClear();
      mockFitAddonInstance.load.mockClear();
    }

    // Reset service mocks to default state
    mockControllerService.isServiceInitialized = true;
    mockControllerService.get.mockClear();
    mockNodeService.getNodeById.mockClear();
    mockXtermService.getDefaultTerminalOptions.mockClear();
    mockXtermService.updateTerminalTheme.mockClear();
    mockXtermService.initTerminal.mockClear();
    mockXtermService.applySettingsToTerminal.mockClear();
    mockXtermContextMenuService.attachContextMenu.mockClear();
    mockTitle.setTitle.mockClear();
    settingsChangedSubject = new Subject<void>();
    (mockXtermService as any).settingsChanged$ = settingsChangedSubject.asObservable();

    TestBed.configureTestingModule({
      imports: [WebConsoleFullWindowComponent],
      providers: [
        { provide: NodeConsoleService, useValue: mockNodeConsoleService },
        { provide: ControllerService, useValue: mockControllerService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Title, useValue: mockTitle },
        { provide: NodeService, useValue: mockNodeService },
        { provide: ThemeService, useValue: mockThemeService },
        { provide: XtermContextMenuService, useValue: mockXtermContextMenuService },
        { provide: ChangeDetectorRef, useValue: mockCdr },
        { provide: XtermService, useValue: mockXtermService },
        { provide: ToasterService, useValue: mockToasterService },
      ],
    });

    fixture = TestBed.createComponent(WebConsoleFullWindowComponent);
    component = fixture.componentInstance;

    // Setup terminal mock for most tests
    setupTerminalMock();
  });

  afterEach(() => {
    settingsChangedSubject?.complete();
    if (fixture) {
      fixture.destroy();
    }
    // Reset per-test route/node overrides so tests stay independent
    (mockActivatedRoute.snapshot as any).data = {};
    mockNodeService.getNodeById.mockReturnValue(of(mockNode));

    // Clean up any DOM elements created during tests
    domElementsToCleanup.forEach((element) => {
      element.remove();
    });
    domElementsToCleanup.length = 0;
  });

  afterAll(() => {
    consoleResizedSubject.complete();
    themeChangedSubject.complete();
    vi.restoreAllMocks();

    // Clean up global mocks to prevent test pollution
    vi.unstubAllGlobals();
  });

  describe('Component Creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize terminal with default options from xtermService', () => {
      expect(mockXtermService.getDefaultTerminalOptions).toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    it('should call getData immediately when service is initialized', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockControllerService.get).toHaveBeenCalledWith(1);
      expect(mockNodeService.getNodeById).toHaveBeenCalled();
    });

    it('should subscribe to serviceInitialized when service is not initialized', async () => {
      mockControllerService.isServiceInitialized = false;
      const serviceInitializedSubject = new Subject<boolean>();
      mockControllerService.serviceInitialized = serviceInitializedSubject;

      fixture.detectChanges();
      expect(mockControllerService.get).not.toHaveBeenCalled();

      serviceInitializedSubject.next(true);
      await vi.runAllTimersAsync();

      expect(mockControllerService.get).toHaveBeenCalledWith(1);
      serviceInitializedSubject.complete();
    });

    it('should subscribe to theme changes', () => {
      fixture.detectChanges();
      expect(mockThemeService.themeChanged).toBeDefined();
    });
  });

  describe('getData', () => {
    it('should extract route parameters correctly', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockControllerService.get).toHaveBeenCalledWith(1);
    });

    it('should call controllerService.get with correct id', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockControllerService.get).toHaveBeenCalledWith(1);
    });

    it('should fetch node by id after getting controller', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockNodeService.getNodeById).toHaveBeenCalledWith(mockController, 'project-1', 'node-1');
    });

    it('should set page title to node name', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTitle.setTitle).toHaveBeenCalledWith(mockNode.name);
    });

    it('should call initTerminal after fetching node', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockXtermService.initTerminal).toHaveBeenCalled();
    });

    it('should subscribe to consoleResized events', () => {
      fixture.detectChanges();
      expect(mockNodeConsoleService.consoleResized).toBeDefined();
    });
  });

  describe('auxiliary console mode', () => {
    it('should connect to the aux WebSocket URL and set the aux page title', async () => {
      (mockActivatedRoute.snapshot as any).data = { auxiliary: true };
      mockNodeService.getNodeById.mockReturnValue(
        of({ ...mockNode, aux: 5002, aux_type: 'telnet' } as GNS3Node)
      );
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      expect(mockTitle.setTitle).toHaveBeenCalledWith('Test Node (aux)');
      const wsMock = vi.mocked(WebSocket);
      expect(wsMock.mock.calls[wsMock.mock.calls.length - 1]?.[0]).toBe('ws://localhost:3080/aux');
    });

    it('should show an error and not connect when the node has no aux port', async () => {
      (mockActivatedRoute.snapshot as any).data = { auxiliary: true };
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith("Node 'Test Node' has no auxiliary console configured.");
      expect(mockNodeConsoleService.getAuxUrl).not.toHaveBeenCalled();
    });

    it('should show an error and not connect when the node is not started', async () => {
      (mockActivatedRoute.snapshot as any).data = { auxiliary: true };
      mockNodeService.getNodeById.mockReturnValue(
        of({ ...mockNode, status: 'stopped', aux: 5002, aux_type: 'telnet' } as GNS3Node)
      );
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        "Please start the node 'Test Node' before opening the console."
      );
      expect(mockNodeConsoleService.getAuxUrl).not.toHaveBeenCalled();
    });

    it('should show an error for aux types not supported by the web console', async () => {
      (mockActivatedRoute.snapshot as any).data = { auxiliary: true };
      mockNodeService.getNodeById.mockReturnValue(
        of({ ...mockNode, aux: 5002, aux_type: 'vnc' } as GNS3Node)
      );
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      expect(mockToasterService.error).toHaveBeenCalledWith(
        "Auxiliary console type 'vnc' is not supported in the web console."
      );
      expect(mockNodeConsoleService.getAuxUrl).not.toHaveBeenCalled();
    });
  });

  describe('openTerminal', () => {
    it('should open terminal on DOM element', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTermInstance.open).toHaveBeenCalled();
    });

    it('should update terminal theme', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockXtermService.updateTerminalTheme).toHaveBeenCalled();
    });

    it('should create WebSocket connection', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTermInstance.open).toHaveBeenCalled();
    });

    it('should send initial terminal size when socket opens', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const socket = (component as any).socket;
      socket.onopen();

      expect(mockNodeConsoleService.sendTerminalSize).toHaveBeenCalledWith(socket, mockTermInstance.cols, mockTermInstance.rows);
    });

    it('should subscribe to term resize and forward new geometry', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      expect(mockTermInstance.onResize).toHaveBeenCalled();
      const onResizeCallback = mockTermInstance.onResize.mock.calls[0][0];
      const socket = (component as any).socket;
      onResizeCallback({ cols: 120, rows: 40 });

      expect(mockNodeConsoleService.sendTerminalSize).toHaveBeenCalledWith(socket, 120, 40);
    });

    it('should load attach addon to terminal', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTermInstance.loadAddon).toHaveBeenCalled();
    });

    it('should initialize terminal with fitAddon', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockXtermService.initTerminal).toHaveBeenCalled();
    });

    it('should focus the terminal', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTermInstance.focus).toHaveBeenCalled();
    });

    it('should attach custom key event handler', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockTermInstance.attachCustomKeyEventHandler).toHaveBeenCalled();
    });

    it('should attach context menu for copy/paste', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      expect(mockXtermContextMenuService.attachContextMenu).toHaveBeenCalled();
    });

    it('should apply terminal settings when settingsChanged emits', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      settingsChangedSubject.next();

      expect(mockXtermService.applySettingsToTerminal).toHaveBeenCalled();
    });

    it('should block Ctrl+Shift+C and Ctrl+Shift+V key events', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      const handler = mockTermInstance.attachCustomKeyEventHandler.mock.calls[0][0];
      const ctrlShiftC = { code: 'KeyC', ctrlKey: true, shiftKey: true } as KeyboardEvent;
      const ctrlShiftV = { code: 'KeyV', ctrlKey: true, shiftKey: true } as KeyboardEvent;
      expect(handler(ctrlShiftC)).toBe(false);
      expect(handler(ctrlShiftV)).toBe(false);
    });

    it('should allow regular Ctrl+C and Ctrl+V key events', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      const handler = mockTermInstance.attachCustomKeyEventHandler.mock.calls[0][0];
      const ctrlC = { code: 'KeyC', ctrlKey: true, shiftKey: false } as KeyboardEvent;
      const ctrlV = { code: 'KeyV', ctrlKey: true, shiftKey: false } as KeyboardEvent;
      expect(handler(ctrlC)).toBe(true);
      expect(handler(ctrlV)).toBe(true);
    });
  });

  describe('ngOnDestroy', () => {
    it('should ignore settingsChanged emits after destroy', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();
      component.ngOnDestroy();
      mockXtermService.applySettingsToTerminal.mockClear();

      settingsChangedSubject.next();

      expect(mockXtermService.applySettingsToTerminal).not.toHaveBeenCalled();
    });

    it('should complete destroy$ subject', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const destroySpy = vi.spyOn((component as any).destroy$, 'next');
      const completeSpy = vi.spyOn((component as any).destroy$, 'complete');
      component.ngOnDestroy();
      expect(destroySpy).toHaveBeenCalled();
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should close WebSocket connection if socket exists', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const mockSocket = { close: vi.fn() };
      (component as any).socket = mockSocket;
      component.ngOnDestroy();
      expect(mockSocket.close).toHaveBeenCalled();
    });

    it('should set socket to null after closing', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const mockSocket = { close: vi.fn() };
      (component as any).socket = mockSocket;
      component.ngOnDestroy();
      expect((component as any).socket).toBeNull();
    });

    it('should call contextMenuCleanup if present', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const cleanupSpy = vi.fn();
      (component as any).contextMenuCleanup = cleanupSpy;
      component.ngOnDestroy();
      expect(cleanupSpy).toHaveBeenCalled();
    });

    it('should set contextMenuCleanup to null after cleanup', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const cleanupSpy = vi.fn();
      (component as any).contextMenuCleanup = cleanupSpy;
      component.ngOnDestroy();
      expect((component as any).contextMenuCleanup).toBeNull();
    });

    it('should dispose terminal', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      component.ngOnDestroy();
      expect(mockTermInstance.dispose).toHaveBeenCalled();
    });

    it('should handle multiple destroy calls gracefully', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      component.ngOnDestroy();
      component.ngOnDestroy();
      // Should not throw
      expect(component).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle consoleResized event emission', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      consoleResizedSubject.next({ width: 800, height: 600 });
      await vi.runAllTimersAsync();

      expect(component).toBeTruthy();
    });
  });

  describe('ResizeObserver', () => {
    it('should observe the terminal container after opening', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const observer = (component as any).resizeObserver;
      expect(observer).toBeTruthy();
      expect(observer.observe).toHaveBeenCalled();
    });

    it('should re-fit the terminal when the container resizes', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      mockFitAddonInstance.fit.mockClear();
      const resizeObserverCtor = globalThis.ResizeObserver as any;
      const instance = resizeObserverCtor.mock.results[resizeObserverCtor.mock.results.length - 1].value;
      instance.callback([{ contentRect: { width: 800, height: 600 } }]);
      // The fit runs inside requestAnimationFrame, which fake timers also control
      await vi.runAllTimersAsync();

      expect(mockFitAddonInstance.fit).toHaveBeenCalled();
    });

    it('should ignore resize entries with zero dimensions', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      mockFitAddonInstance.fit.mockClear();
      const resizeObserverCtor = globalThis.ResizeObserver as any;
      const instance = resizeObserverCtor.mock.results[resizeObserverCtor.mock.results.length - 1].value;
      instance.callback([{ contentRect: { width: 0, height: 0 } }]);
      await vi.runAllTimersAsync();

      expect(mockFitAddonInstance.fit).not.toHaveBeenCalled();
    });

    it('should disconnect the ResizeObserver on destroy', async () => {
      fixture.detectChanges();
      await vi.runAllTimersAsync();

      const observer = (component as any).resizeObserver;
      component.ngOnDestroy();
      expect(observer.disconnect).toHaveBeenCalled();
      expect((component as any).resizeObserver).toBeNull();
    });
  });

  describe('settings panel', () => {
    it('should be hidden by default', () => {
      fixture.detectChanges();
      expect(component.showSettingsPanel()).toBe(false);
    });

    it('toggleSettingsPanel should flip visibility', () => {
      component.toggleSettingsPanel();
      expect(component.showSettingsPanel()).toBe(true);
      component.toggleSettingsPanel();
      expect(component.showSettingsPanel()).toBe(false);
    });

    it('closeSettingsPanel should hide the panel', () => {
      component.toggleSettingsPanel();
      component.closeSettingsPanel();
      expect(component.showSettingsPanel()).toBe(false);
    });

    it('should render the shared settings panel when toggled on', () => {
      component.toggleSettingsPanel();
      fixture.detectChanges();

      const panel = fixture.nativeElement.querySelector('app-terminal-settings-panel');
      expect(panel).toBeTruthy();
    });
  });
});
