import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  OnInit,
  model,
  inject,
  signal,
  computed,
} from '@angular/core';
import { goBackOrNavigate } from '@utils/back-navigation.util';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Controller } from '@models/controller';
import { VpcsTemplate } from '@models/templates/vpcs-template';
import { ApplianceMetadata } from '@models/appliance-metadata';
import { NetmikoDeviceTypeSelectComponent } from '@components/netmiko-device-type-select/netmiko-device-type-select.component';
import {
  applianceCredentialValue,
  ApplianceCredentialField,
  setApplianceCredential,
} from '../../template-metadata-section/appliance-metadata-field';
import { ControllerService } from '@services/controller.service';
import { ToasterService } from '@services/toaster.service';
import { VpcsConfigurationService } from '@services/vpcs-configuration.service';
import { VpcsService } from '@services/vpcs.service';
import { TemplateSymbolDialogComponent } from '@components/project-map/template-symbol-dialog/template-symbol-dialog.component';
import { TemplateMetadataSectionComponent } from '../../template-metadata-section/template-metadata-section.component';
import { DialogConfigService } from '@services/dialog-config.service';
import { ValidationService } from '@services/validation';

import { UsageMarkdownEditorComponent } from '../../common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-vpcs-template-details',
  templateUrl: './vpcs-template-details.component.html',
  styleUrls: [
    './vpcs-template-details.component.scss',
    '../../preferences.component.scss',
    '../../common/template-edit-page.scss',
  ],
  imports: [
    UsageMarkdownEditorComponent,
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    TemplateMetadataSectionComponent,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    NetmikoDeviceTypeSelectComponent,
    MatChipsModule,
  ],
})
export class VpcsTemplateDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private controllerService = inject(ControllerService);
  private vpcsService = inject(VpcsService);
  private toasterService = inject(ToasterService);
  private vpcsConfigurationService = inject(VpcsConfigurationService);
  private router = inject(Router);
  private location = inject(Location);
  private cd = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  private dialogConfig = inject(DialogConfigService);
  private validationService = inject(ValidationService);

  controller: Controller;
  vpcsTemplate: VpcsTemplate;
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];
  consoleTypes: string[] = [];
  categories = [];
  activeSection: 'general' | 'usage' | 'metadata' = 'general';

  // Model signals for form fields
  templateName = model('');
  defaultName = model('');
  scriptFile = model('');
  symbol = model('');
  category = model('');
  consoleType = model('');
  consoleAutoStart = model(false);
  netmikoDeviceType = model('');
  readonly applianceMetadata = signal<ApplianceMetadata | null>(null);
  readonly defaultUsername = computed(() => applianceCredentialValue(this.applianceMetadata(), 'default_username'));
  readonly defaultPassword = computed(() => applianceCredentialValue(this.applianceMetadata(), 'default_password'));

  // Usage & Tags
  tags = model<string[]>([]);
  usage = model('');

  ngOnInit() {
    const controller_id = this.route.snapshot.paramMap.get('controller_id');
    const template_id = this.route.snapshot.paramMap.get('template_id');
    this.controllerService.get(parseInt(controller_id, 10)).then(
      (controller: Controller) => {
        this.controller = controller;
        this.cd.markForCheck();

        this.getConfiguration();
        this.vpcsService.getTemplate(this.controller, template_id).subscribe({
          next: (vpcsTemplate: VpcsTemplate) => {
            this.vpcsTemplate = vpcsTemplate;
            if (!this.vpcsTemplate.tags) {
              this.vpcsTemplate.tags = [];
            }
            this.initFormFromTemplate();
            this.cd.markForCheck();
          },
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to load VPCS template';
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

  initFormFromTemplate() {
    this.templateName.set(this.vpcsTemplate.name || '');
    this.defaultName.set(this.vpcsTemplate.default_name_format || '');
    this.scriptFile.set(this.vpcsTemplate.base_script_file || '');
    this.symbol.set(this.vpcsTemplate.symbol || '');
    this.category.set(this.vpcsTemplate.category || '');
    this.consoleType.set(this.vpcsTemplate.console_type || '');
    this.consoleAutoStart.set(this.vpcsTemplate.console_auto_start || false);
    this.tags.set(this.vpcsTemplate.tags || []);
    this.usage.set(this.vpcsTemplate.usage || '');
    this.netmikoDeviceType.set(this.vpcsTemplate.netmiko_device_type || '');
    this.applianceMetadata.set(this.vpcsTemplate.appliance_metadata ?? null);
  }

  getConfiguration() {
    this.consoleTypes = this.vpcsConfigurationService.getConsoleTypes();
    this.categories = this.vpcsConfigurationService.getCategories();
  }

  goBack() {
    goBackOrNavigate(this.location, this.router, ['/controller', this.controller.id, 'preferences']);
  }

  onCredentialInput(field: ApplianceCredentialField, event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.applianceMetadata.set(setApplianceCredential(this.applianceMetadata(), field, value));
  }

  onSave() {
    if (!this.templateName() || !this.defaultName() || !this.scriptFile() || !this.symbol()) {
      const missingFields: string[] = [];
      if (!this.templateName()) missingFields.push('Template name');
      if (!this.defaultName()) missingFields.push('Default name format');
      if (!this.scriptFile()) missingFields.push('Base script file');
      if (!this.symbol()) missingFields.push('Symbol');
      this.toasterService.error(`Missing required fields: ${missingFields.join(', ')}`);
      return;
    }

    const netmikoValidation = this.validationService.validateNetmikoDeviceType(this.netmikoDeviceType());
    if (!netmikoValidation.isValid) {
      this.toasterService.error(netmikoValidation.errorMessage);
      return;
    }

    // Update vpcsTemplate from model signals
    this.vpcsTemplate.name = this.templateName();
    this.vpcsTemplate.default_name_format = this.defaultName();
    this.vpcsTemplate.base_script_file = this.scriptFile();
    this.vpcsTemplate.symbol = this.symbol();
    this.vpcsTemplate.category = this.category();
    this.vpcsTemplate.console_type = this.consoleType();
    this.vpcsTemplate.console_auto_start = this.consoleAutoStart();
    this.vpcsTemplate.tags = this.tags();
    this.vpcsTemplate.usage = this.usage();
    this.vpcsTemplate.netmiko_device_type = this.netmikoDeviceType().trim() || null;
    this.vpcsTemplate.appliance_metadata = this.applianceMetadata();

    this.vpcsService.saveTemplate(this.controller, this.vpcsTemplate).subscribe({
      next: () => {
        this.toasterService.success('Changes saved');
        this.goBack();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to save VPCS template';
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

  selectSection(section: 'general' | 'usage' | 'metadata'): void {
    this.activeSection = section;
  }
}
