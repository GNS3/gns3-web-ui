import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AddIouTemplateComponent } from './add-iou-template.component';
import { IouService } from '@services/iou.service';
import { ControllerService } from '@services/controller.service';
import { TemplateMocksService } from '@services/template-mocks.service';
import { ToasterService } from '@services/toaster.service';
import { NetmikoDeviceTypesService } from '@services/netmiko-device-types.service';
import { UploadServiceService } from 'app/common/uploading-processbar/upload-service.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { IouTemplate } from '@models/templates/iou-template';
import { IouImage } from '@models/iou/iou-image';
import { Controller } from '@models/controller';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('AddIouTemplateComponent', () => {
  let component: AddIouTemplateComponent;
  let fixture: ComponentFixture<AddIouTemplateComponent>;

  let mockControllerService: any;
  let mockIouService: any;
  let mockTemplateMocksService: any;
  let mockToasterService: any;
  let mockRouter: any;
  let mockActivatedRoute: any;
  let mockUploadServiceService: any;
  let mockSnackBar: any;

  let mockController: Controller;
  let mockIouTemplate: IouTemplate;
  let mockIouImages: IouImage[];
  let cancelItemSubject: Subject<boolean>;

  const createMockIouTemplate = (): IouTemplate => ({
    builtin: false,
    category: 'guest',
    compute_id: 'local',
    console_auto_start: false,
    console_type: 'telnet',
    default_name_format: 'IOU{0}',
    ethernet_adapters: 0,
    l1_keepalives: false,
    name: '',
    nvram: 1024,
    path: '',
    private_config: '',
    ram: 256,
    serial_adapters: 0,
    startup_config: '',
    symbol: ':/symbols/multilayer_switch.svg',
    template_id: '',
    template_type: 'iou',
    usage: '',
    use_default_iou_values: false,
    tags: [],
  });

  beforeEach(async () => {
    vi.clearAllMocks();

    mockController = {
      id: 1,
      authToken: 'test-token',
      name: 'Test Controller',
      location: 'local',
      host: '192.168.1.100',
      port: 3080,
      path: '',
      ubridge_path: '',
      status: 'running',
      protocol: 'http:',
      username: '',
      password: '',
      tokenExpired: false,
    } as Controller;

    mockIouTemplate = createMockIouTemplate();

    mockIouImages = [
      { filename: 'iou_image1.bin', filesize: 1024, md5sum: 'abc123', path: '/images/iou_image1.bin' },
      { filename: 'iou_image2.bin', filesize: 2048, md5sum: 'def456', path: '/images/iou_image2.bin' },
    ];

    cancelItemSubject = new Subject<boolean>();

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: vi.fn().mockReturnValue('1'),
        },
      },
    };

    mockRouter = {
      navigate: vi.fn(),
    };

    mockControllerService = {
      get: vi.fn().mockResolvedValue(mockController),
    };

    mockIouService = {
      getImages: vi.fn().mockReturnValue(of(mockIouImages)),
      getImagePath: vi.fn().mockReturnValue('/upload/path'),
      addTemplate: vi.fn().mockReturnValue(of(mockIouTemplate)),
    };

    mockTemplateMocksService = {
      getIouTemplate: vi.fn().mockReturnValue(of(createMockIouTemplate())),
    };

    mockToasterService = {
      error: vi.fn(),
      success: vi.fn(),
      warning: vi.fn(),
    };

    mockUploadServiceService = {
      processBarCount: vi.fn(),
      currentCancelItemDetails: cancelItemSubject.asObservable(),
    };

    mockSnackBar = {
      openFromComponent: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AddIouTemplateComponent],
      providers: [
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Router, useValue: mockRouter },
        { provide: ControllerService, useValue: mockControllerService },
        { provide: IouService, useValue: mockIouService },
        { provide: TemplateMocksService, useValue: mockTemplateMocksService },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: NetmikoDeviceTypesService, useValue: { getDeviceTypes: vi.fn().mockReturnValue(of({ deviceTypes: null, netmikoVersion: null })) } },
        { provide: UploadServiceService, useValue: mockUploadServiceService },
        { provide: MatSnackBar, useValue: mockSnackBar },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddIouTemplateComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize isLocalComputerChosen to true', () => {
      expect(component.isLocalComputerChosen()).toBe(true);
    });

    it('should initialize newImageSelected to false', () => {
      expect(component.newImageSelected()).toBe(false);
    });

    it('should have empty templateName model', () => {
      expect(component.templateName()).toBe('');
    });

    it('should have empty imageName model', () => {
      expect(component.imageName()).toBe('');
    });

    it('should have empty selectedType model', () => {
      expect(component.selectedType()).toBe('');
    });

    it('should have types array with L2 and L3 image options', () => {
      expect(component.types()).toEqual(['L2 image', 'L3 image']);
    });
  });

  describe('ngOnInit', () => {
    it('should fetch controller from route param controller_id', () => {
      expect(mockControllerService.get).toHaveBeenCalledWith(1);
    });

    it('should fetch iou images after controller is loaded', () => {
      expect(mockIouService.getImages).toHaveBeenCalledWith(mockController);
    });

    it('should store controller when fetched', () => {
      expect(component.controller()).toEqual(mockController);
    });

    it('should fetch template mock from templateMocksService', () => {
      expect(mockTemplateMocksService.getIouTemplate).toHaveBeenCalled();
    });

  });

  describe('nameStepCompleted computed signal', () => {
    it('should return false when templateName is empty', () => {
      component.templateName.set('');
      fixture.detectChanges();

      expect(component.nameStepCompleted()).toBe(false);
    });

    it('should return true when templateName has value', () => {
      component.templateName.set('My Template');
      fixture.detectChanges();

      expect(component.nameStepCompleted()).toBe(true);
    });
  });

  describe('setControllerType', () => {
    it('should set isLocalComputerChosen to true when passed "local"', () => {
      component.isLocalComputerChosen.set(false);
      fixture.detectChanges();

      component.setControllerType('local');

      expect(component.isLocalComputerChosen()).toBe(true);
    });

    it('should not change isLocalComputerChosen when passed "remote"', () => {
      component.isLocalComputerChosen.set(true);
      fixture.detectChanges();

      component.setControllerType('remote');

      expect(component.isLocalComputerChosen()).toBe(true);
    });
  });

  describe('setDiskImage', () => {
    it('should set newImageSelected to true when passed "newImage"', () => {
      component.setDiskImage('newImage');

      expect(component.newImageSelected()).toBe(true);
    });

    it('should set newImageSelected to false when passed "existingImage"', () => {
      component.setDiskImage('existingImage');

      expect(component.newImageSelected()).toBe(false);
    });
  });

  describe('symbol default linking', () => {
    it('should default the symbol to multilayer switch', () => {
      expect(component.symbol()).toBe(':/symbols/multilayer_switch.svg');
    });

    it('should apply the router symbol when L3 image type is selected', () => {
      component.onTypeChange('L3 image');

      expect(component.selectedType()).toBe('L3 image');
      expect(component.symbol()).toBe(':/symbols/router.svg');
    });

    it('should apply the multilayer switch symbol when L2 image type is selected', () => {
      component.onTypeChange('L3 image');
      component.onTypeChange('L2 image');

      expect(component.symbol()).toBe(':/symbols/multilayer_switch.svg');
    });

    it('should keep the default symbol when no image type is selected', () => {
      component.onTypeChange('');

      expect(component.symbol()).toBe(':/symbols/multilayer_switch.svg');
    });

    it('should mark the symbol as touched when changed via onSymbolChange', () => {
      expect(component.symbolTouched()).toBe(false);

      component.onSymbolChange(':/symbols/cloud.svg');

      expect(component.symbolTouched()).toBe(true);
      expect(component.symbol()).toBe(':/symbols/cloud.svg');
    });

    it('should not overwrite a manually chosen symbol when the image type changes', () => {
      component.onSymbolChange(':/symbols/hub.svg');
      component.onTypeChange('L3 image');

      expect(component.symbol()).toBe(':/symbols/hub.svg');
    });

    it('should not reapply the default symbol once the symbol has been touched', () => {
      component.onTypeChange('L2 image');
      component.onSymbolChange(':/symbols/hub.svg');
      component.onTypeChange('L3 image');

      expect(component.symbol()).toBe(':/symbols/hub.svg');
    });
  });

  describe('canAdvance', () => {
    it('should allow advancing from the controller type step by default', () => {
      expect(component.canAdvance()).toBe(true);
    });

    it('should block the controller type step when local is not chosen', () => {
      component.isLocalComputerChosen.set(false);

      expect(component.canAdvance()).toBe(false);
    });

    it('should gate the image step on image completion', () => {
      component.selectedStepIndex.set(1);

      expect(component.canAdvance()).toBe(false);

      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));

      expect(component.canAdvance()).toBe(true);
    });

    it('should gate the template info step on the template name', () => {
      component.selectedStepIndex.set(2);
      component.templateName.set('');

      expect(component.canAdvance()).toBe(false);

      component.templateName.set('My Template');

      expect(component.canAdvance()).toBe(true);
    });

    it('should always allow advancing from the last step', () => {
      component.selectedStepIndex.set(3);

      expect(component.canAdvance()).toBe(true);
    });
  });

  describe('wizard step order', () => {
    it('should render the IOU image step before the template info step', () => {
      const stepTitles = Array.from(
        fixture.nativeElement.querySelectorAll('.template-wizard__step-label-title')
      ).map((el) => (el as Element).textContent?.trim());
      const imageIndex = stepTitles.indexOf('IOU image');
      const infoIndex = stepTitles.indexOf('Template info');

      expect(imageIndex).toBeGreaterThan(-1);
      expect(infoIndex).toBeGreaterThan(-1);
      expect(imageIndex).toBeLessThan(infoIndex);
    });
  });

  describe('goBack', () => {
    it('should navigate to the consolidated templates page', () => {
      component.controller.set(mockController);
      fixture.detectChanges();

      component.goBack();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/controller', mockController.id, 'preferences']);
    });

    it('should navigate correctly even when controller id is 0', () => {
      const controllerWithZeroId = { ...mockController, id: 0 } as Controller;
      component.controller.set(controllerWithZeroId);
      fixture.detectChanges();

      component.goBack();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/controller', 0, 'preferences']);
    });
  });

  describe('uploadImageFile', () => {
    it('should upload the chosen file', () => {
      const upload = vi.spyOn(component.fileUpload, 'uploadImage').mockImplementation(() => {});
      const file = new File([''], 'test_image.bin');

      component.uploadImageFile({ target: { files: [file] } });

      expect(component.imageName()).toBe('test_image.bin');
      expect(mockIouService.getImagePath).toHaveBeenCalledWith(mockController, 'test_image.bin');
      expect(upload.mock.calls[0][0]).toBe(file);
    });

    it('should not complete the image step until the new image is uploaded', () => {
      component.newImageSelected.set(true);
      component.imageName.set('test_image.bin');
      expect(component.imageStepCompleted()).toBe(false);

      component.fileUpload.uploaded.set(true);
      expect(component.imageStepCompleted()).toBe(true);
    });
  });

  describe('addTemplate', () => {
    it('should not add template when templateName is empty', () => {
      component.templateName.set('');
      component.iouTemplate.update((t) => ({ ...t, path: '/existing/path' }));
      fixture.detectChanges();

      component.addTemplate();

      expect(mockIouService.addTemplate).not.toHaveBeenCalled();
    });

    it('should not add template when no image is selected', () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '' }));
      fixture.detectChanges();

      component.addTemplate();

      expect(mockIouService.addTemplate).not.toHaveBeenCalled();
    });

    it('should not add template when new image selected but no image name', () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(true);
      component.imageName.set('');
      fixture.detectChanges();

      component.addTemplate();

      expect(mockIouService.addTemplate).not.toHaveBeenCalled();
    });

    it('should call toasterService.error when required fields are missing', () => {
      component.templateName.set('');
      fixture.detectChanges();

      component.addTemplate();

      expect(mockToasterService.error).toHaveBeenCalledWith('Fill all required fields');
    });

    it('should add template when valid with existing image', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      fixture.detectChanges();

      component.addTemplate();
      await fixture.whenStable();

      expect(mockIouService.addTemplate).toHaveBeenCalled();
    });

    it('should add template when valid with new image', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(true);
      component.imageName.set('new_image.bin');
      component.fileUpload.uploaded.set(true);
      fixture.detectChanges();

      component.addTemplate();
      await fixture.whenStable();

      expect(mockIouService.addTemplate).toHaveBeenCalled();
    });

    it('should navigate to goBack after successful template addition', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      fixture.detectChanges();

      component.addTemplate();
      await fixture.whenStable();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/controller', mockController.id, 'preferences']);
    });

    it('should set L2 image ethernet_adapters to 4 and serial_adapters to 0', async () => {
      component.templateName.set('L2 Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      component.selectedType.set('L2 image');
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.ethernet_adapters).toBe(4);
      expect(capturedTemplate?.serial_adapters).toBe(0);
      expect(capturedTemplate?.category).toBe('switch');
    });

    it('should set L3 image ethernet_adapters to 2 and serial_adapters to 2', async () => {
      component.templateName.set('L3 Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      component.selectedType.set('L3 image');
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.ethernet_adapters).toBe(2);
      expect(capturedTemplate?.serial_adapters).toBe(2);
      expect(capturedTemplate?.category).toBe('router');
    });

    it('should store the router symbol with the template for L3 images', async () => {
      component.templateName.set('L3 Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      component.onTypeChange('L3 image');
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.symbol).toBe(':/symbols/router.svg');
    });

    it('should set template_id to a uuid', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.template_id).toBeTruthy();
      expect(capturedTemplate?.template_id).not.toBe('');
    });

    it('should set name from templateName model', async () => {
      component.templateName.set('My IOU Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.name).toBe('My IOU Template');
    });

    it('should set compute_id to local', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(false);
      component.iouTemplate.update((t) => ({ ...t, path: '/images/iou.bin' }));
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.compute_id).toBe('local');
    });

    it('should set path from imageName when new image selected', async () => {
      component.templateName.set('Test Template');
      component.newImageSelected.set(true);
      component.imageName.set('new_iou_image.bin');
      component.fileUpload.uploaded.set(true);
      fixture.detectChanges();

      let capturedTemplate: IouTemplate | undefined;
      mockIouService.addTemplate = vi.fn().mockImplementation((_controller, template) => {
        capturedTemplate = template;
        return of(mockIouTemplate);
      });

      component.addTemplate();
      await fixture.whenStable();

      expect(capturedTemplate?.path).toBe('new_iou_image.bin');
    });
  });

  describe('getImages', () => {
    it('should fetch iou images from iouService', () => {
      component.controller.set(mockController);
      fixture.detectChanges();

      component.getImages();

      expect(mockIouService.getImages).toHaveBeenCalledWith(mockController);
    });

    it('should store fetched images in iouImages signal', () => {
      component.controller.set(mockController);
      fixture.detectChanges();

      component.getImages();
      fixture.detectChanges();

      expect(component.iouImages()).toEqual(mockIouImages);
    });
  });

  describe('error handling', () => {
    it('should show error toaster when controllerService.get fails', async () => {
      mockControllerService.get.mockRejectedValue({ error: { message: 'Controller error' } });

      fixture = TestBed.createComponent(AddIouTemplateComponent);
      component = fixture.componentInstance;
      component.ngOnInit();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockToasterService.error).toHaveBeenCalledWith('Controller error');
    });

    it('should use fallback message when controllerService.get error has no message', async () => {
      mockControllerService.get.mockRejectedValue({});

      fixture = TestBed.createComponent(AddIouTemplateComponent);
      component = fixture.componentInstance;
      component.ngOnInit();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to load controller');
    });

    it('should show error toaster when templateMocksService.getIouTemplate fails', async () => {
      mockTemplateMocksService.getIouTemplate.mockReturnValue(
        throwError(() => ({ error: { message: 'Template error' } }))
      );

      fixture = TestBed.createComponent(AddIouTemplateComponent);
      component = fixture.componentInstance;
      component.ngOnInit();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to load IOU template');
    });

    it('should show error toaster when getImages fails', async () => {
      mockIouService.getImages.mockReturnValue(throwError(() => ({ error: { message: 'Images error' } })));
      component.controller.set(mockController);
      fixture.detectChanges();

      component.getImages();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockToasterService.error).toHaveBeenCalledWith('Images error');
    });

    it('should use fallback message when getImages error has no message', async () => {
      mockIouService.getImages.mockReturnValue(throwError(() => ({})));
      component.controller.set(mockController);
      fixture.detectChanges();

      component.getImages();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockToasterService.error).toHaveBeenCalledWith('Failed to load IOU images');
    });
  });
});
