import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { UntypedFormControl } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { Subscription } from 'rxjs';
import { NodesDataSource } from '../../../cartography/datasources/nodes-datasource';
import { Drawing } from '../../../cartography/models/drawing';
import { Node } from '../../../cartography/models/node';
import { ProjectWebServiceHandler } from '../../../handlers/project-web-service-handler';
import { Link } from '@models/link';
import { LogEvent } from '@models/logEvent';
import { Port } from '@models/port';
import { Project } from '@models/project';
import { Controller } from '@models/controller';
import { HttpController } from '@services/http-controller.service';
import { NodeService } from '@services/node.service';
import { NodeConsoleService } from '@services/nodeConsole.service';
import { ProtocolHandlerService } from '@services/protocol-handler.service';
import { ThemeService } from '@services/theme.service';
import { version } from '../../../version';
import { LogEventsDataSource } from './log-events-datasource';
import * as ipaddr from 'ipaddr.js';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-log-console',
  templateUrl: './log-console.component.html',
  styleUrls: ['./log-console.component.scss'],
  imports: [CommonModule, MatIconModule, MatButtonModule, MatMenuModule],
})
export class LogConsoleComponent implements OnInit, AfterViewInit, OnDestroy {
  private projectWebServiceHandler = inject(ProjectWebServiceHandler);
  private nodeService = inject(NodeService);
  private nodesDataSource = inject(NodesDataSource);
  private protocolHandlerService = inject(ProtocolHandlerService);
  private logEventsDataSource = inject(LogEventsDataSource);
  private httpService = inject(HttpController);
  private themeService = inject(ThemeService);
  private cd = inject(ChangeDetectorRef);
  private nodeConsoleService = inject(NodeConsoleService);

  @Input() controller: Controller;
  readonly project = input<Project>(undefined);

  readonly console = viewChild<ElementRef>('console');
  readonly commandInput = viewChild<ElementRef>('commandInput');

  /**
   * Focus the command input field
   */
  focusInput(): void {
    const input = this.commandInput();
    if (input?.nativeElement) {
      input.nativeElement.focus();
    }
  }

  private version = version;
  private nodeSubscription: Subscription;
  private linkSubscription: Subscription;
  private drawingSubscription: Subscription;
  private controllerRequestsSubscription: Subscription;
  private errorSubscription: Subscription;
  private warningSubscription: Subscription;
  private infoSubscription: Subscription;
  private resizeSubscription: Subscription;

  readonly command = model('');
  public filters: string[] = ['all', 'errors', 'warnings', 'info', 'map updates', 'controller requests'];
  public selectedFilter: string = 'all';
  public filteredEvents: LogEvent[] = [];

  private regexStart: RegExp = /^start (.*?)$/;
  private regexStop: RegExp = /^stop (.*?)$/;
  private regexSuspend: RegExp = /^suspend (.*?)$/;
  private regexReload: RegExp = /^reload (.*?)$/;
  private regexShow: RegExp = /^show (.*?)$/;
  private regexConsole: RegExp = /^console (.*?)$/;

  public style: object = {};
  public isDraggingEnabled: boolean = false;
  public isLightThemeEnabled: boolean = false;
  public selected = new UntypedFormControl(0);

  constructor() {}

