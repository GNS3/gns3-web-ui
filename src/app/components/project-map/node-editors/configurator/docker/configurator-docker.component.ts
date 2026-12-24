import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  computed,
  inject,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { ExtraConfig } from '@models/templates/extra-config';
import { DockerConfigurationService } from '@services/docker-configuration.service';
import { NodeService } from '@services/node.service';
import { TemplateService } from '@services/template.service';
import { ToasterService } from '@services/toaster.service';
import { DockerValidationService } from '@services/validation';
import { ConfigureCustomAdaptersDialogComponent } from './configure-custom-adapters/configure-custom-adapters.component';
import { EditNetworkConfigurationDialogComponent } from './edit-network-configuration/edit-network-configuration.component';
import { ConfigPlatformSelectComponent } from '@components/config-platform-select/config-platform-select.component';
import { NetmikoDeviceTypeSelectComponent } from '@components/netmiko-device-type-select/netmiko-device-type-select.component';
import { NodeConfigurationComponent } from '../../node-configuration/node-configuration.component';
import { configurationAllowsLeaving, saveConfigurationThenUpdate } from '../configurator-configuration-tab';

import { UsageMarkdownEditorComponent } from '@components/preferences/common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  selector: 'app-configurator-docker',
  templateUrl: './configurator-docker.component.html',
  // Styles centralized in src/styles/_dialogs.scss via panelClass: 'configurator-dialog-panel'
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    UsageMarkdownEditorComponent,
    NodeConfigurationComponent,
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
    MatCheckboxModule,
    MatProgressSpinnerModule,
    CdkTextareaAutosize,
    ConfigPlatformSelectComponent,
    NetmikoDeviceTypeSelectComponent,
    EditNetworkConfigurationDialogComponent,
  ],
})
export class ConfiguratorDialogDockerComponent implements OnInit {
  private dialogReference = inject(MatDialogRef<ConfiguratorDialogDockerComponent>);
  private nodeService = inject(NodeService);
  private templateService = inject(TemplateService);
  private toasterService = inject(ToasterService);
  private dockerConfigurationService = inject(DockerConfigurationService);
  private dialog = inject(MatDialog);
  private cd = inject(ChangeDetectorRef);
  private validationService = inject(DockerValidationService);

  readonly configurationEditor = viewChild(NodeConfigurationComponent);

