import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResizeEvent } from 'angular-resizable-element';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { of, throwError, Subject, BehaviorSubject } from 'rxjs';
import { MarkerManagerComponent } from './marker-manager.component';
import { MarkerService } from '@services/marker.service';
import { LinkService } from '@services/link.service';
import { LinksDataSource } from '../../../cartography/datasources/links-datasource';
import { MapLinksDataSource } from '../../../cartography/datasources/map-datasource';
import { NodesDataSource } from '../../../cartography/datasources/nodes-datasource';
import { MarkerRegistryService } from '@services/marker-registry.service';
import { ToasterService } from '@services/toaster.service';
import { WindowManagementService } from '@services/window-management.service';
import { ProjectPermissionService } from '@services/project-permission.service';
import { Controller } from '@models/controller';
import { Project } from '@models/project';

describe('MarkerManagerComponent', () => {
  let fixture: ComponentFixture<MarkerManagerComponent>;
  let component: MarkerManagerComponent;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let markerService: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let linkService: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let registry: any;

  const controller = { id: 1 } as Controller;
  const project = { project_id: 'proj-1' } as Project;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let linksDataSource: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mapLinksDataSource: any;

  beforeEach(async () => {
    // Every privilege the template gates on (the directive reads the signal).
    const privileges = ['Project.Audit', 'Project.Marker', 'Link.Marker'];
    markerService = {
      listDefinitions: vi.fn(),
      createDefinition: vi.fn(),
      updateDefinition: vi.fn(),
      deleteDefinition: vi.fn(),
      pauseDefinition: vi.fn(),
      aggregateList: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      setEnabled: vi.fn(),
    };
    linkService = { getLink: vi.fn() };
    registry = { reconcileLink: vi.fn(), rebuildFromAggregate: vi.fn(), removeLink: vi.fn() };
    linksDataSource = { get: vi.fn(), update: vi.fn(), getItems: vi.fn(() => []), changes: new BehaviorSubject([]) };
    mapLinksDataSource = { get: vi.fn(), update: vi.fn(), getItems: vi.fn(() => []) };

    await TestBed.configureTestingModule({
      imports: [MarkerManagerComponent],
      providers: [
        { provide: MarkerService, useValue: markerService },
        { provide: LinkService, useValue: linkService },
        { provide: LinksDataSource, useValue: linksDataSource },
        { provide: MapLinksDataSource, useValue: mapLinksDataSource },
        {
          provide: NodesDataSource,
          useValue: { get: vi.fn(), getItems: vi.fn(() => []), changes: new BehaviorSubject([]) },
        },
        { provide: MarkerRegistryService, useValue: registry },
        { provide: ToasterService, useValue: { success: vi.fn(), error: vi.fn() } },
        {
          provide: ProjectPermissionService,
          useValue: {
            privileges: () => new Set<string>(privileges),
            has: (privilege: string) => privileges.includes(privilege),
            hasAny: (names: string[]) => names.some((n) => privileges.includes(n)),
            loaded: () => true,
          },
        },
        {
          provide: WindowManagementService,
          useValue: {
            minimizedWindows: vi.fn(() => []),
            toggleMinimize: vi.fn(),
            restoreWindow: vi.fn(),
            isMinimized: vi.fn(() => false),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MarkerManagerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('controller', controller);
    fixture.componentRef.setInput('project', project);
  });

  it('reloads definitions and markers when a link is added', () => {
    markerService.listDefinitions.mockReturnValue(of({}));
    markerService.aggregateList.mockReturnValue(of({}));
    fixture.detectChanges();
    linksDataSource.getItems.mockReturnValue([{ link_id: 'l1', nodes: [] }]);
    linksDataSource.changes.next([{ link_id: 'l1', nodes: [] }]);
    expect(component.linkOptions().map((o) => o.id)).toEqual(['l1']);
    expect(markerService.aggregateList).toHaveBeenCalledTimes(2);
  });

  it('fits empty definitions to content while preserving other tabs and explicit sizing', () => {
    markerService.listDefinitions.mockReturnValue(of({}));
    markerService.aggregateList.mockReturnValue(of({}));
    fixture.detectChanges();
    expect(component.fitEmptyDefinitions()).toBe(true);
    expect(fixture.nativeElement.querySelector('.marker-manager').style.height).toBe('auto');
    component.activeTabIndex.set(1);
    expect(component.fitEmptyDefinitions()).toBe(false);
    component.activeTabIndex.set(0);
    component.manuallyResized.set(true);
    expect(component.fitEmptyDefinitions()).toBe(false);
  });

  it('mirrors a live resize into the window and suspends fit mode while resizing', () => {
    markerService.listDefinitions.mockReturnValue(of({}));
    markerService.aggregateList.mockReturnValue(of({}));
    fixture.detectChanges();
    expect(component.fitEmptyDefinitions()).toBe(true);
    component.chrome.onResizeStart();
    component.chrome.onResizing({
      rectangle: { left: 120, top: 80, width: 700, height: 460 },
    } as ResizeEvent);
    fixture.detectChanges();
    const element = fixture.nativeElement.querySelector('.marker-manager');
    expect(element.style.width).toBe('700px');
    // The fit-mode `height: auto` override yields to the live mirror.
    expect(element.style.height).toBe('460px');
    component.chrome.onResizeEnd({
      rectangle: { left: 120, top: 80, width: 700, height: 460 },
    } as ResizeEvent);
    expect(component.manuallyResized()).toBe(true);
    expect(component.fitEmptyDefinitions()).toBe(false);
  });

  it('a bare handle click on the fitted window neither jumps it nor kills auto-height', () => {
    // The fitted empty view renders height:auto (shorter than the 600 px
    // signal). A mousedown on a handle suspends fit mode — the gesture must
    // start from the RENDERED height, and ending it without a move must
    // leave the auto-height latch alone. Driven through the real
    // mwlResizeHandle wiring (mousedown → library → template handler).
    markerService.listDefinitions.mockReturnValue(of({}));
    markerService.aggregateList.mockReturnValue(of({}));
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement.querySelector('.marker-manager');
    expect(element.style.height).toBe('auto');
    // The fitted window is 240 px tall on screen while the signal says 600.
    element.getBoundingClientRect = () => DOMRect.fromRect({ x: 120, y: 80, width: 800, height: 240 });

    const handle: HTMLElement = element.querySelector('.gns3-window__resize-handle--bottom')!;
    handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 500, clientY: 320 }));
    fixture.detectChanges();

    // Fit mode yields to the signal for the gesture: seeded, not the 600 px default.
    expect(component.chrome.height()).toBe(240);
    expect(element.style.height).toBe('240px');

    // A mousedown-without-move still ends the gesture on mouseup: the
    // rectangle equals the starting one, so nothing latches.
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    fixture.detectChanges();
    expect(component.manuallyResized()).toBe(false);
    expect(component.fitEmptyDefinitions()).toBe(true);
    expect(element.style.height).toBe('auto');
  });

  it('loads definitions and aggregate on init', () => {
    markerService.listDefinitions.mockReturnValue(
      of({ arp: { bpf: 'arp', tag: 5, link_ids: ['a', 'b'] } })
    );
    markerService.aggregateList.mockReturnValue(
      of({ 'l1/global-arp': { bpf: 'arp', link_id: 'l1', inherited_from: 'arp' } })
    );

    fixture.detectChanges(); // triggers ngOnInit

    expect(component.definitions().length).toBe(1);
    expect(component.definitions()[0]).toMatchObject({ name: 'arp', bpf: 'arp', linkCount: 2 });
    expect(component.linkGroups().length).toBe(1);
    expect(component.linkGroups()[0].markers[0].name).toBe('global-arp');
  });

  describe('Definitions tab', () => {
    beforeEach(() => {
      markerService.listDefinitions.mockReturnValue(of({}));
      markerService.aggregateList.mockReturnValue(of({}));
      fixture.detectChanges();
    });

    it('creates a definition then reloads', () => {
      markerService.createDefinition.mockReturnValue(of({}));
      markerService.listDefinitions.mockClear();
      markerService.aggregateList.mockClear();

      component.definitionForm.setValue({
        name: 'icmp',
        bpf: 'icmp',
        tag: 1,
        color: null,
        highlight_duration: 800,
        direction: null,
        data_link_type: null,
      });
      component.submitDefinition();

      expect(markerService.createDefinition).toHaveBeenCalledWith(
        controller,
        'proj-1',
        // Definitions are direction-agnostic, so the form always maps to 'both'
        // (dirToBody) and submitDefinition() sends it explicitly to clear any filter.
        // data_link_type is null (Ethernet-only default) ⇒ omitted from the body.
        { name: 'icmp', bpf: 'icmp', tag: 1, highlight_duration: 800, direction: 'both' }
      );
      expect(markerService.listDefinitions).toHaveBeenCalled();
      expect(markerService.aggregateList).toHaveBeenCalled();
      expect(component.editingDefinition()).toBeNull();
    });

    it('shows no validation errors on the emptied form after a successful create', () => {
      markerService.createDefinition.mockReturnValue(of({}));
      component.definitionForm.patchValue({ name: 'icmp', bpf: 'icmp' });
      const form: HTMLFormElement = fixture.nativeElement.querySelector('form');

      form.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      expect(markerService.createDefinition).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelectorAll('mat-error').length).toBe(0);
    });

    it('sends DLT_EN10MB when a definition is set back to Ethernet only', () => {
      markerService.updateDefinition.mockReturnValue(of({}));
      vi.spyOn(component['dialog'], 'open').mockReturnValue({ afterClosed: () => of(true) } as any);
      component.definitions.set([{ name: 'icmp', data_link_type: 'DLT_C_HDLC' } as any]);
      component.editingDefinition.set('icmp');
      component.definitionForm.patchValue({ name: 'icmp', bpf: 'icmp', data_link_type: null });
      component.submitDefinition();
      expect(markerService.updateDefinition.mock.calls[0][3].data_link_type).toBe('DLT_EN10MB');
    });

    it('sends tag null when the tag is cleared on edit', () => {
      markerService.updateDefinition.mockReturnValue(of({}));
      component.startEditDefinition({
        name: 'icmp', bpf: 'icmp', tag: 7, color: null, highlight_duration: 800,
        direction: null, data_link_type: null, linkCount: 1, paused: false,
      });
      component.definitionForm.get('tag')!.setValue(null);
      component.submitDefinition();

      expect(markerService.updateDefinition).toHaveBeenCalledWith(
        controller,
        'proj-1',
        'icmp',
        expect.objectContaining({ tag: null })
      );
    });

    it('rejects a name starting with "global"', () => {
      component.definitionForm.setValue({
        name: 'global-foo',
        bpf: 'icmp',
        tag: null,
        color: null,
        highlight_duration: null,
        direction: null,
        data_link_type: null,
      });
      component.submitDefinition();
      expect(markerService.createDefinition).not.toHaveBeenCalled();
    });

    it('surfaces a server error on create', () => {
      markerService.createDefinition.mockReturnValue(
        throwError(() => ({ error: { message: 'Invalid BPF expression: foo bar' } }))
      );
      component.definitionForm.setValue({
        name: 'bad',
        bpf: 'foo bar',
        tag: null,
        color: null,
        highlight_duration: 500,
        direction: null,
        data_link_type: null,
      });
      component.submitDefinition();
      expect(component.defError()).toContain('Invalid BPF expression');
    });
  });

  describe('Links tab', () => {
    beforeEach(() => {
      markerService.listDefinitions.mockReturnValue(of({}));
      markerService.aggregateList.mockReturnValue(
        of({
          'l1/global-arp': { bpf: 'arp', link_id: 'l1', inherited_from: 'arp' },
          'l1/private-1': { bpf: 'tcp', link_id: 'l1' },
        })
      );
      fixture.detectChanges();
    });

    it('marks inherited markers read-only (name resolved, no inherited_from on private)', () => {
      const group = component.linkGroups()[0];
      const inherited = group.markers.find((m) => m.inherited_from);
      const priv = group.markers.find((m) => !m.inherited_from);
      expect(inherited?.inherited_from).toBe('arp');
      expect(priv?.inherited_from).toBeUndefined();
    });

    it('deletes a private marker then refreshes the link + aggregate', () => {
      markerService.delete.mockReturnValue(of(undefined));
      linkService.getLink.mockReturnValue(of({ link_id: 'l1', markers: {} }));
      markerService.aggregateList.mockClear();

      component.deleteMarker('l1', 'private-1');

      expect(markerService.delete).toHaveBeenCalledWith(controller, 'proj-1', 'l1', 'private-1');
      expect(linkService.getLink).toHaveBeenCalledWith(controller, 'proj-1', 'l1');
      expect(registry.reconcileLink).toHaveBeenCalled();
      expect(markerService.aggregateList).toHaveBeenCalled();
    });

    it('restores Both as the Direction of the add form after a reset', () => {
      component.markerForm.get('direction')!.setValue('tx');
      component.markerForm.reset();

      expect(component.markerForm.get('direction')!.value).toBe('both');
    });

    it('sends tag null when a private marker tag is cleared on edit', () => {
      markerService.update.mockReturnValue(of({}));
      linkService.getLink.mockReturnValue(of({ link_id: 'l1', markers: {} }));
      component.startEditMarker('l1', { name: 'private-1', bpf: 'tcp', link_id: 'l1', tag: 9 } as any);
      component.markerEditForm.get('tag')!.setValue(null);
      component.submitEditMarker('l1');

      expect(markerService.update).toHaveBeenCalledWith(
        controller,
        'proj-1',
        'l1',
        'private-1',
        expect.objectContaining({ tag: null })
      );
    });
  });

  describe('aggregate race', () => {
    it('drops a stale aggregate response resolving after a newer one', () => {
      // Regression: two overlapping aggregate GETs (loadAggregate fires after
      // every marker CRUD). The older, pre-mutation response must not apply
      // last — its clearing loop would wipe markers that were just created.
      const link = { link_id: 'l1', name: 'l1', markers: {} };
      linksDataSource.get.mockReturnValue(link);
      linksDataSource.getItems.mockReturnValue([link]);
      mapLinksDataSource.getItems.mockReturnValue([]);

      const stale = new Subject<any>();
      const fresh = new Subject<any>();
      markerService.aggregateList.mockReturnValueOnce(stale.asObservable()).mockReturnValueOnce(fresh.asObservable());

      component.loadAggregate(); // request #1 (older)
      component.loadAggregate(); // request #2 (newer)

      // Newer response lands first and carries the just-created marker.
      // (No `color` hex here — the hardcoded-colors pre-commit check flags
      // hex literals in staged files, and this test never asserts the value.)
      fresh.next({ 'l1/mymarker': { bpf: 'ip', link_id: 'l1' } });
      fresh.complete();
      expect(link.markers).toHaveProperty('mymarker');

      // Older (pre-mutation) response lands last — must be ignored.
      stale.next({});
      stale.complete();

      expect(link.markers).toHaveProperty('mymarker');
    });
  });

  describe('Replay tab (tag aggregate)', () => {
    /** Aggregate with tag 5 on two links (one still capturing) and paused tag 9. */
    const aggregate = () => ({
      'l1/global-arp': { bpf: 'arp', link_id: 'l1', node_id: 'n1', tag: 5, inherited_from: 'arp' },
      'l2/global-arp': { bpf: 'arp', link_id: 'l2', node_id: 'n2', tag: 5, inherited_from: 'arp', enabled: false },
      'l2/private-x': { bpf: 'icmp', link_id: 'l2', node_id: 'n2', tag: 5 },
      'l1/global-web': { bpf: 'tcp port 80', link_id: 'l1', node_id: 'n1', tag: 9, enabled: false },
    });

    beforeEach(() => {
      markerService.listDefinitions.mockReturnValue(of({}));
      markerService.pauseDefinition.mockReturnValue(of({}));
      markerService.aggregateList.mockReturnValue(of(aggregate()));
      fixture.detectChanges();
    });

    it('groups aggregate markers by tag client-side', () => {
      const tags = component.tags();
      expect(tags.map((t) => t.tag)).toEqual([5, 9]);

      const tag5 = tags[0];
      expect(tag5.markers).toHaveLength(3);
      expect(tag5.linkCount).toBe(2); // l1 + l2
      expect(tag5.enabled.map((m) => m.name)).toEqual(['global-arp', 'private-x']); // l2's copy is paused

      const tag9 = tags[1];
      expect(tag9.enabled).toHaveLength(0);
      expect(tag9.linkCount).toBe(1);
    });

    it('Replay emits immediately when nothing under the tag is capturing', () => {
      const emitted = vi.fn();
      component.startReplay.subscribe(emitted);

      component.startReplayFor(component.tags()[1]); // tag 9, all paused
      expect(emitted).toHaveBeenCalledWith(9);
      expect(component.pausePanelTag()).toBeNull();
    });

    it('capturing tags open the pause panel instead of emitting', () => {
      const emitted = vi.fn();
      component.startReplay.subscribe(emitted);

      component.startReplayFor(component.tags()[0]); // tag 5, two capturing
      expect(emitted).not.toHaveBeenCalled();
      expect(component.pausePanelTag()).toBe(5);
    });

    it('pauseAllAndReplay routes inherited copies via their definition, private ones per-link', () => {
      const emitted = vi.fn();
      component.startReplay.subscribe(emitted);
      markerService.setEnabled.mockReturnValue(of({}));
      markerService.aggregateList.mockClear();
      markerService.listDefinitions.mockClear();

      component.pauseAllAndReplay(component.tags()[0]);

      // tag 5 enabled = l1/global-arp (inherited from 'arp') + l2/private-x.
      // The server rejects per-link writes on inherited markers, so the ONE
      // definition pause covers both global-arp copies (incl. l2's paused one);
      // only the private marker takes the per-link fast path.
      expect(markerService.pauseDefinition).toHaveBeenCalledTimes(1);
      expect(markerService.pauseDefinition).toHaveBeenCalledWith(controller, 'proj-1', 'arp');
      expect(markerService.setEnabled).toHaveBeenCalledTimes(1);
      expect(markerService.setEnabled).toHaveBeenCalledWith(controller, 'proj-1', 'l2', 'private-x', false);
      expect(markerService.aggregateList).toHaveBeenCalled(); // refreshed aggregate
      expect(markerService.listDefinitions).toHaveBeenCalled(); // paused flags refreshed
      expect(emitted).toHaveBeenCalledWith(5);
      expect(component.pausingTag()).toBeNull();
      expect(component.pausePanelTag()).toBeNull();
    });

    it('pauseAllAndReplay surfaces failures and does not emit', () => {
      const emitted = vi.fn();
      component.startReplay.subscribe(emitted);
      markerService.setEnabled.mockReturnValue(
        throwError(() => ({ error: { message: 'nope' }, message: 'nope' }))
      );

      component.startReplayFor(component.tags()[0]); // opens the pause panel
      expect(component.pausePanelTag()).toBe(5);
      component.pauseAllAndReplay(component.tags()[0]);

      expect(emitted).not.toHaveBeenCalled();
      expect(component.pausingTag()).toBeNull();
      expect(component.pausePanelTag()).toBe(5); // panel stays open for a retry
    });
  });
});
