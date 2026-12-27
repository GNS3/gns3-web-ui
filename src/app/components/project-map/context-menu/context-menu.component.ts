import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { DomSanitizer } from '@angular/platform-browser';
import { Drawing } from '../../../cartography/models/drawing';
import { TextElement } from '../../../cartography/models/drawings/text-element';
import { Label } from '../../../cartography/models/label';
import { Node } from '../../../cartography/models/node';
import { Link } from '@models/link';
import { LinksDataSource } from '../../../cartography/datasources/links-datasource';
import { LinkNode } from '@models/link-node';
import { Project } from '@models/project';
import { Controller } from '@models/controller';
import { planTopologyDeletion } from '@utils/topology-deletion.util';
import { effectiveConsoleHost, effectiveConsoleType, PROXIED_CLOUD_CONSOLE_TYPES } from '@utils/node-console.util';
import { exportReadsConsole, nodeConfigCapabilities } from '@services/configuration-capabilities';
import { ProjectService } from '@services/project.service';
import { ShowNodeActionComponent } from './actions/show-node-action/show-node-action.component';
import { ConfigActionComponent } from './actions/config-action/config-action.component';
import { StartNodeActionComponent } from './actions/start-node-action/start-node-action.component';
import { SuspendNodeActionComponent } from './actions/suspend-node-action/suspend-node-action.component';
import { StopNodeActionComponent } from './actions/stop-node-action/stop-node-action.component';
import { ReloadNodeActionComponent } from './actions/reload-node-action/reload-node-action.component';
import { HttpConsoleActionComponent } from './actions/http-console/http-console-action.component';
import { HttpConsoleNewTabActionComponent } from './actions/http-console-new-tab/http-console-new-tab-action.component';
import { ConsoleDeviceActionBrowserComponent } from './actions/console-device-action-browser/console-device-action-browser.component';
import { AuxConsoleActionComponent } from './actions/aux-console-action/aux-console-action.component';
import { IsolateNodeActionComponent } from './actions/isolate-node-action/isolate-node-action.component';
import { UnisolateNodeActionComponent } from './actions/unisolate-node-action/unisolate-node-action.component';
import { ChangeHostnameActionComponent } from './actions/change-hostname/change-hostname-action.component';
import { ChangeSymbolActionComponent } from './actions/change-symbol/change-symbol-action.component';
import { DuplicateActionComponent } from './actions/duplicate-action/duplicate-action.component';
import { EditStyleActionComponent } from './actions/edit-style-action/edit-style-action.component';
import { EditTextActionComponent } from './actions/edit-text-action/edit-text-action.component';
import { EditConfigActionComponent } from './actions/edit-config/edit-config-action.component';
import { ExportConfigActionComponent } from './actions/export-config/export-config-action.component';
import { StartupSelectionActionComponent } from './actions/startup-selection-action/startup-selection-action.component';
import { WipeNodeActionComponent } from './actions/wipe-node-action/wipe-node-action.component';
import { ImportConfigActionComponent } from './actions/import-config/import-config-action.component';
import { IdlePcActionComponent } from './actions/idle-pc-action/idle-pc-action.component';
import { AutoIdlePcActionComponent } from './actions/auto-idle-pc-action/auto-idle-pc-action.component';
import { MoveLayerUpActionComponent } from './actions/move-layer-up-action/move-layer-up-action.component';
import { MoveLayerDownActionComponent } from './actions/move-layer-down-action/move-layer-down-action.component';
import { BringToFrontActionComponent } from './actions/bring-to-front-action/bring-to-front-action.component';
import { StartCaptureActionComponent } from './actions/start-capture/start-capture-action.component';
import { StopCaptureActionComponent } from './actions/stop-capture/stop-capture-action.component';
import { StartCaptureOnStartedLinkActionComponent } from './actions/start-capture-on-started-link/start-capture-on-started-link.component';
import { StartWebWiresharkActionComponent } from './actions/start-web-wireshark-action/start-web-wireshark-action.component';
import { StartWebWiresharkInlineActionComponent } from './actions/start-web-wireshark-inline-action/start-web-wireshark-inline-action.component';
import { PacketFiltersActionComponent } from './actions/packet-filters-action/packet-filters-action.component';
import { ResumeLinkActionComponent } from './actions/resume-link-action/resume-link-action.component';
import { SuspendLinkActionComponent } from './actions/suspend-link/suspend-link-action.component';
import { ToggleShowFiltersIconActionComponent } from './actions/toggle-show-filters-icon-action/toggle-show-filters-icon-action.component';
import { ResetLinkActionComponent } from './actions/reset-link/reset-link-action.component';
import { EditLinkStyleActionComponent } from './actions/edit-link-style-action/edit-link-style-action.component';
import { LockActionComponent } from './actions/lock-action/lock-action.component';
import { DeleteActionComponent } from './actions/delete-action/delete-action.component';
import { AlignHorizontallyActionComponent } from './actions/align-horizontally/align-horizontally.component';
import { AlignVerticallyActionComponent } from './actions/align_vertically/align-vertically.component';
import { ShowInFileManagerActionComponent } from './actions/show-in-file-manager-action/show-in-file-manager-action.component';
import { FixMissingImageActionComponent } from './actions/fix-missing-image-action/fix-missing-image-action.component';
import { HasProjectPrivilegeDirective } from '@directives/has-project-privilege.directive';