  ngOnInit() {
    this.resizeSubscription = this.nodeConsoleService.consoleResized.subscribe((ev) => {
      this.style = { width: `${ev.width}px`, height: `${ev.height - 70}px` };
      this.cd.detectChanges();
    });

    this.themeService.getActualTheme() === 'light'
      ? (this.isLightThemeEnabled = true)
      : (this.isLightThemeEnabled = false);
    this.style = { width: '848px', height: '477px' };

    this.nodeSubscription = this.projectWebServiceHandler.nodeNotificationEmitter.subscribe((event) => {
      let node: Node = event.event as Node;
      let message: string = '';

      if (node.label) {
        message = `Event received: ${event.action} - ${this.printNode(node)}.`;
      } else {
        message = `Event received: ${event.action} - ${node.name}.`;
      }

      this.showMessage({
        type: 'map update',
        message: message,
      });
    });
    this.linkSubscription = this.projectWebServiceHandler.linkNotificationEmitter.subscribe((event) => {
      let link: Link = event.event as Link;
      let message = `Event received: ${event.action} - ${this.printLink(link)}.`;
      this.showMessage({
        type: 'map update',
        message: message,
      });
    });
    this.drawingSubscription = this.projectWebServiceHandler.drawingNotificationEmitter.subscribe((event) => {
      let drawing: Drawing = event.event as Drawing;
      let message = `Event received: ${event.action} - ${this.printDrawing(drawing)}.`;
      this.showMessage({
        type: 'map update',
        message: message,
      });
    });
    this.controllerRequestsSubscription = this.httpService.requestsNotificationEmitter.subscribe((message) => {
      this.showMessage({
        type: 'controller request',
        message: message,
      });
    });
    this.errorSubscription = this.projectWebServiceHandler.errorNotificationEmitter.subscribe((message) => {
      this.showMessage({
        type: 'error',
        message: message,
      });
    });
    this.warningSubscription = this.projectWebServiceHandler.warningNotificationEmitter.subscribe((message) => {
      this.showMessage({
        type: 'warning',
        message: message,
      });
    });
    this.infoSubscription = this.projectWebServiceHandler.infoNotificationEmitter.subscribe((message) => {
      this.showMessage({
        type: 'info',
        message: message,
      });
    });
  }

  ngAfterViewInit() {
    const console = this.console();
    if (console.nativeElement) console.nativeElement.scrollTop = console.nativeElement.scrollHeight;
  }

  ngOnDestroy() {
    this.nodeSubscription.unsubscribe();
    this.linkSubscription.unsubscribe();
    this.drawingSubscription.unsubscribe();
    this.controllerRequestsSubscription.unsubscribe();
    this.errorSubscription.unsubscribe();
    this.warningSubscription.unsubscribe();
    this.infoSubscription.unsubscribe();
    this.resizeSubscription.unsubscribe();
  }

  applyFilter(filter: string) {
    this.selectedFilter = filter;
    this.filteredEvents = this.getFilteredEvents();
    this.cd.detectChanges();
  }

  onKeyDown(event) {
    if (event.key === 'Enter') {
      this.handleCommand();
    }
  }

