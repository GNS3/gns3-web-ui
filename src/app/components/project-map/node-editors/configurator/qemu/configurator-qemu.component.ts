import { QemuCdromInterface } from '@models/qemu/qemu-cdrom';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  inject,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { filter, finalize, map, of, switchMap, tap } from 'rxjs';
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
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Node } from '../../../../../cartography/models/node';
import { CustomAdapter } from '@models/qemu/qemu-custom-adapter';
import { QemuImage, qemuImagePath, isAvailableIsoImage } from '@models/qemu/qemu-image';
import { Controller } from '@models/controller';
import { NodeService } from '@services/node.service';
import { TemplateService } from '@services/template.service';
import { QemuConfigurationService } from '@services/qemu-configuration.service';
import { QemuService } from '@services/qemu.service';
import { ToasterService } from '@services/toaster.service';
import { ValidationService } from '@services/validation';
import { ImageManagerService } from '@services/image-manager.service';
import {
  CustomAdaptersComponent,
  CustomAdaptersDialogData,
  CustomAdaptersDialogResult,
} from '@components/preferences/common/custom-adapters/custom-adapters.component';
import { computeDefaultPortName } from '@components/preferences/common/custom-adapters/port-name-format';
import { QemuImageCreatorComponent } from './qemu-image-creator/qemu-image-creator.component';
import { startupMediaProfileToSave } from '@models/startup-media-profile';
import { ConfigPlatformSelectComponent } from '@components/config-platform-select/config-platform-select.component';
import { NetmikoDeviceTypeSelectComponent } from '@components/netmiko-device-type-select/netmiko-device-type-select.component';
import { NodeConfigurationComponent } from '../../node-configuration/node-configuration.component';
import { configurationAllowsLeaving } from '../configurator-configuration-tab';

import { UsageMarkdownEditorComponent } from '@components/preferences/common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  selector: 'app-configurator-qemu',
  templateUrl: './configurator-qemu.component.html',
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
    MatAutocompleteModule,
    MatProgressSpinnerModule,
    ConfigPlatformSelectComponent,
    NetmikoDeviceTypeSelectComponent,
  ],
})
export class ConfiguratorDialogQemuComponent implements OnInit {
  private dialog = inject(MatDialog);
  private dialogRef = inject(MatDialogRef<ConfiguratorDialogQemuComponent>);
  private nodeService = inject(NodeService);
  private templateService = inject(TemplateService);
  private toasterService = inject(ToasterService);
  private qemuService = inject(QemuService);
  private qemuConfigurationService = inject(QemuConfigurationService);
  private cd = inject(ChangeDetectorRef);
  private imageManagerService = inject(ImageManagerService);
  private validationService = inject(ValidationService);

  readonly configurationEditor = viewChild(NodeConfigurationComponent);

  controller: Controller;
  node: Node;
  name: string;
  consoleTypes: string[] = [];
  auxConsoleTypes: string[] = [];
  onCloseOptions = [];
  bootPriorities = [];
  priorities: string[] = [];
  diskInterfaces: string[] = [];

