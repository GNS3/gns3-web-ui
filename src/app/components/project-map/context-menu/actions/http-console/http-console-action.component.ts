import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, inject, input, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { effectiveConsoleType } from '@utils/node-console.util';
import { NodeConsoleService } from '@services/nodeConsole.service';
import { ToasterService } from '@services/toaster.service';
import { MapSettingsService } from '@services/mapsettings.service';

@Component({
  selector: 'app-http-console-action',
  templateUrl: './http-console-action.component.html',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HttpConsoleActionComponent {
  private nodeConsoleService = inject(NodeConsoleService);
  private toasterService = inject(ToasterService);
  private mapSettingsService = inject(MapSettingsService);
  private cdr = inject(ChangeDetectorRef);

  readonly controller = input<Controller>(undefined);
  readonly project = input<Project>(undefined);
  readonly nodes = input<Node[]>(undefined);

  @Output() openWebConsoleInline = new EventEmitter<{ node: Node; controller: Controller; project: Project }>();

  openConsole() {
    // Only support single node for inline console
    if (this.nodes().length !== 1) {
      this.toasterService.error('Inline web console is only supported for a single node.');
      return;
    }

    const node = this.nodes()[0];
    const controller = this.controller();
    const project = this.project();

    if (!controller || !project) {
      return;
    }

    // Check if node is started
    if (node.status !== 'started') {
      this.toasterService.error(`Please start the node '${node.name}' before opening the console.`);
      return;
    }

    // Cloud nodes keep their console settings in the remote_console_* properties,
    // so the console type has to be resolved per node type
    const consoleType = effectiveConsoleType(node);

    // Check console type
    if (!consoleType || consoleType === 'none') {
      this.toasterService.error(`Node '${node.name}' has no console configured.`);
      return;
    }

    // For VNC and HTTP/HTTPS consoles, use inline window
    if (consoleType === 'vnc' || consoleType.startsWith('http')) {
      // Emit event to parent component to open inline window
      this.openWebConsoleInline.emit({
        node,
        controller,
        project,
      });
    } else if (consoleType === 'telnet' || consoleType === 'ssh' || consoleType === 'docker_exec') {
      // Terminal console: still use embedded widget (not inline window)
      this.mapSettingsService.logConsoleSubject.next(true);
      setTimeout(() => {
        this.nodeConsoleService.openConsoleForNode(node);
        this.cdr.markForCheck();
      }, 500);
    } else {
      this.toasterService.error(`Console type '${consoleType}' is not supported for inline web console.`);
    }
  }
}
