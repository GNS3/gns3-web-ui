import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, model, signal, inject } from '@angular/core';
import { Location } from '@angular/common';
import { goBackOrNavigate } from '@utils/back-navigation.util';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { finalize } from 'rxjs';
import { v4 as uuid } from 'uuid';
import { DockerImage } from '@models/docker/docker-image';
import { Controller } from '@models/controller';
import { ConfigPlatformSelectComponent } from '@components/config-platform-select/config-platform-select.component';
import { NetmikoDeviceTypeSelectComponent } from '@components/netmiko-device-type-select/netmiko-device-type-select.component';
import { DockerTemplate } from '@models/templates/docker-template';
import { DockerConfigurationService } from '@services/docker-configuration.service';
import { DockerService } from '@services/docker.service';
import { ControllerService } from '@services/controller.service';
import { TemplateMocksService } from '@services/template-mocks.service';
import { ToasterService } from '@services/toaster.service';
import { ValidationService } from '@services/validation';
import { TemplateInfoFieldsComponent } from '../../common/template-info-fields/template-info-fields.component';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-add-docker-template',
  templateUrl: './add-docker-template.component.html',
  styleUrls: ['./add-docker-template.component.scss', '../../preferences.component.scss'],
  imports: [
    ConfigPlatformSelectComponent,
    NetmikoDeviceTypeSelectComponent,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatStepperModule,
    TemplateInfoFieldsComponent,
    CdkTextareaAutosize,
  ],
})
export class AddDockerTemplateComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private controllerService = inject(ControllerService);
  private dockerService = inject(DockerService);
  private toasterService = inject(ToasterService);
  private router = inject(Router);
  private location = inject(Location);
  private templateMocksService = inject(TemplateMocksService);
  private configurationService = inject(DockerConfigurationService);
  private validationService = inject(ValidationService);
  private cd = inject(ChangeDetectorRef);

  controller?: Controller;
  dockerTemplate?: DockerTemplate;
  consoleTypes: string[] = [];
  dockerImages: DockerImage[] = [];
  selectedImage?: DockerImage;
  newImageSelected: boolean = false;
  isLocalComputerChosen: boolean = true;
  readonly selectedStepIndex = signal(0);
  readonly isPulling = signal(false);
  readonly imageSearch = signal('');

  // Model signals for form fields
  filename = model('');
  templateName = model('');
  adapters = model(1);
  startCommand = model('');
  consoleType = model('telnet');
  environment = model('');
  // tri-state: server field is Optional[bool]; unset = auto tier (NET_ADMIN + SYS_ADMIN, mount(2) seccomp-blocked);
  // privileged resolves solely from this field, images that skip GNS3 init.sh no longer escalate automatically
  privilegedMode = model<'auto' | 'on' | 'off'>('auto');
  netmikoDeviceType = model('');
  configPlatform = model('');
  usage = model('');
  symbol = model(':/symbols/docker.svg');

  ngOnInit() {
    const controller_id = this.route.snapshot.paramMap.get('controller_id');
    this.controllerService.get(parseInt(controller_id, 10)).then(
      (controller: Controller) => {
        this.controller = controller;
        this.cd.markForCheck();

        this.consoleTypes = this.configurationService.getConsoleTypes();

        this.templateMocksService.getDockerTemplate().subscribe({
          next: (dockerTemplate: DockerTemplate) => {
            this.dockerTemplate = dockerTemplate;
            this.cd.markForCheck();
          },
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to load template';
            this.toasterService.error(message);
            this.cd.markForCheck();
          },
        });

        this.dockerService.getImages(controller).subscribe({
          next: (images) => {
            this.dockerImages = images;
            this.cd.markForCheck();
          },
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to load docker images';
            this.toasterService.error(message);
            this.cd.markForCheck();
          },
        });
      },
      (err) => {
        const message = err.error?.message || err.message || 'Failed to load controller';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    );
  }

  setControllerType(controllerType: string) {
    if (controllerType === 'local') {
      this.isLocalComputerChosen = true;
    }
  }

  setDiskImage(value: string) {
    this.newImageSelected = value === 'newImage';
  }

  /** Images shown in the autocomplete panel, narrowed by the typed text. */
  filteredImages(): DockerImage[] {
    const filterValue = this.imageSearch().trim().toLowerCase();
    if (!filterValue) {
      return this.dockerImages;
    }
    return this.dockerImages.filter((image) => image.image.toLowerCase().includes(filterValue));
  }

  onImageSearchInput(event: Event) {
    this.imageSearch.set((event.target as HTMLInputElement).value);
    // Typing free text invalidates any previously picked image so we never
    // save a stale image. A valid selection is only restored via onImageSelected.
    this.selectedImage = undefined;
  }

  onImageSelected(imageRef: string) {
    this.imageSearch.set(imageRef);
    this.selectedImage = this.dockerImages.find((image) => image.image === imageRef);
    this.cd.markForCheck();
  }

  onImageSearchBlur(event: Event) {
    const typedValue = (event.target as HTMLInputElement).value.trim();
    if (!typedValue || this.selectedImage) {
      return;
    }
    // Auto-match when the typed text is exactly an existing image name, so a
    // user who types the full name without clicking an option is not blocked.
    const match = this.dockerImages.find((image) => image.image.toLowerCase() === typedValue.toLowerCase());
    if (match) {
      this.selectedImage = match;
      (event.target as HTMLInputElement).value = match.image;
      this.imageSearch.set(match.image);
      this.cd.markForCheck();
    }
  }

  /**
   * Pulls the named image on the local compute while the wizard is still open,
   * so the template is created against an image that is already present.
   */
  pullImage() {
    const image = this.filename().trim();
    const controller = this.controller;
    if (!image || !controller || this.isPulling()) {
      return;
    }

    this.isPulling.set(true);
    this.dockerService
      .pullImage(controller, image, 'local')
      .pipe(
        finalize(() => {
          this.isPulling.set(false);
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.toasterService.success(`Docker image '${image}' pulled`);
          // Refresh the list so the pulled image also shows under "Existing image".
          // The pull already succeeded, so a refresh failure is not worth a toaster.
          this.dockerService.getImages(controller).subscribe({
            next: (images) => {
              this.dockerImages = images;
              this.cd.markForCheck();
            },
            error: () => {},
          });
        },
        error: (err) => {
          const message = err.error?.message || err.message || `Failed to pull Docker image '${image}'`;
          this.toasterService.error(message);
        },
      });
  }

  canAdvance(): boolean {
    switch (this.selectedStepIndex()) {
      case 0:
        return this.isLocalComputerChosen;
      case 1:
        return this.newImageSelected ? !!this.filename() : !!this.selectedImage;
      case 2:
        return !!this.templateName();
      case 3:
        return this.adapters() > 0;
      default:
        return true;
    }
  }

  canCreateTemplate(): boolean {
    const hasImage = this.newImageSelected ? !!this.filename() : !!this.selectedImage;
    return !!this.controller && !!this.dockerTemplate && hasImage && !!this.templateName() && this.adapters() > 0;
  }

  goBack() {
    const controllerId = this.controller?.id ?? parseInt(this.route.snapshot.paramMap.get('controller_id'), 10);
    goBackOrNavigate(this.location, this.router, ['/controller', controllerId, 'preferences']);
  }

  addTemplate() {
    const controller = this.controller;
    const template = this.dockerTemplate;
    const selectedImage = this.selectedImage;
    if (!this.canCreateTemplate() || !controller || !template || (!this.newImageSelected && !selectedImage)) {
      this.toasterService.error(`Fill all required fields`);
      return;
    }

    const netmikoValidation = this.validationService.validateNetmikoDeviceType(this.netmikoDeviceType());
    if (!netmikoValidation.isValid) {
      this.toasterService.error(netmikoValidation.errorMessage);
      return;
    }

    template.template_id = uuid();
    template.image = this.newImageSelected ? this.filename() : selectedImage.image;
    template.name = this.templateName();
    template.adapters = this.adapters();
    template.compute_id = 'local';
    template.start_command = this.startCommand();
    template.console_type = this.consoleType() || 'none';
    template.environment = this.environment();
    template.privileged = this.privilegedMode() === 'auto' ? null : this.privilegedMode() === 'on';
    template.netmiko_device_type = this.netmikoDeviceType().trim() || null;
    template.config_platform = this.configPlatform() || null;
    template.usage = this.usage();
    template.symbol = this.symbol();

    this.dockerService.addTemplate(controller, template).subscribe({
      next: () => {
        this.toasterService.success('Template added successfully');
        this.goBack();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to add template';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }
}
