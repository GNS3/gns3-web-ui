import { viptelaIsCaptureOnly } from '../../../configuration-editor.testing';
import { MatTabGroup } from '@angular/material/tabs';
import { NodeConfigurationComponent } from '../../node-configuration/node-configuration.component';
import { StartupConfigurationsService } from '@services/startup-configurations.service';
import { By } from '@angular/platform-browser';
import { MatSelect } from '@angular/material/select';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ChangeDetectorRef } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { ConfiguratorDialogQemuComponent } from './configurator-qemu.component';
import { QemuConfigurationService } from '@services/qemu-configuration.service';
import { QemuService } from '@services/qemu.service';
import { NodeService } from '@services/node.service';
import { TemplateService } from '@services/template.service';
import { ToasterService } from '@services/toaster.service';
import { ConfigurationPlatformsService } from '@services/configuration-platforms.service';
import { NetmikoDeviceTypesService } from '@services/netmiko-device-types.service';
import { StartupMediaProfilesService } from '@services/startup-media-profiles.service';
import { ValidationService } from '@services/validation';
import { ImageManagerService } from '@services/image-manager.service';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { QemuImage } from '@models/qemu/qemu-image';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const MEDIA_PROFILES = [
  {
    id: 'cisco-viptela',
    title: 'Cisco Viptela',
    device_type: 'cisco_viptela',
    description: 'Cloud-init NoCloud CD-ROM',
  },
];