  handleCommand() {
    // A frozen distributed template refuses power operations server-side:
    // report it here instead of sending a request that can only fail.
    if (this.project()?.frozen && /^(start|stop|suspend|reload)\b/.test(this.command())) {
      this.showCommand(
        'This project is a frozen template: node power operations are disabled until every distributed copy is deleted.'
      );
      this.command.set('');
      this.cd.detectChanges();
      return;
    }
    if (this.command() === 'help' || this.command() === '') {
      this.showCommand(
        'Available commands: help, version, console {node name}, start all, start {node name}, stop all, stop {node name}, suspend all, suspend {node name}, reload all, reload {node name}, show {node name}.'
      );
    } else if (this.command() === 'version') {
      this.showCommand('Current version: ' + this.version);
    } else if (this.command() === 'start all') {
      this.showCommand('Starting all nodes…');
      this.nodeService.startAll(this.controller, this.project()).subscribe({
        next: () => this.showCommand('All nodes started.'),
        error: (err) => this.showCommandError('Could not start all nodes', err),
      });
    } else if (this.command() === 'stop all') {
      this.showCommand('Stopping all nodes…');
      this.nodeService.stopAll(this.controller, this.project()).subscribe({
        next: () => this.showCommand('All nodes stopped.'),
        error: (err) => this.showCommandError('Could not stop all nodes', err),
      });
    } else if (this.command() === 'suspend all') {
      this.showCommand('Suspending all nodes…');
      this.nodeService.suspendAll(this.controller, this.project()).subscribe({
        next: () => this.showCommand('All nodes suspended.'),
        error: (err) => this.showCommandError('Could not suspend all nodes', err),
      });
    } else if (this.command() === 'reload all') {
      this.showCommand('Reloading all nodes…');
      this.nodeService.reloadAll(this.controller, this.project()).subscribe({
        next: () => this.showCommand('All nodes reloaded.'),
        error: (err) => this.showCommandError('Could not reload all nodes', err),
      });
    } else if (
      this.regexStart.test(this.command()) ||
      this.regexStop.test(this.command()) ||
      this.regexSuspend.test(this.command()) ||
      this.regexReload.test(this.command()) ||
      this.regexShow.test(this.command()) ||
      this.regexConsole.test(this.command())
    ) {
      let splittedCommand = this.command().split(/[ ,]+/);
      let node = this.nodesDataSource.getItems().find((n) => n.name.valueOf() === splittedCommand[1].valueOf());
      if (node) {
        if (this.regexStart.test(this.command())) {
          if (node.missing_image) {
            const images = (node.missing_images || []).map((missing) => missing.image).filter(Boolean);
            this.showCommand(
              `Cannot start node ${splittedCommand[1]}: missing image(s) ${
                images.length ? images.join(', ') : 'unknown'
              } - a compatible image is required.`
            );
          } else {
            this.showCommand(`Starting node ${splittedCommand[1]}…`);
            this.nodeService.start(this.controller, node).subscribe({
              next: () => this.showCommand(`Node ${node.name} started.`),
              error: (err) => this.showCommandError(`Could not start node ${node.name}`, err),
            });
          }
        } else if (this.regexStop.test(this.command())) {
          this.showCommand(`Stopping node ${splittedCommand[1]}…`);
          this.nodeService.stop(this.controller, node).subscribe({
            next: () => this.showCommand(`Node ${node.name} stopped.`),
            error: (err) => this.showCommandError(`Could not stop node ${node.name}`, err),
          });
        } else if (this.regexSuspend.test(this.command())) {
          this.showCommand(`Suspending node ${splittedCommand[1]}…`);
          this.nodeService.suspend(this.controller, node).subscribe({
            next: () => this.showCommand(`Node ${node.name} suspended.`),
            error: (err) => this.showCommandError(`Could not suspend node ${node.name}`, err),
          });
        } else if (this.regexReload.test(this.command())) {
          this.showCommand(`Reloading node ${splittedCommand[1]}…`);
          this.nodeService.reload(this.controller, node).subscribe({
            next: () => this.showCommand(`Node ${node.name} reloaded.`),
            error: (err) => this.showCommandError(`Could not reload node ${node.name}`, err),
          });
        } else if (this.regexConsole.test(this.command())) {
          if (node.status === 'started') {
            this.showCommand(`Launching console for node ${splittedCommand[1]}…`);
            var host = node.console_host;
            if (host === '0.0.0.0' || host === '::' || host === '0:0:0:0:0:0:0:0') {
              host = this.controller.host;
            }
            if (ipaddr.IPv6.isValid(host)) {
              host = `[${host}]`;
            }
            if (
              node.console_type === 'telnet' ||
              node.console_type === 'ssh' ||
              node.console_type === 'docker_exec'
            ) {
              this.protocolHandlerService.open(
                `gns3+${node.console_type}://${host}:${node.console}?name=${encodeURIComponent(node.name)}&project_id=${node.project_id}&node_id=${node.node_id}`
              );
            } else if (node.console_type === 'vnc') {
              this.protocolHandlerService.open(
                `gns3+vnc://${host}:${node.console}?name=${encodeURIComponent(node.name)}&project_id=${node.project_id}&node_id=${node.node_id}`
              );
            } else if (node.console_type && node.console_type.startsWith('spice')) {
              this.protocolHandlerService.open(
                `gns3+spice://${host}:${node.console}?name=${encodeURIComponent(node.name)}&project_id=${node.project_id}&node_id=${node.node_id}`
              );
            } else if (node.console_type && node.console_type.startsWith('http')) {
              window.open(`${node.console_type}://${host}:${node.console}`);
            } else {
              this.showCommand('Supported console types are: telnet, ssh, vnc, spice and spice+agent');
            }
          } else {
            this.showCommand(`This node must be started before a console can be opened.`);
          }
        } else if (this.regexShow.test(this.command())) {
          this.showCommand(`Information about node ${node.name}:`);
          this.showCommand(this.printNode(node));
        }
      } else {
        this.showCommand(`Node with ${splittedCommand[1]} name was not found.`);
      }
    } else {
      this.showCommand(`Unknown syntax: ${this.command()}`);
    }
    this.command.set('');
    this.cd.detectChanges();
  }

