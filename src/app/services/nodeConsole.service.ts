import { EventEmitter, Injectable } from '@angular/core';
import { Controller } from '@models/controller';
import { Subject } from 'rxjs';
import { Node } from '../cartography/models/node';
import { Router } from '@angular/router';
import { ToasterService } from './toaster.service';
import { MapSettingsService } from './mapsettings.service';
import { environment } from 'environments/environment';

@Injectable()
export class NodeConsoleService {
  public nodeConsoleTrigger = new EventEmitter<Node>();
  public auxNodeConsoleTrigger = new EventEmitter<Node>();
  public closeNodeConsoleTrigger = new Subject<ConsoleCloseEvent>();
  public consoleResized = new Subject<ConsoleResizedEvent>();
  public openConsoles: number = 0;

  public readonly defaultConsoleWidth = 720;
  public readonly defaultConsoleHeight = 408;

  public readonly defaultNumberOfColumns = 80;
  public readonly defaultNumberOfRows = 24;

  private lastNumberOfColumns: number;
  private lastNumberOfRows: number;

  constructor(
    private router: Router,
    private toasterService: ToasterService,
    private mapSettingsService: MapSettingsService
  ) {}

  getNumberOfColumns() {
    return this.lastNumberOfColumns;
  }

  getNumberOfRows() {
    return this.lastNumberOfRows;
  }

  setNumberOfColumns(value: number) {
    this.lastNumberOfColumns = value;
  }

  setNumberOfRows(value: number) {
    this.lastNumberOfRows = value;
  }

  openConsoleForNode(node: Node) {
    this.nodeConsoleTrigger.emit(node);
  }

  openAuxConsoleForNode(node: Node) {
    this.auxNodeConsoleTrigger.emit(node);
  }

  closeConsoleForNode(node: Node, auxiliary: boolean = false) {
    this.closeNodeConsoleTrigger.next({ node, auxiliary });
  }

  getUrl(controller: Controller, node: Node) {
    let protocol: string = 'ws';
    if (controller.protocol === 'https:') {
      protocol = 'wss';
    }

    return `${protocol}://${controller.host}:${controller.port}/${environment.current_version}/projects/${node.project_id}/nodes/${node.node_id}/console/ws?token=${controller.authToken}`;
  }

  getAuxUrl(controller: Controller, node: Node) {
    let protocol: string = 'ws';
    if (controller.protocol === 'https:') {
      protocol = 'wss';
    }

    return `${protocol}://${controller.host}:${controller.port}/${environment.current_version}/projects/${node.project_id}/nodes/${node.node_id}/aux/ws?token=${controller.authToken}`;
  }

  sendTerminalSize(socket: WebSocket | null, cols: number, rows: number) {
    // Binary control frame: terminal data travels as text frames (AttachAddon),
    // so a binary JSON frame is an unambiguous side channel the server turns
    // into a console resize (docker exec pty / telnet NAWS / ssh pty size).
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(new Blob([JSON.stringify({ cols, rows })]));
    }
  }

  openConsolesForAllNodesInWidget(nodes: Node[]) {
    let nodesToStart = 'Please start the following nodes if you want to open consoles for them: ';
    let nodesToStartCounter = 0;
    nodes.forEach((n) => {
      if (n.console_type !== 'none') {
        if (n.status === 'started') {
          this.mapSettingsService.logConsoleSubject.next(true);
          // this timeout is required due to xterm.js implementation
          setTimeout(() => {
            this.openConsoleForNode(n);
          }, 500);
        } else {
          nodesToStartCounter++;
          nodesToStart += n.name + ' ';
        }
      }
    });
    if (nodesToStartCounter > 0) {
      this.toasterService.error(nodesToStart);
    }
  }

  openConsolesForAllNodesInNewTabs(nodes: Node[]) {
    let nodesToStart = 'Please start the following nodes if you want to open consoles in tabs for them: ';
    let nodesToStartCounter = 0;
    nodes.forEach((n) => {
      // opening a console in tab is supported for terminal console types
      if (n.console_type === 'telnet' || n.console_type === 'ssh' || n.console_type === 'docker_exec') {
        if (n.status === 'started') {
          let url = this.router.url.split('/');
          let urlString = `/static/web-ui/${url[1]}/${url[2]}/${url[3]}/${url[4]}/nodes/${n.node_id}`;
          window.open(urlString);
        } else {
          nodesToStartCounter++;
          nodesToStart += n.name + ' ';
        }
      }
    });
    if (nodesToStartCounter > 0) {
      this.toasterService.error(nodesToStart);
    }
  }
}

export interface ConsoleResizedEvent {
  width: number;
  height: number;
}

export interface ConsoleCloseEvent {
  node: Node;
  auxiliary: boolean;
}