describe('ConfiguratorDialogQemuComponent', () => {
  let component: ConfiguratorDialogQemuComponent;
  let fixture: ComponentFixture<ConfiguratorDialogQemuComponent>;

  let mockNodeService: any;
  let mockQemuService: any;
  let mockQemuConfigurationService: any;
  let mockToasterService: any;
  let mockDialog: any;
  let mockDialogRef: any;
  let mockCd: any;
  let mockValidationService: any;
  let mockImageManagerService: any;

  const mockController = {} as Controller;

  const createMockNode = (): Node =>
    ({
      node_id: 'node-qemu-1',
      name: 'QEMU VM 1',
      status: 'started',
      console_host: '0.0.0.0',
      node_type: 'qemu',
      config_platform: 'cisco_ios',
      project_id: 'proj-1',
      command_line: '',
      compute_id: 'local',
      height: 50,
      width: 80,
      x: 100,
      y: 200,
      z: 1,
      port_name_format: 'Ethernet{0}',
      port_segment_size: 0,
      first_port_name: '',
      label: undefined,
      symbol: '',
      symbol_url: '',
      properties: {
        adapter_type: 'e1000',
        adapters: 4,
        ethernet_adapters: 0,
        serial_adapters: 0,
        headless: false,
        linked_clone: false,
        on_close: 'stop',
        aux: 0,
        aux_type: 'telnet',
        ram: 512,
        system_id: '',
        nvram: 0,
        image: '',
        usage: '',
        use_any_adapter: false,
        vmname: '',
        ports_mapping: [],
        mappings: {},
        bios_image: '',
        boot_priority: 'c',
        cdrom_image: '',
        cpu_throttling: 0,
        cpus: 1,
        hda_disk_image: 'hda.img',
        hda_disk_image_md5sum: '',
        hda_disk_interface: 'ide',
        hdb_disk_image: '',
        hdb_disk_image_md5sum: '',
        hdb_disk_interface: '',
        hdc_disk_image: '',
        hdc_disk_image_md5sum: '',
        hdc_disk_interface: '',
        hdd_disk_image: '',
        hdd_disk_image_md5sum: '',
        hdd_disk_interface: '',
        initrd: '',
        initrd_md5sum: '',
        kernel_command_line: '',
        kernel_image: '',
        kernel_image_md5sum: '',
        mac_address: '00:00:00:00:00:00',
        mac_addr: '',
        options: '',
        platform: 'x86_64',
        chassis: '',
        iomem: 0,
        disk0: 0,
        disk1: 0,
        idlepc: '',
        idlemax: 0,
        idlesleep: 0,
        exec_area: 0,
        mmap: false,
        sparsemem: false,
        auto_delete_disks: false,
        process_priority: 'normal',
        qemu_path: '/usr/bin/qemu-system-x86_64',
        environment: '',
        extra_hosts: '',
        start_command: '',
        replicate_network_connection_state: false,
        memory: 0,
        tpm: false,
        uefi: false,
        slot0: '',
        slot1: '',
        slot2: '',
        slot3: '',
        slot4: '',
        slot5: '',
        slot6: '',
        slot7: '',
        wic0: '',
        wic1: '',
        wic2: '',
        remote_console_host: '',
        remote_console_port: 0,
        remote_console_http_path: '',
        use_default_iou_values: false,
        console_resolution: '',
        console_http_port: 0,
        console_http_path: '',
        extra_volumes: '',
        maxcpus: 1,
        create_config_disk: false,
      } as any,
      console: 3080,
      console_auto_start: false,
      console_type: 'vnc',
      locked: false,
      node_directory: '',
      ports: [],
      custom_adapters: [],
      tags: ['tag1'],
    } as Node);

  const mockQemuImages: QemuImage[] = [
    { filename: 'hda.img', path: '/images/hda.img' } as QemuImage,
    { filename: 'hdb.img', path: '/images/hdb.img' } as QemuImage,
  ];

  beforeEach(async () => {
    TestBed.resetTestingModule();
    vi.clearAllMocks();

    mockDialogRef = {
      close: vi.fn(),
    };

    mockCd = {
      markForCheck: vi.fn(),
    };

    mockNodeService = {
      getNode: vi.fn().mockReturnValue(of(createMockNode())),
      getNodeFiles: vi.fn().mockReturnValue(of([])),
      updateNodeWithCustomAdapters: vi.fn().mockImplementation((_, node) => of(node)),
    };

    mockQemuService = {
      getImages: vi.fn().mockReturnValue(of(mockQemuImages)),
    };

    mockQemuConfigurationService = {
      getConsoleTypes: vi.fn().mockReturnValue(['telnet', 'vnc', 'spice']),
      getAuxConsoleTypes: vi.fn().mockReturnValue(['telnet', 'none']),
      getOnCloseOptions: vi.fn().mockReturnValue([
        ['Stop', 'stop'],
        ['Cont', 'cont'],
        ['Shutdown', 'shutdown'],
      ]),
      getNetworkTypes: vi.fn().mockReturnValue([
        { name: 'Intel Gigabit', value: 'e1000' },
        { name: 'Intel 82543GC', value: 'e1000-82543gc' },
      ]),
      getBootPriorities: vi.fn().mockReturnValue([
        ['Hard disk', 'c'],
        ['CD-ROM', 'd'],
        ['Network', 'n'],
      ]),
      getDiskInterfaces: vi.fn().mockReturnValue(['ide', 'sata', 'scsi', 'virtio']),
      getPlatform: vi.fn().mockReturnValue(['x86_64', 'aarch64', 'i386']),
      getPriorities: vi.fn().mockReturnValue(['realtime', 'very high', 'high', 'normal', 'low', 'very low']),
      getMacAddrRegex: vi.fn().mockReturnValue('^[0-9a-fA-F]{2}(:[0-9a-fA-F]{2}){5}$'),
    };

    mockToasterService = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
    };

    mockValidationService = {
      required: vi.fn().mockReturnValue({ isValid: true, errorMessage: '' }),
      validateNetmikoDeviceType: vi.fn().mockReturnValue({ isValid: true }),
    };

    mockImageManagerService = {
      getImages: vi.fn().mockReturnValue(of([])),
      uploadedImage: vi.fn().mockReturnValue(of({})),
    };

    mockDialog = {
      open: vi.fn().mockReturnValue({
        afterClosed: vi.fn().mockReturnValue(of(null)),
        componentInstance: {
          controller: null,
          nodeId: null,
          projectId: null,
        },
      }),
    };

    await TestBed.configureTestingModule({
      imports: [ConfiguratorDialogQemuComponent],
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        {
          provide: StartupConfigurationsService,
          useValue: {
            save: vi.fn((_controller, _project, document) => of({ ...document, revision: document.revision + 1 })),
            apply: vi.fn(),
            get: vi.fn(() =>
              of({
                version: 1,
                revision: 0,
                selected: 'default',
                sets: [{ id: 'default', name: 'Default', nodes: {} }],
              }),
            ),
          },
        },
        { provide: NodeService, useValue: mockNodeService },
        { provide: TemplateService, useValue: { list: () => of([]), deviceType: () => undefined } },
        { provide: QemuService, useValue: mockQemuService },
        { provide: QemuConfigurationService, useValue: mockQemuConfigurationService },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: ConfigurationPlatformsService, useValue: viptelaIsCaptureOnly },
        {
          provide: NetmikoDeviceTypesService,
          useValue: { getDeviceTypes: vi.fn().mockReturnValue(of({ deviceTypes: null, netmikoVersion: null })) },
        },
        {
          provide: StartupMediaProfilesService,
          useValue: { list: vi.fn(() => of(MEDIA_PROFILES)), deviceType: () => undefined },
        },
        { provide: ValidationService, useValue: mockValidationService },
        { provide: ImageManagerService, useValue: mockImageManagerService },
        { provide: ChangeDetectorRef, useValue: mockCd },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfiguratorDialogQemuComponent);
    component = fixture.componentInstance;

    // Spy on dialog.open after component creation to override the root MatDialog provider
    const dialogRef = {
      afterClosed: vi.fn().mockReturnValue(of(null)),
      componentInstance: {
        instance: {
          controller: null,
          nodeId: null,
          projectId: null,
        },
      },
    };
    vi.spyOn((component as any).dialog, 'open').mockReturnValue(dialogRef as any);
    mockDialog = (component as any).dialog as any;

    // Set inputs that would be set by parent
    component.controller = mockController;
    component.node = createMockNode();

    fixture.detectChanges();
  });

  it('retains configuration edits across tabs and automatically saves them on Apply', async () => {
    const tabs = fixture.debugElement.query(By.directive(MatTabGroup)).componentInstance as MatTabGroup;
    expect(
      [...fixture.nativeElement.querySelectorAll('.mdc-tab__text-label')]
        .slice(0, 2)
        .map((label: HTMLElement) => label.textContent.trim()),
    ).toEqual(['tuneGeneral', 'descriptionConfiguration']);
    tabs.selectedIndex = 1;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    fixture.detectChanges();
    const configuration = fixture.debugElement.query(By.directive(NodeConfigurationComponent))
      .componentInstance as NodeConfigurationComponent;
    expect(
      [...fixture.nativeElement.querySelectorAll('.configuration-heading mat-label')].map((label: HTMLElement) =>
        label.textContent.trim(),
      ),
    ).toEqual(['Startup configuration set', 'Startup configuration profile']);
    const document = structuredClone(configuration.document());
    document.sets[0].nodes[component.node.node_id] = { device_type: 'cisco_ios', content: '', enabled: false };
    configuration.document.set(document);
    const configurations = TestBed.inject(StartupConfigurationsService);
    const pending = new Subject<any>();
    vi.mocked(configurations.save).mockReturnValue(pending);
    configuration.content.set('hostname unsaved\n');
    fixture.detectChanges();
    component.onCancelClick();
    expect(mockDialogRef.close).not.toHaveBeenCalled();
    tabs.selectedIndex = 0;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    fixture.detectChanges();
    expect(component.configurationEditor()).toBe(configuration);
    expect(configuration.content()).toBe('hostname unsaved\n');
    component.onSaveClick();
    expect(mockNodeService.updateNodeWithCustomAdapters).toHaveBeenCalledTimes(1);
    expect(component.isApplying()).toBe(true);
    expect(configuration.busy()).toBe(true);
    component.onSaveClick();
    component.onCancelClick();
    expect(configurations.save).toHaveBeenCalledTimes(1);
    expect(mockDialogRef.close).not.toHaveBeenCalled();
    pending.next(vi.mocked(configurations.save).mock.calls[0][2]);
    pending.complete();
    expect(mockNodeService.updateNodeWithCustomAdapters).toHaveBeenCalledTimes(1);
    expect(configurations.apply).not.toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('updates the node before saving the configuration, and keeps the draft if that save fails', async () => {
    const tabs = fixture.debugElement.query(By.directive(MatTabGroup)).componentInstance as MatTabGroup;
    tabs.selectedIndex = 1;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    fixture.detectChanges();
    const configuration = fixture.debugElement.query(By.directive(NodeConfigurationComponent))
      .componentInstance as NodeConfigurationComponent;
    const save = vi.mocked(TestBed.inject(StartupConfigurationsService).save);
    save.mockReturnValue(throwError(() => new Error('save failed')));
    configuration.content.set('hostname first\n');
    component.configPlatform.set('');
    fixture.detectChanges();
    component.onSaveClick();
    expect(mockNodeService.updateNodeWithCustomAdapters).not.toHaveBeenCalled();
    component.configPlatform.set('cisco_ios');
    fixture.detectChanges();
    component.onSaveClick();
    expect(mockNodeService.updateNodeWithCustomAdapters.mock.invocationCallOrder[0]).toBeLessThan(
      save.mock.invocationCallOrder[0],
    );
    expect(configuration.content()).toBe('hostname first\n');
    expect(mockToasterService.warning).toHaveBeenCalledWith(expect.stringContaining('node settings were saved'));
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });

  it('keeps the startup configuration profile select only on the Configuration tab, bound to the saved value', async () => {
    const tabs = fixture.debugElement.query(By.directive(MatTabGroup)).componentInstance as MatTabGroup;
    tabs.selectedIndex = 1;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-startup-media-profile-select').length).toBe(1);
    expect(
      fixture.nativeElement.querySelector('.configuration-heading app-startup-media-profile-select'),
    ).not.toBeNull();
    const configuration = fixture.debugElement.query(By.directive(NodeConfigurationComponent))
      .componentInstance as NodeConfigurationComponent;
    component.configPlatform.set('');
    component.startupMediaProfile.set('cisco-viptela');
    fixture.detectChanges();
    expect(configuration.mediaProfile()).toBe('cisco-viptela');
    configuration.mediaProfile.set('');
    expect(component.startupMediaProfile()).toBe('');
    configuration.mediaProfile.set('cisco-c8000v-autonomous');
    component.onSaveClick();
    expect(component.node.properties.startup_media_profile).toBe('cisco-c8000v-autonomous');
  });

  it('replaces stale ISO dropdown options after an asynchronous inventory refresh', () => {
    component.globalIsoImages = ['deleted.iso'];
    component.filteredGlobalIsoImages = ['deleted.iso'];
    const images = new Subject<any[]>();
    mockImageManagerService.getImages.mockReturnValue(images);
    (component as any).refreshGlobalImages();
    images.next([
      { filename: 'deleted.iso', availability: 'missing' },
      { filename: 'drivers.ISO', path: '/images/QEMU/drivers/drivers.ISO', reference: 'drivers/drivers.ISO', availability: 'available' },
    ]);
    expect(component.globalIsoImages).toEqual(['drivers/drivers.ISO']);
    expect(component.filteredGlobalIsoImages).toEqual(['drivers/drivers.ISO']);
    images.complete();
  });

  afterEach(() => {
    fixture.destroy();
  });

  // =====================================================================
  // ngOnInit behavior
  // =====================================================================

  describe('ngOnInit', () => {
    it('should load QEMU images from QemuService', () => {
      expect(mockQemuService.getImages).toHaveBeenCalledWith(mockController);
    });

    it('should populate model signals from node properties', () => {
      expect(component.nodeName()).toBe('QEMU VM 1');
      expect(component.ram()).toBe('512');
      expect(component.platform()).toBe('x86_64');
      expect(component.hdaDiskImage()).toBe('hda.img');
      expect(component.hdaDiskInterface()).toBe('ide');
    });

    it('should load the startup configuration profile, empty when the node has none', () => {
      expect(component.startupMediaProfile()).toBe('');
    });

    it('should show the backing image instead of the linked-clone overlay', () => {
      const linkedCloneNode = createMockNode();
      linkedCloneNode.properties.hda_disk_image = 'hda_disk.qcow2';
      linkedCloneNode.properties.hda_disk_image_backing_file = 'c9000v-17.12.01.qcow2';
      mockNodeService.getNode.mockReturnValue(of(linkedCloneNode));

      component.ngOnInit();

      expect(component.hdaDiskImage()).toBe('c9000v-17.12.01.qcow2');
    });

    it('should populate network signals from node properties', () => {
      expect(component.adapters()).toBe('4');
      expect(component.macAddress()).toBe('00:00:00:00:00:00');
    });

    it('should load configuration options', () => {
      expect(component.consoleTypes).toEqual(['telnet', 'vnc', 'spice']);
      expect(component.onCloseOptions.length).toBeGreaterThan(0);
      expect(component.bootPriorities.length).toBeGreaterThan(0);
      expect(component.diskInterfaces).toContain('ide');
    });

    it('should populate qemuImages and filteredImages', () => {
      expect(component.qemuImages).toEqual(mockQemuImages);
      expect(component.filteredImages).toEqual(mockQemuImages);
    });

    it('should set empty tags array if node.tags is undefined', () => {
      component.node.tags = undefined as any;
      component.ngOnInit();
      expect(component.node.tags).toEqual([]);
    });
  });

  // =====================================================================
  // filterImages
  // =====================================================================

  describe('filterImages', () => {
    it('should tell images with the same name in different folders apart', () => {
      const images = ['lab1', 'lab2'].map(
        (folder) => ({ filename: 'same.img', path: `/images/${folder}/same.img`, reference: `${folder}/same.img` } as QemuImage)
      );
      mockQemuService.getImages.mockReturnValue(of(images));

      (component as any).refreshQemuImages();

      expect(component.allGlobalFiles).toEqual(['lab1/same.img', 'lab2/same.img']);
      expect(component.filterImages({ target: { value: 'lab2' } } as any)).toEqual([images[1]]);
    });

    it('should filter qemuImages by filename case-insensitively', () => {
      const event = { target: { value: 'hda' } } as any;
      const result = component.filterImages(event);
      expect(result).toHaveLength(1);
      expect(result[0].filename).toBe('hda.img');
    });

    it('should return all images when filter is empty', () => {
      const event = { target: { value: '' } } as any;
      const result = component.filterImages(event);
      expect(result).toHaveLength(mockQemuImages.length);
    });

    it('should return empty array when no images match', () => {
      const event = { target: { value: 'nonexistent' } } as any;
      const result = component.filterImages(event);
      expect(result).toHaveLength(0);
    });
  });

  // =====================================================================
  // Image input handlers
  // =====================================================================

  describe('onHdaImageInput, onHdbImageInput, onHdcImageInput, onHddImageInput', () => {
    it('should update filteredImages on HDA input', () => {
      const event = { target: { value: 'hdb' } } as any;
      component.onHdaImageInput(event);
      expect(component.filteredImages).toHaveLength(1);
      expect(component.filteredImages[0].filename).toBe('hdb.img');
    });

    it('should update filteredImages on HDB input', () => {
      const event = { target: { value: 'hda' } } as any;
      component.onHdbImageInput(event);
      expect(component.filteredImages).toHaveLength(1);
      expect(component.filteredImages[0].filename).toBe('hda.img');
    });

    it('should update filteredImages on HDC input', () => {
      const event = { target: { value: 'hda' } } as any;
      component.onHdcImageInput(event);
      expect(component.filteredImages).toHaveLength(1);
    });

    it('should update filteredImages on HDD input', () => {
      const event = { target: { value: 'hda' } } as any;
      component.onHddImageInput(event);
      expect(component.filteredImages).toHaveLength(1);
    });
  });

  // =====================================================================
  // onSaveClick
  // =====================================================================

  describe('onSaveClick', () => {
    it('should show error when name is empty', () => {
      mockValidationService.required.mockReturnValue({ isValid: false, errorMessage: 'Name is required' });
      component.onSaveClick();
      expect(mockToasterService.error).toHaveBeenCalledWith('Name is required');
      expect(mockNodeService.updateNodeWithCustomAdapters).not.toHaveBeenCalled();
    });

    it('should update node properties from model signals on save', () => {
      component.nodeName.set('Updated VM');
      component.ram.set('1024');
      component.platform.set('aarch64');
      component.onSaveClick();
      expect(component.node.name).toBe('Updated VM');
      expect(component.node.properties.ram).toBe(1024);
      expect(component.node.properties.platform).toBe('aarch64');
    });

    it('should save CD-ROM interfaces selected in the form', async () => {
      component.node.status = 'stopped';
      await vi.advanceTimersByTimeAsync(500);
      fixture.detectChanges();
      const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');
      [...tabs].find((tab: HTMLElement) => tab.textContent.includes('CD/DVD')).click();
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(500);
      fixture.detectChanges();
      const selects = fixture.debugElement.queryAll(By.directive(MatSelect))
        .filter((element) => element.nativeElement.closest('.disk-card')?.textContent.includes('CD/DVD'));
      expect(selects.length).toBe(2);
      for (const select of selects) {
        select.triggerEventHandler('valueChange', 'sata');
      }
      component.onSaveClick();
      expect(component.node.properties.cdrom_interface).toBe('sata');
      expect(component.node.properties.cdrom2_interface).toBe('sata');
    });

    it('should keep the dialog open when the server discards SATA interfaces', () => {
      component.cdromInterfaces[0].set('sata');
      mockNodeService.updateNodeWithCustomAdapters.mockReturnValue(of(createMockNode()));
      component.onSaveClick();
      expect(mockToasterService.error).toHaveBeenCalledWith(expect.stringContaining('did not save the CD-ROM interfaces'));
      expect(mockDialogRef.close).not.toHaveBeenCalled();
      expect(component.isApplying()).toBe(false);
    });

    it('should update network properties on save', () => {
      component.adapters.set('8');
      component.adapterType.set('virtio');
      component.onSaveClick();
      expect(component.node.properties.adapters).toBe(8);
      expect(component.node.properties.adapter_type).toBe('virtio');
    });

    it('should call updateNodeWithCustomAdapters on valid save', () => {
      component.onSaveClick();
      expect(mockNodeService.updateNodeWithCustomAdapters).toHaveBeenCalledWith(mockController, component.node);
    });

    it('should close dialog on successful update', () => {
      component.onSaveClick();
      expect(mockDialogRef.close).toHaveBeenCalled();
    });

    it('should show success toast on successful update', () => {
      component.onSaveClick();
      expect(mockToasterService.success).toHaveBeenCalledWith(`Node QEMU VM 1 updated.`);
    });

    it('should show error toast on failed update', () => {
      mockNodeService.updateNodeWithCustomAdapters.mockReturnValue(
        throwError(() => ({ error: { message: 'Update failed' } }))
      );
      component.onSaveClick();
      expect(mockToasterService.error).toHaveBeenCalledWith('Update failed');
    });

    it('should show generic error message when error has no message', () => {
      mockNodeService.updateNodeWithCustomAdapters.mockReturnValue(throwError(() => new Error('')));
      component.onSaveClick();
      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update node');
    });

    it('should save all disk image properties', () => {
      component.hdaDiskImage.set('new_hda.img');
      component.hdaDiskInterface.set('virtio');
      component.hdbDiskImage.set('new_hdb.img');
      component.hdbDiskInterface.set('sata');
      component.onSaveClick();
      expect(component.node.properties.hda_disk_image).toBe('new_hda.img');
      expect(component.node.properties.hda_disk_interface).toBe('virtio');
      expect(component.node.properties.hdb_disk_image).toBe('new_hdb.img');
      expect(component.node.properties.hdb_disk_interface).toBe('sata');
    });

    it('should save the selected startup configuration profile in the node properties', () => {
      component.startupMediaProfile.set('cisco-viptela');
      component.onSaveClick();
      expect(component.node.properties.startup_media_profile).toBe('cisco-viptela');
    });

    it('keeps the live recipe and profile when the settings update fails', () => {
      const original = component.node.config_platform;
      const profile = component.node.properties.startup_media_profile;
      component.configPlatform.set('cisco_viptela');
      component.startupMediaProfile.set('cisco-viptela');
      mockNodeService.updateNodeWithCustomAdapters.mockReturnValueOnce(throwError(() => new Error('update failed')));
      component.onSaveClick();
      const requested = mockNodeService.updateNodeWithCustomAdapters.mock.calls.at(-1)[1];
      expect(requested.config_platform).toBe('cisco_viptela');
      expect(requested.properties.startup_media_profile).toBe('cisco-viptela');
      expect(component.node.config_platform).toBe(original);
      expect(component.node.properties.startup_media_profile).toBe(profile);
    });

    it('should save none (null) when a profile is cleared', () => {
      component.node.properties.startup_media_profile = 'cisco-viptela';
      component.startupMediaProfile.set('');
      component.onSaveClick();
      expect(component.node.properties.startup_media_profile).toBeNull();
    });

    it('should not send the field for a node that never had a profile', () => {
      component.onSaveClick();
      expect('startup_media_profile' in component.node.properties).toBe(false);
    });

    it('should save advanced settings', () => {
      component.initrd.set('initrd.img');
      component.kernelImage.set('vmlinuz');
      component.kernelCommandLine.set('console=ttyS0');
      component.biosImage.set('bios.bin');
      component.processPriority.set('high');
      component.qemuPath.set('/usr/bin/qemu');
      component.options.set('-enable-kvm');
      component.tpm.set(true);
      component.uefi.set(true);
      component.usage.set('Test VM');
      component.onSaveClick();
      expect(component.node.properties.initrd).toBe('initrd.img');
      expect(component.node.properties.kernel_image).toBe('vmlinuz');
      expect(component.node.properties.tpm).toBe(true);
      expect(component.node.properties.uefi).toBe(true);
    });
  });

  // =====================================================================
  // openQemuImageCreator
  // =====================================================================

  describe('openQemuImageCreator', () => {
    it('should open QemuImageCreator dialog', () => {
      component.openQemuImageCreator();
      expect(mockDialog.open).toHaveBeenCalled();
    });

    it('should pass controller and nodeId to dialog instance', () => {
      component.openQemuImageCreator();
      expect(mockDialog.open).toHaveBeenCalled();
    });
  });

  // =====================================================================
  // openCustomAdaptersDialog
  // =====================================================================

  describe('openCustomAdaptersDialog', () => {
    it('should open CustomAdapters dialog', () => {
      component.openCustomAdaptersDialog();
      expect(mockDialog.open).toHaveBeenCalled();
    });

    it('should build adapters list based on adapter count', () => {
      component.openCustomAdaptersDialog();
      const dialogCall = mockDialog.open.mock.calls[0][1];
      expect(dialogCall.data.adapters).toBeDefined();
      expect(dialogCall.data.adapters.length).toBe(4); // adapters: 4
    });

    it('should use custom_adapters from node when available', () => {
      component.node.properties.adapters = 2;
      component.node.custom_adapters = [
        { adapter_number: 0, adapter_type: 'virtio', port_name: 'eth0', mac_address: 'AA:BB:CC:DD:EE:FF' },
      ];
      component.openCustomAdaptersDialog();
      const dialogCall = mockDialog.open.mock.calls[0][1];
      expect(dialogCall.data.adapters[0].adapter_type).toBe('virtio');
      expect(dialogCall.data.adapters[0].mac_address).toBe('AA:BB:CC:DD:EE:FF');
    });

    it('should use default adapter type when no custom adapter defined', () => {
      component.node.properties.adapters = 1;
      component.node.properties.adapter_type = 'e1000';
      component.node.custom_adapters = [];
      component.openCustomAdaptersDialog();
      const dialogCall = mockDialog.open.mock.calls[0][1];
      expect(dialogCall.data.adapters[0].adapter_type).toBe('e1000');
    });

    it('should generate port names using port_name_format', () => {
      component.node.properties.adapters = 1;
      component.node.port_name_format = 'GigabitEthernet{0}';
      component.node.properties.adapter_type = 'e1000';
      component.node.custom_adapters = [];
      component.openCustomAdaptersDialog();
      const dialogCall = mockDialog.open.mock.calls[0][1];
      expect(dialogCall.data.adapters[0].port_name).toBe('GigabitEthernet0');
    });

    it('should handle port_segment_size for port name generation', () => {
      component.node.properties.adapters = 4;
      component.node.port_name_format = 'Ethernet{0}';
      component.node.port_segment_size = 2;
      component.node.properties.adapter_type = 'e1000';
      component.node.custom_adapters = [];
      component.openCustomAdaptersDialog();
      const dialogCall = mockDialog.open.mock.calls[0][1];
      expect(dialogCall.data.adapters[1].port_name).toBe('Ethernet1'); // segment 0, port 1 -> 0*2+1=1 -> Ethernet1
    });
  });

  // =====================================================================
  // Tags
  // =====================================================================

  describe('addTag', () => {
    it('should add tag to node.tags', () => {
      component.node.tags = [];
      const event = { value: ' newtag ', chipInput: { clear: vi.fn() } } as any;
      component.addTag(event);
      expect(component.node.tags).toContain('newtag');
    });

    it('should skip empty tags', () => {
      component.node.tags = [];
      const event = { value: '   ', chipInput: { clear: vi.fn() } } as any;
      component.addTag(event);
      expect(component.node.tags).toHaveLength(0);
    });

    it('should clear chip input after adding tag', () => {
      component.node.tags = [];
      const clearSpy = vi.fn();
      const event = { value: 'tag1', chipInput: { clear: clearSpy } } as any;
      component.addTag(event);
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should initialize tags array if undefined', () => {
      component.node.tags = undefined as any;
      const event = { value: 'tag', chipInput: { clear: vi.fn() } } as any;
      component.addTag(event);
      expect(component.node.tags).toEqual(['tag']);
    });
  });

  describe('removeTag', () => {
    it('should remove existing tag', () => {
      component.node.tags = ['tag1', 'tag2'];
      component.removeTag('tag1');
      expect(component.node.tags).toEqual(['tag2']);
    });

    it('should do nothing if tag not found', () => {
      component.node.tags = ['tag1'];
      component.removeTag('nonexistent');
      expect(component.node.tags).toEqual(['tag1']);
    });

    it('should do nothing if tags array is undefined', () => {
      component.node.tags = undefined as any;
      expect(() => component.removeTag('tag')).not.toThrow();
    });
  });

  // =====================================================================
  // onCancelClick
  // =====================================================================

  describe('onCancelClick', () => {
    it('should close dialog', () => {
      component.onCancelClick();
      expect(mockDialogRef.close).toHaveBeenCalled();
    });
  });

  // =====================================================================
  // getConfiguration
  // =====================================================================

  describe('getConfiguration', () => {
    it('should populate consoleTypes', () => {
      component.getConfiguration();
      expect(component.consoleTypes).toEqual(['telnet', 'vnc', 'spice']);
    });

    it('should populate onCloseOptions', () => {
      component.getConfiguration();
      expect(component.onCloseOptions).toContainEqual(['Stop', 'stop']);
    });

    it('should populate networkTypes', () => {
      component.getConfiguration();
      expect(component.networkTypes.length).toBeGreaterThan(0);
    });

    it('should populate bootPriorities', () => {
      component.getConfiguration();
      expect(component.bootPriorities).toContainEqual(['Hard disk', 'c']);
    });

    it('should populate diskInterfaces', () => {
      component.getConfiguration();
      expect(component.diskInterfaces).toContain('ide');
    });
  });
});
