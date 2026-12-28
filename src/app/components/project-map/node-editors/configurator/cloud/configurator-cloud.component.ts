import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject, model, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Node } from '../../../../../cartography/models/node';
import type { HostInterfaceIPAddress, NetworkInterface } from '../../../../../cartography/models/node';
import { UdpTunnelsComponent } from '@components/preferences/common/udp-tunnels/udp-tunnels.component';
import { formatFlags, formatIpAddress, formatIpAddresses, formatInterfaceMeta } from './ip-address.util';
import { PortsMappingEntity } from '@models/ethernetHub/ports-mapping-enity';
import { Controller } from '@models/controller';
import { BuiltInTemplatesConfigurationService } from '@services/built-in-templates-configuration.service';
import { NodeService } from '@services/node.service';
import { ToasterService } from '@services/toaster.service';
import { CloudValidationService } from '@services/validation';

import { UsageMarkdownEditorComponent } from '@components/preferences/common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  selector: 'app-configurator-cloud',
  templateUrl: './configurator-cloud.component.html',
  // Styles centralized in src/styles/_dialogs.scss via panelClass: 'configurator-dialog-panel'
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    UsageMarkdownEditorComponent,
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    UdpTunnelsComponent,
  ],
})
export class ConfiguratorDialogCloudComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<ConfiguratorDialogCloudComponent>);
  private nodeService = inject(NodeService);
  private toasterService = inject(ToasterService);
  private builtInTemplatesConfigurationService = inject(BuiltInTemplatesConfigurationService);
  private cd = inject(ChangeDetectorRef);
  private validationService = inject(CloudValidationService);

  controller: Controller;
  node: Node;
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];
  consoleTypes: string[] = [];
  unsupportedConsoleTypes: string[] = [];

  portsMappingEthernet = signal<PortsMappingEntity[]>([]);
  portsMappingTap = signal<PortsMappingEntity[]>([]);
  portsMappingUdp = signal<PortsMappingEntity[]>([]);

  ethernetDisplayColumns: string[] = ['name', 'ipAddresses', 'actions'];
  tapDisplayColumns: string[] = ['name', 'bridge', 'actions'];
  readonly tapInterface = model('');
  readonly tapBridge = model('');
  availableBridges = signal<NetworkInterface[]>([]);
  readonly ethernetInterface = model('');
  availableEthernetInterfaces = signal<NetworkInterface[]>([]);

  // Model signals for form fields
  readonly nodeName = model('');
  readonly consoleType = model('none');
  readonly remoteConsoleHost = model('');
  readonly remoteConsolePort = model('');
  readonly remoteConsoleHttpPath = model('');
  readonly usage = model('');

  readonly udpTunnels = viewChild<UdpTunnelsComponent>('udpTunnels');

  readonly isApplying = signal(false);
  readonly isLoading = signal(true);

  ngOnInit() {
    this.nodeService.getNode(this.controller, this.node).subscribe({
      next: (node: Node) => {
        this.node = node;

        // Update model signals with node data
        this.nodeName.set(node.name || '');
        // Cloud nodes keep their console settings in the remote_console_* properties;
        // the generic console_type field is never populated for them
        this.consoleType.set(node.properties.remote_console_type || 'none');
        this.remoteConsoleHost.set(node.properties.remote_console_host || '');
        this.remoteConsolePort.set(node.properties.remote_console_port?.toString() || '');
        this.remoteConsoleHttpPath.set(node.properties.remote_console_http_path || '');
        this.usage.set(node.properties.usage || '');

        this.getConfiguration();

        if (!this.node.tags) {
          this.node.tags = [];
        }

        // Populate available ethernet interfaces from gns3server
        if (this.node.properties.interfaces) {
          this.availableEthernetInterfaces.set(
            this.node.properties.interfaces.filter((iface) => iface.type === 'ethernet')
          );
        }

        this.availableBridges.set((node.properties.interfaces ?? []).filter((iface) => iface.is_bridge));

        this.portsMappingEthernet.set(
          this.node.properties.ports_mapping.filter((elem) => elem.type === 'ethernet')
        );

        this.portsMappingTap.set(
          this.node.properties.ports_mapping.filter((elem) => elem.type === 'tap')
        );

        this.portsMappingUdp.set(
          this.node.properties.ports_mapping.filter((elem) => elem.type === 'udp')
        );

        this.isLoading.set(false);
        this.dialogRef.disableClose = false;
        this.cd.markForCheck();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load node';
        this.toasterService.error(message);
        this.isLoading.set(false);
        this.dialogRef.disableClose = false;
        this.cd.markForCheck();
      },
    });
  }

  getConfiguration() {
    this.consoleTypes = this.builtInTemplatesConfigurationService.getConsoleTypesForCloudNodes();
    this.unsupportedConsoleTypes = this.builtInTemplatesConfigurationService.getUnsupportedConsoleTypesForCloudNodes();
  }

  /** Expose the interface formatters to the template. */
  formatIpAddresses = formatIpAddresses;
  formatIpAddress = formatIpAddress;
  formatInterfaceMeta = formatInterfaceMeta;
  formatFlags = formatFlags;

  /** Look up the full host interface bridged by a configured ethernet port. */
  getHostInterface(hostInterfaceName: string): NetworkInterface | undefined {
    return this.node?.properties?.interfaces?.find((iface) => iface.name === hostInterfaceName);
  }

  /** Look up the host interface IP addresses bridged by a configured ethernet port. */
  getHostInterfaceIps(hostInterfaceName: string): HostInterfaceIPAddress[] {
    return this.getHostInterface(hostInterfaceName)?.ip_addresses ?? [];
  }

  onAddEthernetInterface() {
    if (this.ethernetInterface()) {
      // Validate interface name
      const nameValidation = this.validationService.validateInterfaceName(this.ethernetInterface());
      if (!nameValidation.isValid) {
        this.toasterService.error(nameValidation.errorMessage || 'Invalid interface name');
        return;
      }

      // Check if interface already exists
      const existingNames = this.portsMappingEthernet().map((port) => port.name);
      const uniqueValidation = this.validationService.validateUniqueInterface(this.ethernetInterface(), existingNames);
      if (!uniqueValidation.isValid) {
        this.toasterService.error(uniqueValidation.errorMessage || `Interface ${this.ethernetInterface()} already configured.`);
        return;
      }

      this.portsMappingEthernet.update((arr) => [
        ...arr,
        {
          interface: this.ethernetInterface(),
          name: this.ethernetInterface(),
          port_number: 0,
          type: 'ethernet',
        },
      ]);
      this.ethernetInterface.set('');
    }
  }

  onDeleteEthernetInterface(port: PortsMappingEntity) {
    this.portsMappingEthernet.update((arr) => arr.filter((p) => p !== port));
  }

  onAddTapInterface() {
    if (this.tapInterface()) {
      // Validate interface name
      const nameValidation = this.validationService.validateInterfaceName(this.tapInterface(), !!this.tapBridge());
      if (!nameValidation.isValid) {
        this.toasterService.error(nameValidation.errorMessage || 'Invalid interface name');
        return;
      }

      // Check if interface already exists
      const existingNames = this.portsMappingTap().map((port) => port.name);
      const uniqueValidation = this.validationService.validateUniqueInterface(this.tapInterface(), existingNames);
      if (!uniqueValidation.isValid) {
        this.toasterService.error(uniqueValidation.errorMessage || `Interface ${this.tapInterface()} already configured.`);
        return;
      }

      this.portsMappingTap.update((arr) => [
        ...arr,
        {
          interface: this.tapInterface(),
          name: this.tapInterface(),
          port_number: 0,
          type: 'tap',
          ...(this.tapBridge() ? { bridge: this.tapBridge() } : {}),
        },
      ]);
      this.tapInterface.set('');
      this.tapBridge.set('');
    }
  }

  onDeleteTapInterface(port: PortsMappingEntity) {
    this.portsMappingTap.update((arr) => arr.filter((p) => p !== port));
  }

  onSaveClick() {
    if (this.isApplying()) return;

    // Validate required fields
    const nameValidation = this.validationService.validateName(this.nodeName());
    if (!nameValidation.isValid) {
      this.toasterService.error(nameValidation.errorMessage || 'Name is required');
      return;
    }

    // Validate remote console port if provided
    if (this.remoteConsolePort()) {
      const portValidation = this.validationService.validateRemoteConsolePort(this.remoteConsolePort());
      if (!portValidation.isValid) {
        this.toasterService.error(portValidation.errorMessage || 'Remote console port must be between 1 and 65535');
        return;
      }
    }

    // Validate console type
    const consoleTypeValidation = this.validationService.validateConsoleType(
      this.consoleType(),
      this.consoleTypes
    );
    if (!consoleTypeValidation.isValid) {
      this.toasterService.error(consoleTypeValidation.errorMessage || 'Invalid console type');
      return;
    }

    // A remote console host is required unless no console is configured;
    // the 2.x desktop GUI enforced the same rule on save
    if (this.consoleType() !== 'none') {
      const hostRequiredValidation = this.validationService.validateRequiredRemoteConsoleHost(this.remoteConsoleHost());
      if (!hostRequiredValidation.isValid) {
        this.toasterService.error(hostRequiredValidation.errorMessage || 'Console host cannot be blank');
        return;
      }
    }

    // Validate remote console host if provided
    if (this.remoteConsoleHost()) {
      const hostValidation = this.validationService.validateRemoteConsoleHost(this.remoteConsoleHost());
      if (!hostValidation.isValid) {
        this.toasterService.error(hostValidation.errorMessage || 'Invalid remote console host');
        return;
      }
    }

    // Validate HTTP path if provided
    if (this.remoteConsoleHttpPath()) {
      const pathValidation = this.validationService.validateRemoteConsoleHttpPath(this.remoteConsoleHttpPath());
      if (!pathValidation.isValid) {
        this.toasterService.error(pathValidation.errorMessage || 'Invalid HTTP path');
        return;
      }
    }

    // Merge model signal values back into node. The console type goes into the
    // remote_console_* properties: the controller drops the generic console_type
    // field for cloud nodes, so writing it there would never persist.
    this.node.name = this.nodeName();
    this.node.properties.remote_console_type = this.consoleType();
    this.node.properties.remote_console_host = this.remoteConsoleHost();
    this.node.properties.remote_console_port = this.remoteConsolePort() ? parseInt(this.remoteConsolePort(), 10) : undefined;
    this.node.properties.remote_console_http_path = this.remoteConsoleHttpPath();
    this.node.properties.usage = this.usage();

    this.portsMappingUdp.set(this.udpTunnels().dataSourceUdp);

    this.node.properties.ports_mapping = this.portsMappingUdp()
      .concat(this.portsMappingEthernet())
      .concat(this.portsMappingTap());

    this.isApplying.set(true);
    this.dialogRef.disableClose = true;
    this.nodeService.updateNode(this.controller, this.node).subscribe({
      next: () => {
        this.toasterService.success(`Node ${this.node.name} updated.`);
        this.onCancelClick();
      },
      error: (error: unknown) => {
        const errorMessage = (error as any)?.error?.message || (error as any)?.message || 'Failed to update node';
        this.toasterService.error(errorMessage);
        this.isApplying.set(false);
        this.dialogRef.disableClose = false;
        this.cd.markForCheck();
      },
    });
  }

  onCancelClick() {
    this.dialogRef.close();
  }

  addTag(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();

    if (value && this.node) {
      if (!this.node.tags) {
        this.node.tags = [];
      }
      this.node.tags.push(value);
    }

    // Clear the input value
    if (event.chipInput) {
      event.chipInput.clear();
    }
  }

  removeTag(tag: string): void {
    if (!this.node.tags) {
      return;
    }
    const index = this.node.tags.indexOf(tag);

    if (index >= 0) {
      this.node.tags.splice(index, 1);
    }
  }
}