  displayedColumns: string[] = ['adapter_number', 'port_name', 'adapter_type', 'actions'];
  networkTypes = [];
  qemuImages: QemuImage[] = [];
  filteredImages: QemuImage[] = [];
  readonly qemuImagePath = qemuImagePath;
  projectDiskFiles: string[] = [];
  projectIsoFiles: string[] = [];
  globalIsoImages: string[] = [];
  allNodeFiles: string[] = [];
  allGlobalFiles: string[] = [];
  filteredNodeFiles: string[] = [];
  filteredGlobalFiles: string[] = [];
  filteredIsoFiles: string[] = [];
  filteredGlobalIsoImages: string[] = [];
  selectPlatform: string[] = [];
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];

  private conf = {
    autoFocus: false,
    panelClass: ['base-dialog-panel', 'qemu-configurator-dialog-panel', 'dialog-medium-panel'],
    disableClose: true,
  };
  dialogRefQemuImageCreator;

  readonly isApplying = signal(false);
  readonly isLoading = signal(true);

  // Model signals
  readonly nodeName = model('');
  readonly ram = model('');
  readonly platform = model('');
  readonly cpus = model('');
  readonly bootPriority = model('');
  readonly onClose = model('');
  readonly consoleType = model('');
  readonly auxType = model('');
  readonly consoleAutoStart = model(false);
  // HDD
  readonly hdaDiskImage = model('');
  readonly hdaDiskInterface = model('');
  readonly hdbDiskImage = model('');
  readonly hdbDiskInterface = model('');
  readonly hdcDiskImage = model('');
  readonly hdcDiskInterface = model('');
  readonly hddDiskImage = model('');
  readonly hddDiskInterface = model('');
  // CD/DVD
  readonly cdromImage = model('');
  readonly cdrom2Image = model('');
  readonly cdromInterfaces = [signal<QemuCdromInterface>('ide'), signal<QemuCdromInterface>('ide')];
  // Advanced
  readonly initrd = model('');
  readonly kernelImage = model('');
  readonly kernelCommandLine = model('');
  readonly biosImage = model('');
  readonly activateCpuThrottling = model(false);
  readonly cpuThrottling = model('');
  readonly processPriority = model('');
  readonly qemuPath = model('');
  readonly options = model('');
  readonly tpm = model(false);
  readonly uefi = model(false);
  readonly usage = model('');
  readonly netmikoDeviceType = model('');
  readonly configPlatform = model('');
  /** Boot media profile id; '' = console restore. */
  readonly startupMediaProfile = model('');
  readonly defaultUsername = model('');
  readonly defaultPassword = model('');
  // inherited values shown as placeholders when the node fields are empty
  readonly defaultUsernamePlaceholder = signal('');
  readonly defaultPasswordPlaceholder = signal('');
  readonly linkedClone = model(false);
  readonly maxcpus = model('');
  readonly createConfigDisk = model(false);
  // Network
  readonly adapters = model('');
  readonly macAddress = model('');
  readonly adapterType = model('');
  readonly replicateNetworkState = model(false);

  ngOnInit() {
    this.nodeService.getNode(this.controller, this.node).subscribe({
      next: (node: Node) => {
        this.node = node;
        this.name = node.name;

        // Update model signals
        this.nodeName.set(node.name || '');
        this.ram.set(node.properties.ram?.toString() || '');
        this.platform.set(node.properties.platform || '');
        this.cpus.set(node.properties.cpus?.toString() || '');
        this.bootPriority.set(node.properties.boot_priority || '');
        this.onClose.set(node.properties.on_close || '');
        this.consoleType.set(node.console_type || '');
        this.auxType.set(node.aux_type || '');
        this.consoleAutoStart.set(node.console_auto_start || false);
        this.hdaDiskImage.set(node.properties.hda_disk_image_backing_file || node.properties.hda_disk_image || '');
        this.hdaDiskInterface.set(node.properties.hda_disk_interface || '');
        this.hdbDiskImage.set(node.properties.hdb_disk_image_backing_file || node.properties.hdb_disk_image || '');
        this.hdbDiskInterface.set(node.properties.hdb_disk_interface || '');
        this.hdcDiskImage.set(node.properties.hdc_disk_image_backing_file || node.properties.hdc_disk_image || '');
        this.hdcDiskInterface.set(node.properties.hdc_disk_interface || '');
        this.hddDiskImage.set(node.properties.hdd_disk_image_backing_file || node.properties.hdd_disk_image || '');
        this.hddDiskInterface.set(node.properties.hdd_disk_interface || '');
        this.cdromImage.set(node.properties.cdrom_image || '');
        this.cdrom2Image.set(node.properties.cdrom2_image || '');
        this.cdromInterfaces[0].set(node.properties.cdrom_interface || 'ide');
        this.cdromInterfaces[1].set(node.properties.cdrom2_interface || 'ide');
        this.initrd.set(node.properties.initrd || '');
        this.kernelImage.set(node.properties.kernel_image || '');
        this.kernelCommandLine.set(node.properties.kernel_command_line || '');
        this.biosImage.set(node.properties.bios_image || '');
        this.cpuThrottling.set(node.properties.cpu_throttling?.toString() || '');
        this.processPriority.set(node.properties.process_priority || '');
        this.qemuPath.set(node.properties.qemu_path || '');
        this.options.set(node.properties.options || '');
        this.tpm.set(node.properties.tpm || false);
        this.uefi.set(node.properties.uefi || false);
        this.usage.set(node.properties.usage || '');
        this.netmikoDeviceType.set(node.netmiko_device_type || '');
        this.configPlatform.set(node.config_platform || '');
        this.startupMediaProfile.set(node.properties.startup_media_profile || '');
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
        this.linkedClone.set(node.properties.linked_clone ?? true);
        this.maxcpus.set(node.properties.maxcpus?.toString() || '');
        this.createConfigDisk.set(node.properties.create_config_disk ?? false);
        this.adapters.set(node.properties.adapters?.toString() || '');
        this.macAddress.set(node.properties.mac_address || '');
        this.adapterType.set(node.properties.adapter_type || '');
        this.replicateNetworkState.set(node.properties.replicate_network_connection_state || false);

        if (!this.node.tags) {
          this.node.tags = [];
        }
        // Load node files for HDD autocomplete
        this.nodeService.getNodeFiles(this.controller, node.project_id, node.node_id).subscribe({
          next: (files: any[]) => {
            this.allNodeFiles = files.map((f: any) => f.path);
            // Filter disk images based on file_type from Python magic library
            this.projectDiskFiles = files
              .filter(
                (f: any) =>
                  f.file_type?.toLowerCase().includes('qemu') ||
                  f.file_type?.toLowerCase().includes('qcow') ||
                  f.file_type?.toLowerCase().includes('vmdk') ||
                  f.file_type?.toLowerCase().includes('vmware') ||
                  f.file_type?.toLowerCase().includes('virtual') ||
                  f.file_type?.toLowerCase().includes('disk image')
              )
              .map((f: any) => f.path);
            // Filter ISO images based on file_type
            this.projectIsoFiles = files
              .filter(
                (f: any) =>
                  f.file_type?.toLowerCase().includes('iso 9660') || f.file_type?.toLowerCase().includes('cd-rom')
              )
              .map((f: any) => f.path);
            this.cd.markForCheck();
          },
          error: () => {},
        });
        this.refreshGlobalImages();
        // allGlobalFiles is already loaded by qemuService.getImages() above
        this.getConfiguration();
        this.cd.markForCheck();
        this.isLoading.set(false);
        this.dialogRef.disableClose = false;
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load node';
        this.toasterService.error(message);
        this.cd.markForCheck();
        this.isLoading.set(false);
        this.dialogRef.disableClose = false;
      },
    });

    this.refreshQemuImages();
    this.selectPlatform = this.qemuConfigurationService.getPlatform();
    this.priorities = this.qemuConfigurationService.getPriorities();
  }

  /**
   * Load (or reload) the QEMU images available on the controller.
   * Called on init and when an image autocomplete gains focus to refresh the lists.
   */
  protected refreshQemuImages() {
    this.qemuService.getImages(this.controller).subscribe({
      next: (qemuImages: QemuImage[]) => {
        this.qemuImages = qemuImages;
        this.filteredImages = qemuImages;
        this.allGlobalFiles = qemuImages.map(qemuImagePath);
        this.cd.markForCheck();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load QEMU images';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }

  openQemuImageCreator() {
    this.dialogRefQemuImageCreator = this.dialog.open(QemuImageCreatorComponent, this.conf);
    let instance = this.dialogRefQemuImageCreator.componentInstance;
    instance.controller = this.controller;
    instance.nodeId = this.node.node_id;
    instance.projectId = this.node.project_id;

    this.dialogRefQemuImageCreator.afterClosed().subscribe((result: any) => {
      if (result?.mountPoint && result?.filename) {
        const mp = result.mountPoint.toLowerCase();
        const diskSignalMap: Record<string, any> = {
          hda: this.hdaDiskImage,
          hdb: this.hdbDiskImage,
          hdc: this.hdcDiskImage,
          hdd: this.hddDiskImage,
        };
        if (diskSignalMap[mp]) {
          diskSignalMap[mp].set(result.filename);
          this.cd.markForCheck();
        }
      }
    });
  }

  openIsoAutocomplete(trigger: any) {
    // Force autocomplete panel to open by triggering change detection
    if (trigger && trigger.openPanel) {
      trigger.openPanel();
    }
  }

  protected refreshNodeFiles() {
    this.nodeService.getNodeFiles(this.controller, this.node.project_id, this.node.node_id).subscribe({
      next: (files: any[]) => {
        this.allNodeFiles = files.map((f: any) => f.path);
        // Filter disk images based on file_type from Python magic library
        this.projectDiskFiles = files
          .filter(
            (f: any) =>
              f.file_type?.toLowerCase().includes('qemu') ||
              f.file_type?.toLowerCase().includes('qcow') ||
              f.file_type?.toLowerCase().includes('vmdk') ||
              f.file_type?.toLowerCase().includes('vmware') ||
              f.file_type?.toLowerCase().includes('virtual') ||
              f.file_type?.toLowerCase().includes('disk image')
          )
          .map((f: any) => f.path);
        // Filter ISO images based on file_type
        this.projectIsoFiles = files
          .filter(
            (f: any) => f.file_type?.toLowerCase().includes('iso 9660') || f.file_type?.toLowerCase().includes('cd-rom')
          )
          .map((f: any) => f.path);
        this.filteredIsoFiles = this.projectIsoFiles;
        this.cd.markForCheck();
      },
      error: () => {},
    });
  }

  protected refreshGlobalImages() {
    this.imageManagerService.getImages(this.controller).subscribe({
      next: (images: any[]) => {
        this.globalIsoImages = images.filter(isAvailableIsoImage).map((img: any) => qemuImagePath(img));
        this.filteredGlobalIsoImages = this.globalIsoImages;
        this.cd.markForCheck();
      },
      error: () => {},
    });
  }

  uploadCdromImageFile(event: Event, target: 'global' | 'device' = 'global', slot = 1) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.uploadFile(
      file,
      slot === 1 ? this.cdromImage : this.cdrom2Image,
      slot === 1 ? 'cdrom_image' : 'cdrom2_image',
      target
    );
  }

  private uploadFile(file: File, signal: { set: (v: string) => void }, propKey: string, target: 'device' | 'global') {
    const filename = file.name;
    const upload$ =
      target === 'device'
        ? this.nodeService.uploadNodeFile(this.controller, this.node.project_id, this.node.node_id, filename, file)
        : this.imageManagerService.uploadedImage(this.controller, false, filename, file);
    upload$.subscribe({
      next: () => {
        (this.node.properties as any)[propKey] = filename;
        signal.set(filename);
        if (target === 'device') this.refreshNodeFiles();
        else this.refreshGlobalImages();
        this.toasterService.success(`Uploaded ${filename}`);
        this.cd.markForCheck();
      },
      error: (err) => {
        this.toasterService.error(err.error?.message || err.message || 'Failed to upload');
      },
    });
  }

  uploadInitrdFile(event, target: 'device' | 'global' = 'global') {
    if (event.target.files[0]) this.uploadFile(event.target.files[0], this.initrd, 'initrd', target);
  }

  uploadKernelImageFile(event, target: 'device' | 'global' = 'global') {
    if (event.target.files[0]) this.uploadFile(event.target.files[0], this.kernelImage, 'kernel_image', target);
  }

  uploadBiosFile(event, target: 'device' | 'global' = 'global') {
    if (event.target.files[0]) this.uploadFile(event.target.files[0], this.biosImage, 'bios_image', target);
  }

  getConfiguration() {
    this.consoleTypes = this.qemuConfigurationService.getConsoleTypes();
    this.auxConsoleTypes = this.qemuConfigurationService.getAuxConsoleTypes();
    this.onCloseOptions = this.qemuConfigurationService.getOnCloseOptions();
    this.qemuConfigurationService.getNetworkTypes().forEach((n) => {
      this.networkTypes.push(n);
    });
    this.bootPriorities = this.qemuConfigurationService.getBootPriorities();
    this.diskInterfaces = this.qemuConfigurationService.getDiskInterfaces();
  }

  filterImages(event: Event): QemuImage[] {
    const filterValue = (event.target as HTMLInputElement).value.toLowerCase();
    return this.qemuImages.filter((image) => qemuImagePath(image).toLowerCase().includes(filterValue));
  }

  onAdvancedFileInput(event: Event) {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.filteredNodeFiles = this.allNodeFiles.filter((f) => f.toLowerCase().includes(value));
    this.filteredGlobalFiles = this.allGlobalFiles.filter((f) => f.toLowerCase().includes(value));
  }

  onCdromInput(event: Event) {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.filteredIsoFiles = this.projectIsoFiles.filter((f) => f.toLowerCase().includes(value));
    this.filteredGlobalIsoImages = this.globalIsoImages.filter((f) => f.toLowerCase().includes(value));
  }

  onHdaImageInput(event: Event) {
    this.filteredImages = this.filterImages(event);
  }

  onHdbImageInput(event: Event) {
    this.filteredImages = this.filterImages(event);
  }

  onHdcImageInput(event: Event) {
    this.filteredImages = this.filterImages(event);
  }

  onHddImageInput(event: Event) {
    this.filteredImages = this.filterImages(event);
  }

  openCustomAdaptersDialog() {
    // Generate complete adapter list for display
    const portNameFormat = this.node.port_name_format || 'Ethernet{0}';
    const segmentSize = this.node.port_segment_size || 0;
    const firstPortName = this.node.first_port_name || '';
    const defaultAdapterType = this.node.properties.adapter_type || 'e1000';
    const adapterCount = this.node.properties.adapters || 0;

    // Get custom adapters from server
    const serverCustomAdapters = this.node.custom_adapters || [];

    // Build complete adapter list for display
    const adaptersForDialog: CustomAdapter[] = [];

    for (let i = 0; i < adapterCount; i++) {
      const customAdapter = serverCustomAdapters.find((adapter) => adapter.adapter_number === i);

      if (customAdapter) {
        adaptersForDialog.push({
          adapter_number: customAdapter.adapter_number,
          adapter_type: customAdapter.adapter_type,
          port_name: customAdapter.port_name,
          mac_address: customAdapter.mac_address || '',
        });
      } else {
        // Use the name the server would generate for this adapter
        const portName = computeDefaultPortName(i, { portNameFormat, portSegmentSize: segmentSize, firstPortName });

        adaptersForDialog.push({
          adapter_number: i,
          adapter_type: defaultAdapterType,
          port_name: portName,
          mac_address: '',
        });
      }
    }

    const dialogRef = this.dialog.open(CustomAdaptersComponent, {
      panelClass: ['custom-adapters-dialog-panel', 'dialog-extra-large-panel'],
      data: {
        adapters: adaptersForDialog,
        networkTypes: this.networkTypes,
        portNameFormat: portNameFormat,
        portSegmentSize: segmentSize,
        firstPortName: firstPortName,
        defaultAdapterType: defaultAdapterType,
        currentAdapters: adapterCount,
        validateAdapterCount: (count: number) => this.nodeService.validateConnectedPorts(this.node, count),
      } as CustomAdaptersDialogData,
    });

    dialogRef.afterClosed().subscribe((result: CustomAdaptersDialogResult) => {
      if (result) {
        this.node.custom_adapters = result.adapters;
        if (result.requiredAdapters !== undefined) {
          this.node.properties.adapters = result.requiredAdapters;
          this.adapters.set(result.requiredAdapters.toString());
        }
        this.cd.markForCheck();
      }
    });
  }

  onSaveClick() {
    if (this.isApplying()) return;

    // Validate required fields
    const nameValidation = this.validationService.required(this.nodeName(), 'Name');
    if (!nameValidation.isValid) {
      this.toasterService.error(nameValidation.errorMessage);
      return;
    }
    const ramValidation = this.validationService.required(this.ram(), 'RAM');
    if (!ramValidation.isValid) {
      this.toasterService.error(ramValidation.errorMessage);
      return;
    }
    const netmikoValidation = this.validationService.validateNetmikoDeviceType(this.netmikoDeviceType());
    if (!netmikoValidation.isValid) {
      this.toasterService.error(netmikoValidation.errorMessage);
      return;
    }

    const updatedNode = { ...this.node, properties: { ...this.node.properties } };
    updatedNode.name = this.nodeName();
    updatedNode.properties.ram = parseInt(this.ram(), 10) || 0;
    updatedNode.properties.platform = this.platform();
    updatedNode.properties.cpus = parseFloat(this.cpus()) || 0;
    updatedNode.properties.boot_priority = this.bootPriority();
    updatedNode.properties.on_close = this.onClose();
    updatedNode.console_type = this.consoleType();
    updatedNode.aux_type = this.auxType();
    updatedNode.console_auto_start = this.consoleAutoStart();
    updatedNode.properties.hda_disk_image = this.hdaDiskImage();
    updatedNode.properties.hda_disk_interface = this.hdaDiskInterface();
    updatedNode.properties.hdb_disk_image = this.hdbDiskImage();
    updatedNode.properties.hdb_disk_interface = this.hdbDiskInterface();
    updatedNode.properties.hdc_disk_image = this.hdcDiskImage();
    updatedNode.properties.hdc_disk_interface = this.hdcDiskInterface();
    updatedNode.properties.hdd_disk_image = this.hddDiskImage();
    updatedNode.properties.hdd_disk_interface = this.hddDiskInterface();
    updatedNode.properties.cdrom_image = this.cdromImage();
    updatedNode.properties.cdrom2_image = this.cdrom2Image();
    updatedNode.properties.cdrom_interface = this.cdromInterfaces[0]();
    updatedNode.properties.cdrom2_interface = this.cdromInterfaces[1]();
    updatedNode.properties.initrd = this.initrd();
    updatedNode.properties.kernel_image = this.kernelImage();
    updatedNode.properties.kernel_command_line = this.kernelCommandLine();
    updatedNode.properties.bios_image = this.biosImage();
    updatedNode.properties.cpu_throttling = parseInt(this.cpuThrottling(), 10) || null;
    updatedNode.properties.process_priority = this.processPriority();
    updatedNode.properties.qemu_path = this.qemuPath();
    updatedNode.properties.options = this.options();
    updatedNode.properties.tpm = this.tpm();
    updatedNode.properties.uefi = this.uefi();
    updatedNode.properties.usage = this.usage();
    updatedNode.netmiko_device_type = this.netmikoDeviceType().trim() || null;
    updatedNode.config_platform = this.configPlatform() || null;
    const startupMediaProfile = startupMediaProfileToSave(
      this.startupMediaProfile(),
      updatedNode.properties.startup_media_profile,
    );
    if (startupMediaProfile !== undefined) {
      updatedNode.properties.startup_media_profile = startupMediaProfile;
    }
    updatedNode.default_username = this.defaultUsername().trim() || null;
    updatedNode.default_password = this.defaultPassword().trim() || null;
    updatedNode.properties.linked_clone = this.linkedClone();
    updatedNode.properties.maxcpus = parseInt(this.maxcpus(), 10) || undefined;
    updatedNode.properties.create_config_disk = this.createConfigDisk();
    updatedNode.properties.adapters = parseInt(this.adapters(), 10) || 0;
    updatedNode.properties.mac_address = this.macAddress();
    updatedNode.properties.adapter_type = this.adapterType();
    updatedNode.properties.replicate_network_connection_state = this.replicateNetworkState();

    const requestedInterfaces = this.cdromInterfaces.map((interfaceSignal) => interfaceSignal());
    const editor = this.configurationEditor();
    if (editor?.busy()) {
      this.toasterService.error('Wait for the configuration operation to finish.');
      return;
    }
    // Edits without a device type cannot be saved: write nothing rather than only the node.
    if (editor?.dirty() && !editor.driver()) {
      this.toasterService.error('Unable to save configuration edits. Check the Configuration tab before applying.');
      return;
    }
    this.isApplying.set(true);
    this.dialogRef.disableClose = true;
    // Node first: the controller validates the startup configuration against the stored node settings.
    this.nodeService.updateNodeWithCustomAdapters(this.controller, updatedNode).pipe(
      switchMap((savedNode) =>
        (editor?.saveBeforeApply() ?? of(true)).pipe(
          tap((saved) => {
            if (!saved) this.toasterService.warning('The node settings were saved, but saving the configuration failed.');
          }),
          filter(Boolean),
          map(() => savedNode),
        ),
      ),
      finalize(() => {
        this.isApplying.set(false);
        this.dialogRef.disableClose = !!editor?.dirty() || !!editor?.busy();
      }),
    ).subscribe({
      next: (savedNode) => {
        const savedProperties = savedNode.properties;
        if (!savedProperties || (
          (savedProperties.cdrom_interface || 'ide') !== requestedInterfaces[0] ||
          (savedProperties.cdrom2_interface || 'ide') !== requestedInterfaces[1]
        )) {
          this.toasterService.error('The server did not save the CD-ROM interfaces. Check that the compute server is updated and the node is stopped.');
          return;
        }
        Object.assign(this.node, savedNode);
        this.toasterService.success(`Node ${this.node.name} updated.`);
        this.dialogRef.close();
      },
      error: (error) => {
        const errorMessage = error.error?.message || error.message || 'Failed to update node';
        this.toasterService.error(errorMessage);
      },
    });
  }

  onCancelClick() {
    if (this.isApplying() || !configurationAllowsLeaving(this.configurationEditor())) return;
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
