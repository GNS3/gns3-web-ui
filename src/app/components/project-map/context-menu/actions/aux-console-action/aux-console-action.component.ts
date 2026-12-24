import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import * as ipaddr from 'ipaddr.js';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { NodeConsoleService } from '@services/nodeConsole.service';
import { NodeService } from '@services/node.service';
import { ToasterService } from '@services/toaster.service';
import { MapSettingsService } from '@services/mapsettings.service';
import { ProtocolHandlerService } from '@services/protocol-handler.service';

@Component({
  selector: 'app-aux-console-action',
  templateUrl: './aux-console-action.component.html',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuxConsoleActionComponent {
  private nodeConsoleService = inject(NodeConsoleService);
  private nodeService = inject(NodeService);
  private protocolHandlerService = inject(ProtocolHandlerService);
  private toasterService = inject(ToasterService);
  private mapSettingsService = inject(MapSettingsService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  readonly controller = input<Controller>(undefined);
  readonly nodes = input<Node[]>(undefined);
  private updatedNode = signal<Node | undefined>(undefined);

  /** Web terminal entries: offered when the aux port uses a terminal type the web console supports. */
  hasWebAuxConsole(): boolean {
    const node = this.nodes()?.[0];
    return !!node && !!node.aux && (node.aux_type === 'telnet' || node.aux_type === 'ssh');
  }

  /** Native entry: keeps the original node type condition (protocol handler based). */
  offersNativeAux(): boolean {
    const node = this.nodes()?.[0];
    return !!node && (node.node_type === 'docker' || node.node_type === 'dynamips' || node.node_type === 'qemu');
  }

  openInlineConsole() {
    const node = this.validatedNode();
    if (!node) return;

    this.mapSettingsService.logConsoleSubject.next(true);
    setTimeout(() => {
      this.nodeConsoleService.openAuxConsoleForNode(node);
      this.cdr.markForCheck();
    }, 500);
  }

  openNewTabConsole() {
    const node = this.validatedNode();
    if (!node) return;

    const url = this.router.url.split('/');
    const urlString = `/static/web-ui/${url[1]}/${url[2]}/${url[3]}/${url[4]}/nodes/${node.node_id}/aux`;
    window.open(urlString, '_blank');
  }

  openNativeConsole() {
    const currentNode = this.nodes()?.[0];
    if (!currentNode) return;

    this.nodeService.getNode(this.controller(), currentNode).subscribe({
      next: (node: Node) => {
        this.updatedNode.set(node);
        this.cdr.markForCheck();
        this.startNativeConsole(node);
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to get node information';
        this.toasterService.error(message);
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * Returns the single selected node after validating it, or null after showing an error toast.
   */
  private validatedNode(): Node | null {
    if (this.nodes().length !== 1) {
      return null;
    }

    const node = this.nodes()[0];

    if (node.status !== 'started') {
      this.toasterService.error(`Please start the node '${node.name}' before opening the console.`);
      return null;
    }

    if (!node.aux || !node.aux_type || node.aux_type === 'none') {
      this.toasterService.error(`Node '${node.name}' has no auxiliary console configured.`);
      return null;
    }

    // The auxiliary console WebSocket endpoint only supports terminal types
    if (node.aux_type !== 'telnet' && node.aux_type !== 'ssh') {
      this.toasterService.error(`Auxiliary console type '${node.aux_type}' is not supported in the web console.`);
      return null;
    }

    return node;
  }

  private startNativeConsole(node: Node) {
    if (node.status !== 'started') {
      this.toasterService.error('This node must be started before a console can be opened');
      return;
    }

    if (!node.aux || !node.aux_type || node.aux_type === 'none') {
      this.toasterService.error('Auxiliary console port is not set.');
      return;
    }

    let host = node.console_host;
    if (host === '0.0.0.0' || host === '0:0:0:0:0:0:0:0' || host === '::') {
      host = this.controller().host;
    }
    if (ipaddr.IPv6.isValid(host)) {
      host = `[${host}]`;
    }

    const uri = `gns3+${node.aux_type}://${host}:${node.aux}?name=${encodeURIComponent(node.name)}&project_id=${node.project_id}&node_id=${node.node_id}`;
    this.protocolHandlerService.open(uri);
  }
}
