import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, model, inject } from '@angular/core';
import { goBackOrNavigate } from '@utils/back-navigation.util';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { MatDialog } from '@angular/material/dialog';
import { Controller } from '@models/controller';
import { EthernetHubTemplate } from '@models/templates/ethernet-hub-template';
import { BuiltInTemplatesConfigurationService } from '@services/built-in-templates-configuration.service';
import { BuiltInTemplatesService } from '@services/built-in-templates.service';
import { ControllerService } from '@services/controller.service';
import { ToasterService } from '@services/toaster.service';
import { ValidationService } from '@services/validation';
import { TemplateSymbolDialogComponent } from '@components/project-map/template-symbol-dialog/template-symbol-dialog.component';
import { DialogConfigService } from '@services/dialog-config.service';

import { UsageMarkdownEditorComponent } from '../../../common/usage-markdown-editor/usage-markdown-editor.component';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ethernet-hubs-template-details',
  templateUrl: './ethernet-hubs-template-details.component.html',
  styleUrls: [
    './ethernet-hubs-template-details.component.scss',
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
  ],
})
export class EthernetHubsTemplateDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private controllerService = inject(ControllerService);
  private builtInTemplatesService = inject(BuiltInTemplatesService);
  private toasterService = inject(ToasterService);
  private builtInTemplatesConfigurationService = inject(BuiltInTemplatesConfigurationService);
  private validationService = inject(ValidationService);
  private router = inject(Router);
  private location = inject(Location);
  private cd = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  private dialogConfig = inject(DialogConfigService);

  controller: Controller;
  ethernetHubTemplate: EthernetHubTemplate;
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];

  categories: any[] = [];

  // Model signals for form fields
  templateName = model('');
  defaultName = model('');
  symbol = model('');
  category = model('');
  numberOfPorts = model(0);
  tags = model<string[]>([]);
  usage = model('');

  // Section collapse states
  generalSettingsExpanded = model(false);
  usageExpanded = model(false);
  activeSection = 'general';

  ngOnInit() {
    const controller_id = this.route.snapshot.paramMap.get('controller_id');
    const template_id = this.route.snapshot.paramMap.get('template_id');
    this.controllerService.get(parseInt(controller_id, 10)).then(
      (controller: Controller) => {
        this.controller = controller;
        this.cd.markForCheck();

        this.categories = this.builtInTemplatesConfigurationService.getCategoriesForEthernetHubs();
        this.builtInTemplatesService.getTemplate(this.controller, template_id).subscribe({
          next: (ethernetHubTemplate: EthernetHubTemplate) => {
            this.ethernetHubTemplate = ethernetHubTemplate;
            if (!this.ethernetHubTemplate.ports_mapping) {
              this.ethernetHubTemplate.ports_mapping = [];
            }
            if (!this.ethernetHubTemplate.tags) {
              this.ethernetHubTemplate.tags = [];
            }

            // Initialize model signals
            this.templateName.set(ethernetHubTemplate.name || '');
            this.defaultName.set(ethernetHubTemplate.default_name_format || '');
            this.symbol.set(ethernetHubTemplate.symbol || '');
            this.category.set(ethernetHubTemplate.category || '');
            this.numberOfPorts.set(ethernetHubTemplate.ports_mapping.length || 0);
            this.tags.set(ethernetHubTemplate.tags || []);
            this.usage.set(ethernetHubTemplate.usage || '');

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

  onSave() {
    // Validate template name (required)
    const nameValidation = this.validationService.required(this.templateName(), 'Template name');
    if (!nameValidation.isValid) {
      this.toasterService.error(nameValidation.errorMessage || 'Template name is required');
      return;
    }

    const numPorts = this.numberOfPorts();
    const validPorts = Number.isInteger(numPorts) && numPorts >= 1 && numPorts <= 128;
    if (!validPorts && numPorts !== this.ethernetHubTemplate.ports_mapping.length) {
      this.toasterService.error('Enter a whole number of ports from 1 to 128');
      return;
    }

    // Update ethernetHubTemplate from model signals
    this.ethernetHubTemplate.name = this.templateName();
    this.ethernetHubTemplate.default_name_format = this.defaultName();
    this.ethernetHubTemplate.symbol = this.symbol();
    this.ethernetHubTemplate.category = this.category();
    this.ethernetHubTemplate.tags = this.tags();
    this.ethernetHubTemplate.usage = this.usage();

    this.ethernetHubTemplate.ports_mapping = [];
    for (let i = 0; i < numPorts; i++) {
      this.ethernetHubTemplate.ports_mapping.push({
        name: `Ethernet${i}`,
        port_number: i,
      });
    }

    this.builtInTemplatesService.saveTemplate(this.controller, this.ethernetHubTemplate).subscribe({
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

  toggleSection(section: string): void {
    switch (section) {
      case 'general':
        this.generalSettingsExpanded.set(!this.generalSettingsExpanded());
        break;
      case 'usage':
        this.usageExpanded.set(!this.usageExpanded());
        break;
    }
  }

  selectSection(section: string): void {
    this.activeSection = section;
  }
}
