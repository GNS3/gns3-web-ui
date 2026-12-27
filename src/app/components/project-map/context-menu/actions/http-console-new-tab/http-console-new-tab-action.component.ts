import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { VncConsoleService } from '@services/vnc-console.service';
import { ToasterService } from '@services/toaster.service';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { effectiveConsoleHost, effectiveConsoleType } from '@utils/node-console.util';
import { Router } from '@angular/router';

@Component({
  selector: 'app-http-console-new-tab-action',
  templateUrl: './http-console-new-tab-action.component.html',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HttpConsoleNewTabActionComponent {
  private vncConsoleService = inject(VncConsoleService);
  private toasterService = inject(ToasterService);
  private router = inject(Router);

  readonly controller = input<Controller>(undefined);
  readonly nodes = input<Node[]>(undefined);

  openConsole() {
    let nodesToStart = '';
    let nodesToStartCounter = 0;

    this.nodes().forEach((n) => {
      // Cloud nodes keep their console settings in the remote_console_* properties,
      // so the console type has to be resolved per node type
      const consoleType = effectiveConsoleType(n);
      if (consoleType && consoleType !== 'none') {
        if (n.status === 'started') {
          // Check console type to determine how to open the console
          if (consoleType === 'vnc') {
            // VNC console: use standalone page in new tab
            this.vncConsoleService.openVncConsole(this.controller(), n, true);
          } else if (consoleType.startsWith('http')) {
            // HTTP/HTTPS console: open directly in new tab
            let host = effectiveConsoleHost(n) || '';
            if (host === '0.0.0.0' || host === '0:0:0:0:0:0:0:0' || host === '::') {
              host = this.controller().host;
            }
            const uri = `${consoleType}://${host}:${n.console}`;
            window.open(uri, '_blank');
          } else if (consoleType === 'telnet' || consoleType === 'ssh' || consoleType === 'docker_exec') {
            // Terminal console: use existing URL-based approach in new tab
            let url = this.router.url.split('/');
            let urlString = `/static/web-ui/${url[1]}/${url[2]}/${url[3]}/${url[4]}/nodes/${n.node_id}`;
            window.open(urlString, '_blank');
          } else {
            this.toasterService.error(`Console type '${consoleType}' not supported in new tab for node ${n.name}.`);
          }
        } else {
          nodesToStartCounter++;
          nodesToStart += n.name + ' ';
        }
      }
    });

    if (nodesToStartCounter > 0) {
      this.toasterService.error(
        'Please start the following nodes if you want to open consoles in new tabs: ' + nodesToStart
      );
    }
  }
}