@Component({
  selector: 'app-context-menu',
  templateUrl: './context-menu.component.html',
  styleUrl: './context-menu.component.scss',
  imports: [
    CommonModule,
    MatMenuModule,
    ShowNodeActionComponent,
    ConfigActionComponent,
    StartNodeActionComponent,
    SuspendNodeActionComponent,
    StopNodeActionComponent,
    ReloadNodeActionComponent,
    HttpConsoleActionComponent,
    HttpConsoleNewTabActionComponent,
    ConsoleDeviceActionBrowserComponent,
    AuxConsoleActionComponent,
    IsolateNodeActionComponent,
    UnisolateNodeActionComponent,
    ChangeHostnameActionComponent,
    ChangeSymbolActionComponent,
    DuplicateActionComponent,
    EditStyleActionComponent,
    EditTextActionComponent,
    EditConfigActionComponent,
    ExportConfigActionComponent,
    WipeNodeActionComponent,
    StartupSelectionActionComponent,
    ImportConfigActionComponent,
    IdlePcActionComponent,
    AutoIdlePcActionComponent,
    MoveLayerUpActionComponent,
    MoveLayerDownActionComponent,
    BringToFrontActionComponent,
    StartCaptureActionComponent,
    StopCaptureActionComponent,
    StartCaptureOnStartedLinkActionComponent,
    StartWebWiresharkActionComponent,
    StartWebWiresharkInlineActionComponent,
    PacketFiltersActionComponent,
    ResumeLinkActionComponent,
    SuspendLinkActionComponent,
    ToggleShowFiltersIconActionComponent,
    ResetLinkActionComponent,
    EditLinkStyleActionComponent,
    LockActionComponent,
    DeleteActionComponent,
    AlignHorizontallyActionComponent,
    AlignVerticallyActionComponent,
    ShowInFileManagerActionComponent,
    FixMissingImageActionComponent,
    HasProjectPrivilegeDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContextMenuComponent implements OnInit {
  private sanitizer = inject(DomSanitizer);
  private changeDetector = inject(ChangeDetectorRef);
  private linksDataSource = inject(LinksDataSource);
  public projectService = inject(ProjectService);

  @Input() project: Project;
  @Input() controller: Controller;
  @Output() openWebWiresharkInline = new EventEmitter<{ link: Link; controller: Controller; project: Project }>();
  @Output() openWebConsoleInline = new EventEmitter<{ node: Node; controller: Controller; project: Project }>();
  @Output() openFileManagerInline = new EventEmitter<{ node: Node; controller: Controller }>();

  @ViewChild(MatMenuTrigger) contextMenu: MatMenuTrigger;

  topPosition;
  leftPosition;

  drawings: Drawing[] = [];
  nodes: Node[] = [];
  labels: Label[] = [];
  links: Link[] = [];
  linkNodes: LinkNode[] = [];

  hasTextCapabilities = false;
  isBundledController: boolean = false;

  constructor() {}

  ngOnInit() {
    this.setPosition(0, 0);

    this.isBundledController = this.controller.location === 'bundled';
  }

  public setPosition(top: number, left: number) {
    this.topPosition = this.sanitizer.bypassSecurityTrustStyle(top + 'px');
    this.leftPosition = this.sanitizer.bypassSecurityTrustStyle(left + 'px');
    this.changeDetector.detectChanges();
  }

  /** True when the single selected drawing is a text note, which has no style to edit. */
  get isTextNoteSelected(): boolean {
    return this.drawings.length === 1 && this.drawings[0].element instanceof TextElement;
  }

  public openMenuForDrawing(drawing: Drawing, top: number, left: number) {
    this.resetCapabilities();
    this.hasTextCapabilities = drawing.element instanceof TextElement;

    this.drawings = [drawing];
    this.setPosition(top, left);

    this.contextMenu.openMenu();
  }

  public openMenuForNode(node: Node, top: number, left: number) {
    this.resetCapabilities();

    this.nodes = [node];
    this.setPosition(top, left);

    this.contextMenu.openMenu();
  }

  public openMenuForLabel(label: Label, node: Node, top: number, left: number) {
    this.resetCapabilities();

    this.labels = [label];
    this.nodes = [node];
    this.setPosition(top, left);

    this.contextMenu.openMenu();
  }

  public openMenuForInterfaceLabel(linkNode: LinkNode, link: Link, top: number, left: number) {
    this.resetCapabilities();

    this.linkNodes = [linkNode];
    this.links = [link];
    this.setPosition(top, left);

    this.contextMenu.openMenu();
  }

  public openMenuForListOfElements(
    drawings: Drawing[],
    nodes: Node[],
    labels: Label[],
    links: Link[],
    top: number,
    left: number
  ) {
    this.resetCapabilities();

    this.drawings = drawings;
    this.nodes = nodes;
    this.labels = labels;
    this.links = links;
    this.setPosition(top, left);

    this.contextMenu.openMenu();
  }

  /**
   * Node types that don't support file manager, web console, or console browser —
   * same behavior as cloud nodes in the context menu.
   */
  isCloudLikeNode(nodeType: string): boolean {
    return nodeType === 'cloud' || nodeType === 'ethernet_switch' || nodeType === 'ethernet_hub' || nodeType === 'nat';
  }

  /**
   * Whether the web console actions are offered: cloud nodes expose a remote
   * console through their properties only (telnet and vnc can be proxied by the
   * server — their other console types are selectable but non-functional), and
   * among the other cloud-like nodes only the Ethernet switch has a console —
   * a telnet one.
   */
  offersConsole(node: Node): boolean {
    if (node.node_type === 'cloud') {
      const consoleType = effectiveConsoleType(node);
      return (
        node.status === 'started' && !!consoleType && PROXIED_CLOUD_CONSOLE_TYPES.includes(consoleType) && !!effectiveConsoleHost(node)
      );
    }
    return !this.isCloudLikeNode(node.node_type) || (node.node_type === 'ethernet_switch' && node.console_type === 'telnet');
  }

  /**
   * Whether the native protocol handler entry is offered: cloud nodes keep
   * their console settings in the remote_console_* properties, which neither
   * the console host nor port read by the gns3:// handler links carry.
   */
  offersDeviceConsole(node: Node): boolean {
    return !this.isCloudLikeNode(node.node_type) || (node.node_type === 'ethernet_switch' && node.console_type === 'telnet');
  }

  /**
   * Whether the auxiliary console group is offered: driven by the node data itself
   * (a non-empty aux port), never by a hardcoded node type list. Individual entries
   * refine the condition: terminal aux types for the web console entries, node types
   * for the native protocol handler entry.
   */
  offersAuxConsole(node: Node): boolean {
    return !!node.aux && node.aux_type !== 'none';
  }

  /** The project is a frozen distributed template: edits are refused server-side. */
  canIsolate(node: Node): boolean {
    return this.attachedLinks(node).some((link) => !link.suspend);
  }

  canUnisolate(node: Node): boolean {
    return this.attachedLinks(node).some((link) => link.suspend);
  }

  private attachedLinks(node: Node): Link[] {
    return this.linksDataSource
      .getItems()
      .filter((link) => link.nodes.some((linkNode) => linkNode.node_id === node.node_id));
  }

  get isFrozen(): boolean {
    return !!this.project?.frozen;
  }

  /** Selected nodes duplication may act on: a locked node cannot be cloned. */
  get duplicableNodes(): Node[] {
    return this.nodes.filter((node) => !node.locked);
  }

  /**
   * Privileges required to duplicate the current selection — one entry per
   * selected element kind, all of them required (the directive matches 'all').
   */
  get duplicatePrivileges(): string[] {
    const privileges: string[] = [];
    if (this.duplicableNodes.length) privileges.push('Node.Allocate');
    if (this.drawings.length) privileges.push('Drawing.Allocate');
    return privileges;
  }

  /** Privileges required to delete the current selection (nodes, drawings and/or links). */
  get deletePrivileges(): string[] {
    return planTopologyDeletion(this.nodes, this.drawings, this.links).requiredPrivileges;
  }

  /** Privileges required to change the layer or lock state of the current selection. */
  get layerPrivileges(): string[] {
    const privileges: string[] = [];
    if (this.nodes.length) privileges.push('Node.Modify');
    if (this.drawings.length) privileges.push('Drawing.Modify');
    return privileges;
  }

  /** Privilege required to edit the selected text: drawing text, link text or node/label text. */
  get editTextPrivileges(): string[] {
    if (this.drawings.length) return ['Drawing.Modify'];
    if (this.linkNodes.length) return ['Link.Modify'];
    return ['Node.Modify'];
  }

  /** Offline export stays available to users who may only audit the node. */
  exportPrivileges(node: Node): string[] {
    return exportReadsConsole(node) ? ['Node.Audit', 'Node.Console'] : ['Node.Audit'];
  }

  /** A started IOU or Dynamips router can also be read from its console. */
  offersRunningExport(node: Node): boolean {
    return ['dynamips', 'iou'].includes(node.node_type) && node.status === 'started';
  }

  /** Import writes the node's own startup file, which only some engines expose. */
  canImportConfig(node: Node): boolean {
    return nodeConfigCapabilities(node).canImport;
  }

  private resetCapabilities() {
    this.drawings = [];
    this.nodes = [];
    this.labels = [];
    this.linkNodes = [];
    this.links = [];
    this.hasTextCapabilities = false;
  }

  public onOpenWebWiresharkInline(data: { link: Link; controller: Controller; project: Project }) {
    this.openWebWiresharkInline.emit(data);
  }

  public onOpenWebConsoleInline(data: { node: Node; controller: Controller; project: Project }) {
    this.openWebConsoleInline.emit(data);
  }

  public onOpenFileManagerInline(data: { node: Node; controller: Controller }) {
    this.openFileManagerInline.emit(data);
  }
}