  clearConsole() {
    this.filteredEvents = [];
    this.console().nativeElement.scrollTop = this.console().nativeElement.scrollHeight;
  }

  private showCommandError(message: string, err: any) {
    this.showCommand(`${message}: ${err?.error?.message || err?.message || 'unknown error'}`);
  }

  showCommand(message: string) {
    this.showMessage({
      type: 'command',
      message: message,
    });
  }

  showMessage(event: LogEvent) {
    this.logEventsDataSource.add(event);
    this.filteredEvents = this.getFilteredEvents();
    this.console().nativeElement.scrollTop = this.console().nativeElement.scrollHeight;

    setTimeout(() => {
      this.console().nativeElement.scrollTop = this.console().nativeElement.scrollHeight;
    }, 100);
    this.cd.detectChanges();
  }

  getFilteredEvents(): LogEvent[] {
    if (this.selectedFilter === 'controller requests') {
      return this.logEventsDataSource.getItems().filter((n) => n.type === 'controller request');
    } else if (this.selectedFilter === 'errors') {
      return this.logEventsDataSource.getItems().filter((n) => n.type === 'error');
    } else if (this.selectedFilter === 'warnings') {
      return this.logEventsDataSource.getItems().filter((n) => n.type === 'warning');
    } else if (this.selectedFilter === 'info') {
      return this.logEventsDataSource.getItems().filter((n) => n.type === 'info');
    } else if (this.selectedFilter === 'map updates') {
      return this.logEventsDataSource.getItems().filter((n) => n.type === 'map update' || n.type === 'command');
    } else {
      return this.logEventsDataSource.getItems();
    }
  }

  printNode(node: Node): string {
    return (
      `command_line: ${node.command_line},
            compute_id: ${node.compute_id},
            console: ${node.console},
            console_host: ${node.console_host},
            console_type: ${node.console_type},
            first_port_name: ${node.first_port_name},
            height: ${node.height},
            label: ${node.label.text},
            name: ${node.name},
            node_directory: ${node.node_directory},
            node_id: ${node.node_id},
            node_type: ${node.node_type},
            port_name_format: ${node.port_name_format},
            port_segment_size: ${node.port_segment_size}, ` +
      this.printPorts(node.ports) +
      `project_id: ${node.project_id},
            status: ${node.status},
            symbol: ${node.symbol},
            symbol_url: ${node.symbol_url},
            width: ${node.width},
            x: ${node.x},
            y: ${node.y},
            z: ${node.z}`
    );
  }

  printPorts(ports: Port[]): string {
    let response: string = `ports: `;
    ports.forEach((port) => {
      response =
        response +
        `adapter_number: ${port.adapter_number},
            link_type: ${port.link_type},
            name: ${port.name},
            port_number: ${port.port_number},
            short_name: ${port.short_name}, `;
    });
    return response;
  }

  printLink(link: Link): string {
    return `capture_file_name: ${link.capture_file_name},
            capture_file_path: ${link.capture_file_path},
            capturing: ${link.capturing},
            link_id: ${link.link_id},
            link_type: ${link.link_type},
            project_id: ${link.project_id},
            suspend: ${link.suspend}, `;
  }

  printDrawing(drawing: Drawing): string {
    return `drawing_id: ${drawing.drawing_id},
            project_id: ${drawing.project_id},
            rotation: ${drawing.rotation},
            x: ${drawing.x},
            y: ${drawing.y},
            z: ${drawing.z}`;
  }
}