  controller: Controller;
  node: Node;
  name: string;
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];
  consoleTypes: string[] = [];
  auxConsoleTypes: string[] = [];
  consoleResolutions: string[] = [
    '2560x1440',
    '1920x1080',
    '1680x1050',
    '1440x900',
    '1366x768',
    '1280x1024',
    '1280x800',
    '1024x768',
    '800x600',
    '640x480',
  ];
  private conf = {
    autoFocus: false,
    panelClass: ['base-dialog-panel', 'docker-configurator-dialog-panel', 'dialog-extra-large-panel'],
    disableClose: true,
  };
  dialogRef;

  readonly selectedTab = signal(0);
  readonly networkEditor = signal<EditNetworkConfigurationDialogComponent | undefined>(undefined);
  readonly isApplying = signal(false);
  readonly isLoading = signal(true);

  // Model signals
  readonly nodeName = model('');
  readonly dockerImage = model('');
  readonly startCommand = model('');
  readonly adapter = model('');
  readonly macAddress = model('');
  readonly memory = model('');
  readonly cpus = model('');
  readonly consoleType = model('');
  readonly auxType = model('');
  readonly consoleAutoStart = model(false);
  readonly consoleResolution = model('');
  readonly consoleHttpPort = model('');
  readonly consoleHttpPath = model('');
  readonly environment = model('');
  readonly extraHosts = model('');
  // tri-state: server field is Optional[bool]; unset = auto tier (NET_ADMIN + SYS_ADMIN, mount(2) seccomp-blocked);
  // privileged resolves solely from this field, images that skip GNS3 init.sh no longer escalate automatically
  readonly privilegedMode = model<'auto' | 'on' | 'off'>('auto');
  readonly extraVolumes = model('');
  readonly extraConfigs = signal<ExtraConfig[]>([]);
  readonly usage = model('');
  readonly netmikoDeviceType = model('');
  readonly configPlatform = model('');
  readonly defaultUsername = model('');
  readonly defaultPassword = model('');
  // inherited values shown as placeholders when the node fields are empty
  readonly defaultUsernamePlaceholder = signal('');
  readonly defaultPasswordPlaceholder = signal('');

  // console-type dependent fields: resolution is a VNC-only setting,
  // HTTP port/path are only used by the http/https console types (server contract)
  readonly isVncConsole = computed(() => this.consoleType() === 'vnc');
  readonly isHttpConsole = computed(() => this.consoleType() === 'http' || this.consoleType() === 'https');

  ngOnInit() {
    this.nodeService.getNode(this.controller, this.node).subscribe({
      next: (node: Node) => {
        this.node = node;
        this.name = node.name;

        // Update model signals with node data
        this.nodeName.set(node.name || '');
        this.dockerImage.set(node.properties.image || '');
        this.startCommand.set(node.properties.start_command || '');
        this.adapter.set(node.properties.adapters?.toString() || '');
        this.macAddress.set(node.properties.mac_address || '');
        this.memory.set(node.properties.memory?.toString() || '');
        this.cpus.set(node.properties.cpus?.toString() || '');
        this.consoleType.set(node.console_type || '');
        this.auxType.set(node.aux_type || '');
        this.consoleAutoStart.set(node.console_auto_start || false);
        this.consoleResolution.set(node.properties.console_resolution || '');
        this.consoleHttpPort.set(node.properties.console_http_port?.toString() || '');
        this.consoleHttpPath.set(node.properties.console_http_path || '');
        this.environment.set(node.properties.environment || '');
        this.extraHosts.set(node.properties.extra_hosts || '');
        this.privilegedMode.set(
          node.properties.privileged === true ? 'on' : node.properties.privileged === false ? 'off' : 'auto'
        );
        const volumes = node.properties.extra_volumes;
        this.extraVolumes.set(Array.isArray(volumes) ? volumes.join('\n') : volumes || '');
        this.extraConfigs.set(
          (node.properties.extra_configs || []).map((c) => ({ target: c.target || '', content: c.content ?? '' }))
        );
        this.usage.set(node.properties.usage || '');
        this.netmikoDeviceType.set(node.netmiko_device_type || '');
        this.configPlatform.set(node.config_platform || '');
        this.defaultUsername.set(node.default_username || '');
        this.defaultPassword.set(node.default_password || '');
        // empty node credentials: show the template appliance metadata as placeholder
        if ((!node.default_username || !node.default_password) && node.template_id) {
          this.templateService.list(this.controller).subscribe({
            next: (templates) => {
              const metadata = templates.find((tpl) => tpl.template_id === node.template_id)?.appliance_metadata;
              if (metadata) {
                this.defaultUsernamePlaceholder.set(
                  node.default_username ? '' : (metadata.default_username as string) || ''
                );
                this.defaultPasswordPlaceholder.set(
                  node.default_password ? '' : (metadata.default_password as string) || ''
                );
                this.cd.markForCheck();
              }
            },
            error: () => {
              // placeholder is informational only — ignore lookup failures
            },
          });
        }

        this.getConfiguration();
        if (!this.node.properties.cpus) this.node.properties.cpus = 0.0;
        if (!this.node.tags) {
          this.node.tags = [];
        }
        this.isLoading.set(false);
        this.dialogReference.disableClose = false;
        this.cd.markForCheck();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load node';
        this.toasterService.error(message);
        this.isLoading.set(false);
        this.dialogReference.disableClose = false;
        this.cd.markForCheck();
      },
    });
  }

  getConfiguration() {
    this.consoleTypes = this.dockerConfigurationService.getConsoleTypes();
    this.auxConsoleTypes = this.dockerConfigurationService.getAuxConsoleTypes();
  }

  configureCustomAdapters() {
    // Include default adapters as well as sparse custom overrides.
    const count = parseInt(this.adapter(), 10) || 0;
    const adapters = Array.from({ length: count }, (_, i) => ({
      adapter_number: i,
      port_name: this.node.ports?.find((port) => port.adapter_number === i)?.name || '',
      mac_address: '',
      ...this.node.custom_adapters?.find((adapter) => adapter.adapter_number === i),
    }));
    this.dialogRef = this.dialog.open(ConfigureCustomAdaptersDialogComponent, this.conf);
    let instance = this.dialogRef.componentInstance;
    instance.controller = this.controller;
    instance.adapters.set(adapters);
    instance.validateAdapterCount = (count: number) => this.nodeService.validateConnectedPorts(this.node, count);
    instance.saveHandler = (updatedAdapters: any[]) => {
      this.node.custom_adapters = updatedAdapters.map((a: any) => ({
        ...a,
        port_name: a.port_name || undefined,
        mac_address: a.mac_address || null,
      }));
      this.adapter.set(updatedAdapters.length.toString());
    };
  }

  addExtraConfig() {
    this.extraConfigs.update((configs) => [...configs, { target: '', content: '' }]);
  }

  removeExtraConfig(index: number) {
    this.extraConfigs.update((configs) => configs.filter((_, i) => i !== index));
  }

  updateExtraConfigTarget(index: number, value: string) {
    this.extraConfigs.update((configs) => configs.map((c, i) => (i === index ? { ...c, target: value } : c)));
  }

  updateExtraConfigContent(index: number, value: string) {
    this.extraConfigs.update((configs) => configs.map((c, i) => (i === index ? { ...c, content: value } : c)));
  }

  onSaveClick() {
    if (this.isApplying() || this.networkEditor()?.saving()) return;

    // Validate name (required)
    const nameValidation = this.validationService.validateName(this.nodeName());
    if (!nameValidation.isValid) {
      this.toasterService.error(nameValidation.errorMessage || 'Name is required');
      return;
    }

    // Validate adapters (0-99)
    const adapterValidation = this.validationService.validateAdapters(this.adapter(), 99);
    if (!adapterValidation.isValid) {
      this.toasterService.error(adapterValidation.errorMessage);
      return;
    }

    // Validate MAC address format if provided
    const macValidation = this.validationService.validateMacAddress(this.macAddress());
    if (!macValidation.isValid) {
      this.toasterService.error(macValidation.errorMessage);
      return;
    }

    // Validate memory (non-negative integer)
    const memoryValidation = this.validationService.validateMemory(this.memory());
    if (!memoryValidation.isValid) {
      this.toasterService.error(memoryValidation.errorMessage);
      return;
    }

    // Validate CPUs (non-negative number)
    const cpusValidation = this.validationService.validateCpus(this.cpus());
    if (!cpusValidation.isValid) {
      this.toasterService.error(cpusValidation.errorMessage);
      return;
    }

    // Validate console HTTP port and path (only used by the http/https console types)
    if (this.isHttpConsole()) {
      if (!this.consoleHttpPort() || this.consoleHttpPort().trim() === '') {
        this.toasterService.error('Console HTTP port is required');
        return;
      }

      const httpPathValidation = this.validationService.validateConsoleHttpPath(this.consoleHttpPath());
      if (!httpPathValidation.isValid) {
        this.toasterService.error(httpPathValidation.errorMessage);
        return;
      }
    }

    // Validate environment variables format if provided
    const envValidation = this.validationService.validateEnvironment(this.environment(), 'Advanced > Environment');
    if (!envValidation.isValid) {
      this.toasterService.error(envValidation.errorMessage);
      return;
    }

    // Validate extra config files (target required with content, absolute path, no '..', unique)
    const extraConfigsValidation = this.validationService.validateExtraConfigs(this.extraConfigs());
    if (!extraConfigsValidation.isValid) {
      this.toasterService.error(extraConfigsValidation.errorMessage);
      return;
    }

    // Validate extra volumes (persistent container paths or host binds with an explicit mode)
    const extraVolumesValidation = this.validationService.validateExtraVolumes(this.extraVolumes(), 'Advanced > Extra volumes');
    if (!extraVolumesValidation.isValid) {
      this.toasterService.error(extraVolumesValidation.errorMessage);
      return;
    }

    // Validate netmiko device type format if provided
    const netmikoValidation = this.validationService.validateNetmikoDeviceType(this.netmikoDeviceType());
    if (!netmikoValidation.isValid) {
      this.toasterService.error(netmikoValidation.errorMessage);
      return;
    }

    // Merge signal values back into node
    this.node.name = this.nodeName();
    this.node.properties.image = this.dockerImage();
    this.node.properties.start_command = this.startCommand();
    this.node.properties.adapters = parseInt(this.adapter(), 10) || 0;
    this.node.properties.mac_address = this.macAddress();
    this.node.properties.memory = parseInt(this.memory(), 10) || 0;
    this.node.properties.cpus = parseFloat(this.cpus()) || 0;
    this.node.console_type = this.consoleType();
    this.node.aux_type = this.auxType();
    this.node.console_auto_start = this.consoleAutoStart();
    this.node.properties.console_resolution = this.consoleResolution();
    this.node.properties.console_http_port = parseInt(this.consoleHttpPort(), 10) || undefined;
    this.node.properties.console_http_path = this.consoleHttpPath();
    this.node.properties.environment = this.environment();
    this.node.properties.extra_hosts = this.extraHosts();
    this.node.properties.privileged = this.privilegedMode() === 'auto' ? null : this.privilegedMode() === 'on';
    this.node.properties.extra_volumes = this.extraVolumes()
      ? this.extraVolumes()
          .split('\n')
          .filter((v) => v.trim())
      : ([] as any);
    const extraConfigs = this.extraConfigs()
      .filter((c) => (c.target || '').trim())
      .map((c) => ({ target: c.target.trim(), content: c.content ?? '' }));
    this.node.properties.extra_configs = extraConfigs;
    this.extraConfigs.set(extraConfigs); // drop blank rows so the editor matches what was saved
    this.node.properties.usage = this.usage();
    this.node.netmiko_device_type = this.netmikoDeviceType().trim() || null;
    this.node.config_platform = this.configPlatform() || null;
    this.node.default_username = this.defaultUsername().trim() || null;
    this.node.default_password = this.defaultPassword().trim() || null;

    const host = {
      editor: this.configurationEditor(),
      isApplying: this.isApplying,
      dialogRef: this.dialogReference,
      toaster: this.toasterService,
    };
    saveConfigurationThenUpdate(host, () =>
      this.node.custom_adapters
        ? this.nodeService.updateNodeWithCustomAdapters(this.controller, this.node)
        : this.nodeService.updateNode(this.controller, this.node),
    ).subscribe({
      next: () => {
        this.toasterService.success(`Node ${this.node.name} updated.`);
        this.dialogReference.close();
      },
      error: (error: unknown) => {
        const errorMessage = (error as any)?.error?.message || (error as any)?.message || 'Failed to update node';
        this.toasterService.error(errorMessage);
        this.cd.markForCheck();
      },
    });
  }

  onCancelClick() {
    if (!configurationAllowsLeaving(this.configurationEditor())) return;
    if (this.isApplying() || this.networkEditor()?.saving()) return;
    this.dialogReference.close();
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
