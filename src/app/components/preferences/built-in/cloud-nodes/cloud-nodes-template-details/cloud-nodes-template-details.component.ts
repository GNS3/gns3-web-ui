import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, model, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { goBackOrNavigate } from '@utils/back-navigation.util';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { PortsMappingEntity } from '@models/ethernetHub/ports-mapping-enity';
import { Controller } from '@models/controller';
import { CloudTemplate } from '@models/templates/cloud-template';
import { BuiltInTemplatesConfigurationService } from '@services/built-in-templates-configuration.service';
import { BuiltInTemplatesService } from '@services/built-in-templates.service';
import { ControllerService } from '@services/controller.service';
import { ComputeService } from '@services/compute.service';
import { ToasterService } from '@services/toaster.service';
import { CloudValidationService } from '@services/validation';
import { TemplateSymbolDialogComponent } from '@components/project-map/template-symbol-dialog/template-symbol-dialog.component';
import { DialogConfigService } from '@services/dialog-config.service';
import type { NetworkInterface } from '../../../../../cartography/models/node';

import { UsageMarkdownEditorComponent } from '../../../common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-cloud-nodes-template-details',
  templateUrl: './cloud-nodes-template-details.component.html',
  styleUrls: [
    './cloud-nodes-template-details.component.scss',
    '../../../preferences.component.scss',
    '../../../common/template-edit-page.scss',
  ],
  imports: [
    UsageMarkdownEditorComponent,
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatTableModule,
    MatTooltipModule,
  ],
})
export class CloudNodesTemplateDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private controllerService = inject(ControllerService);
  private computeService = inject(ComputeService);
  private builtInTemplatesService = inject(BuiltInTemplatesService);
  private toasterService = inject(ToasterService);
  private builtInTemplatesConfigurationService = inject(BuiltInTemplatesConfigurationService);
  private validationService = inject(CloudValidationService);
  private router = inject(Router);
  private location = inject(Location);
  private cd = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  private dialogConfig = inject(DialogConfigService);

  controller: Controller;
  cloudNodeTemplate: CloudTemplate;

  readonly separatorKeysCodes: number[] = [ENTER, COMMA];

  categories: any[] = [];
  consoleTypes: string[] = [];
  unsupportedConsoleTypes: string[] = [];
  ethernetDisplayColumns: string[] = ['name', 'actions'];
  tapDisplayColumns: string[] = ['name', 'actions'];
  displayColumnsUdp: string[] = ['name', 'lport', 'rhost', 'rport', 'action'];

  // Section expansion state
  generalExpanded = false;
  ethernetExpanded = false;
  tapExpanded = false;
  udpExpanded = false;
  usageExpanded = false;
  activeSection = 'general';

  // Model signals for form fields
  name = model('');
  defaultNameFormat = model('');
  symbol = model('');
  category = model('');
  consoleType = model('');
  consoleHost = model('');
  consolePort = model<number>(0);
  consoleHttpPath = model('');
  usage = model('');
  tags = model<string[]>([]);

  // Interface models
  ethernetInterface = model('');
  tapInterface = model('');
  availableEthernetInterfaces = signal<NetworkInterface[]>([]);
  availableTapInterfaces = signal<NetworkInterface[]>([]);
  networkInterfacesLoading = signal(false);

  // Port mappings
  portsMappingEthernet: PortsMappingEntity[] = [];
  portsMappingTap: PortsMappingEntity[] = [];
  portsMappingUdp: PortsMappingEntity[] = [];
  dataSourceUdp: PortsMappingEntity[] = [];

  // New UDP port
  newPortName = model('');
  newPortLport = model(0);
  newPortRhost = model('');
  newPortRport = model(0);

  ngOnInit() {
    const controller_id = this.route.snapshot.paramMap.get('controller_id');
    const template_id = this.route.snapshot.paramMap.get('template_id');
    this.controllerService.get(parseInt(controller_id, 10)).then(
      (controller: Controller) => {
        this.controller = controller;
        this.cd.markForCheck();

        this.getConfiguration();
        this.builtInTemplatesService.getTemplate(this.controller, template_id).subscribe({
          next: (cloudNodeTemplate: CloudTemplate) => {
            this.cloudNodeTemplate = cloudNodeTemplate;

            if (!this.cloudNodeTemplate.tags) {
              this.cloudNodeTemplate.tags = [];
            }

            // Initialize model signals
            this.name.set(cloudNodeTemplate.name || '');
            this.defaultNameFormat.set(cloudNodeTemplate.default_name_format || '');
            this.symbol.set(cloudNodeTemplate.symbol || '');
            this.category.set(cloudNodeTemplate.category || '');
            this.consoleType.set(cloudNodeTemplate.remote_console_type || '');
            this.consoleHost.set(cloudNodeTemplate.remote_console_host || '');
            this.consolePort.set(cloudNodeTemplate.remote_console_port || 0);
            this.consoleHttpPath.set(cloudNodeTemplate.remote_console_http_path || '');
            this.usage.set(cloudNodeTemplate.usage || '');
            this.tags.set(cloudNodeTemplate.tags || []);

            const portsMapping = this.cloudNodeTemplate.ports_mapping ?? [];
            this.portsMappingEthernet = portsMapping.filter((elem) => elem.type === 'ethernet');
            this.portsMappingTap = portsMapping.filter((elem) => elem.type === 'tap');
            this.portsMappingUdp = portsMapping.filter((elem) => elem.type === 'udp');
            this.dataSourceUdp = [...this.portsMappingUdp];
            this.loadNetworkInterfaces(cloudNodeTemplate.compute_id || 'local');

            this.cd.markForCheck();
          },
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to load template';
            this.toasterService.error(message);
            this.cd.markForCheck();
          },
        });
      },
      (err) => {
        const message = err.error?.message || err.message || 'Failed to load controller';
        this.toasterService.error(message);
        this.cd.markForCheck();
      }
    );
  }

  goBack() {
    goBackOrNavigate(this.location, this.router, ['/controller', this.controller.id, 'preferences']);
  }

  toggleSection(section: string) {
    switch (section) {
      case 'general':
        this.generalExpanded = !this.generalExpanded;
        break;
      case 'ethernet':
        this.ethernetExpanded = !this.ethernetExpanded;
        break;
      case 'tap':
        this.tapExpanded = !this.tapExpanded;
        break;
      case 'udp':
        this.udpExpanded = !this.udpExpanded;
        break;
      case 'usage':
        this.usageExpanded = !this.usageExpanded;
        break;
    }
  }

  selectSection(section: string): void {
    this.activeSection = section;
  }

  getConfiguration() {
    this.categories = this.builtInTemplatesConfigurationService.getCategoriesForCloudNodes();
    this.consoleTypes = this.builtInTemplatesConfigurationService.getConsoleTypesForCloudNodes();
    this.unsupportedConsoleTypes = this.builtInTemplatesConfigurationService.getUnsupportedConsoleTypesForCloudNodes();
  }

  private loadNetworkInterfaces(computeId: string): void {
    this.networkInterfacesLoading.set(true);
    this.computeService.getNetworkInterfaces(this.controller, computeId).subscribe({
      next: (interfaces) => {
        const availableInterfaces = interfaces ?? [];
        this.availableEthernetInterfaces.set(
          availableInterfaces.filter((networkInterface) => networkInterface.type === 'ethernet')
        );
        this.availableTapInterfaces.set(
          availableInterfaces.filter((networkInterface) => networkInterface.type === 'tap')
        );
        this.networkInterfacesLoading.set(false);
        this.cd.markForCheck();
      },
      error: (err) => {
        this.availableEthernetInterfaces.set([]);
        this.availableTapInterfaces.set([]);
        this.networkInterfacesLoading.set(false);
        const message = err.error?.message || err.message || 'Failed to load network interfaces';
        this.toasterService.warning(message);
        this.cd.markForCheck();
      },
    });
  }

  onAddEthernetInterface() {
    const ethInterface = this.ethernetInterface();
    if (ethInterface) {
      // Validate interface name
      const nameValidation = this.validationService.validateInterfaceName(ethInterface);
      if (!nameValidation.isValid) {
        this.toasterService.error(nameValidation.errorMessage || 'Invalid interface name');
        return;
      }

      // Check for duplicate
      const existingNames = this.portsMappingEthernet.map((port) => port.name);
      const uniqueValidation = this.validationService.validateUniqueInterface(ethInterface, existingNames);
      if (!uniqueValidation.isValid) {
        this.toasterService.error(uniqueValidation.errorMessage || `Interface ${ethInterface} already configured.`);
        return;
      }

      this.portsMappingEthernet = [
        ...this.portsMappingEthernet,
        {
          interface: ethInterface,
          name: ethInterface,
          port_number: 0,
          type: 'ethernet',
        },
      ];
      this.ethernetInterface.set('');
      this.cd.markForCheck();
    }
  }

  onDeleteEthernetInterface(port: PortsMappingEntity) {
    this.portsMappingEthernet = this.portsMappingEthernet.filter((p) => p !== port);
    this.cd.markForCheck();
  }

  onAddTapInterface() {
    const tap = this.tapInterface();
    if (tap) {
      // Validate interface name
      const nameValidation = this.validationService.validateInterfaceName(tap);
      if (!nameValidation.isValid) {
        this.toasterService.error(nameValidation.errorMessage || 'Invalid interface name');
        return;
      }

      // Check for duplicate
      const existingNames = this.portsMappingTap.map((port) => port.name);
      const uniqueValidation = this.validationService.validateUniqueInterface(tap, existingNames);
      if (!uniqueValidation.isValid) {
        this.toasterService.error(uniqueValidation.errorMessage || `Interface ${tap} already configured.`);
        return;
      }

      this.portsMappingTap = [
        ...this.portsMappingTap,
        {
          interface: tap,
          name: tap,
          port_number: 0,
          type: 'tap',
        },
      ];
      this.tapInterface.set('');
      this.cd.markForCheck();
    }
  }

  onDeleteTapInterface(port: PortsMappingEntity) {
    this.portsMappingTap = this.portsMappingTap.filter((p) => p !== port);
    this.cd.markForCheck();
  }

  onAddUdpInterface() {
    // Validate remote host (required)
    if (!this.newPortRhost() || this.newPortRhost().trim() === '') {
      this.toasterService.error('Remote host is required');
      return;
    }

    // Validate local port (1-65535, not 0)
    if (this.newPortLport() < 1 || this.newPortLport() > 65535) {
      this.toasterService.error('Local port must be between 1 and 65535');
      return;
    }

    // Validate remote port (1-65535, not 0)
    if (this.newPortRport() < 1 || this.newPortRport() > 65535) {
      this.toasterService.error('Remote port must be between 1 and 65535');
      return;
    }

    const newPort: PortsMappingEntity = {
      name: this.newPortName(),
      lport: this.newPortLport(),
      rhost: this.newPortRhost(),
      rport: this.newPortRport(),
      port_number: 0,
      type: 'udp',
    };
    this.portsMappingUdp.push(newPort);
    this.dataSourceUdp = [...this.portsMappingUdp];

    this.newPortName.set('');
    this.newPortLport.set(0);
    this.newPortRhost.set('');
    this.newPortRport.set(0);
    this.cd.markForCheck();
  }

  deleteUdpInterface(port: PortsMappingEntity) {
    this.portsMappingUdp = this.portsMappingUdp.filter((p) => p !== port);
    this.dataSourceUdp = [...this.portsMappingUdp];
    this.cd.markForCheck();
  }

  onSave() {
    // Validate required fields
    const nameValidation = this.validationService.validateName(this.name());
    if (!nameValidation.isValid) {
      this.toasterService.error(nameValidation.errorMessage || 'Name is required');
      return;
    }

    // Validate remote console port if provided
    if (this.consolePort()) {
      const portValidation = this.validationService.validateRemoteConsolePort(this.consolePort().toString());
      if (!portValidation.isValid) {
        this.toasterService.error(portValidation.errorMessage || 'Remote console port must be between 1 and 65535');
        return;
      }
    }

    // Validate console type
    const consoleTypeValidation = this.validationService.validateConsoleType(this.consoleType(), this.consoleTypes);
    if (!consoleTypeValidation.isValid) {
      this.toasterService.error(consoleTypeValidation.errorMessage || 'Invalid console type');
      return;
    }

    // Validate remote console host if provided
    if (this.consoleHost()) {
      const hostValidation = this.validationService.validateRemoteConsoleHost(this.consoleHost());
      if (!hostValidation.isValid) {
        this.toasterService.error(hostValidation.errorMessage || 'Invalid remote console host');
        return;
      }
    }

    // Validate HTTP path if provided
    if (this.consoleHttpPath()) {
      const pathValidation = this.validationService.validateRemoteConsoleHttpPath(this.consoleHttpPath());
      if (!pathValidation.isValid) {
        this.toasterService.error(pathValidation.errorMessage || 'Invalid HTTP path');
        return;
      }
    }

    // Update cloudNodeTemplate from model signals
    this.cloudNodeTemplate.name = this.name();
    this.cloudNodeTemplate.default_name_format = this.defaultNameFormat();
    this.cloudNodeTemplate.symbol = this.symbol();
    this.cloudNodeTemplate.category = this.category();
    this.cloudNodeTemplate.remote_console_type = this.consoleType();
    this.cloudNodeTemplate.remote_console_host = this.consoleHost();
    this.cloudNodeTemplate.remote_console_port = this.consolePort();
    this.cloudNodeTemplate.remote_console_http_path = this.consoleHttpPath();
    this.cloudNodeTemplate.usage = this.usage();
    this.cloudNodeTemplate.tags = this.tags();

    this.cloudNodeTemplate.ports_mapping = [
      ...this.portsMappingEthernet,
      ...this.portsMappingTap,
      ...this.portsMappingUdp,
    ];

    this.builtInTemplatesService.saveTemplate(this.controller, this.cloudNodeTemplate).subscribe({
      next: () => {
        this.toasterService.success('Changes saved');
        this.goBack();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to save template';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }

  chooseSymbol() {
    const dialogConfig = this.dialogConfig.openConfig('templateSymbol', {
      autoFocus: false,
      disableClose: false,
      data: {
        controller: this.controller,
        symbol: this.symbol(),
      },
    });
    const dialogRef = this.dialog.open(TemplateSymbolDialogComponent, dialogConfig);
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.symbol.set(result);
      }
    });
  }

  addTag(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();
    const currentTags = this.tags();

    if (value) {
      this.tags.set([...currentTags, value]);
    }

    if (event.chipInput) {
      event.chipInput.clear();
    }
  }

  removeTag(tag: string): void {
    const currentTags = this.tags();
    const index = currentTags.indexOf(tag);

    if (index >= 0) {
      const newTags = [...currentTags];
      newTags.splice(index, 1);
      this.tags.set(newTags);
    }
  }
}
