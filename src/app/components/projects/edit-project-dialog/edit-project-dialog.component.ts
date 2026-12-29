import { ChangeDetectionStrategy, Component, OnInit, inject, viewChild, model, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Project, ProjectVariable } from '@models/project';
import { Controller } from '@models/controller';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { ProjectNameValidator } from '../models/projectNameValidator';
import { ReadmeEditorComponent } from './readme-editor/readme-editor.component';
import {
  ConfirmationDialogComponent,
  ConfirmationDialogData,
} from '../../dialogs/confirmation-dialog/confirmation-dialog.component';

@Component({
  standalone: true,
  selector: 'app-edit-project-dialog',
  templateUrl: './edit-project-dialog.component.html',
  styleUrls: ['./edit-project-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProjectNameValidator],
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatTableModule,
    MatIconModule,
    MatTooltipModule,
    MatTabsModule,
    MatProgressSpinnerModule,
    ReadmeEditorComponent,
  ],
})
export class EditProjectDialogComponent implements OnInit {
  readonly editor = viewChild<ReadmeEditorComponent>('editor');

  private dialogRef = inject(MatDialogRef<EditProjectDialogComponent>);
  private dialog = inject(MatDialog);
  private projectService = inject(ProjectService);
  private toasterService = inject(ToasterService);
  private projectNameValidator = inject(ProjectNameValidator);

  controller: Controller;
  project: Project;

  readonly displayedColumns: string[] = ['name', 'value', 'actions'];
  readonly variables = signal<ProjectVariable[]>([]);

  // Form fields
  readonly projectName = model('');
  readonly width = model(0);
  readonly height = model(0);
  readonly nodeGridSize = model(25);
  readonly drawingGridSize = model(25);

  // Checkboxes (already model() signals)
  readonly auto_open = model(false);
  readonly auto_start = model(false);
  readonly auto_close = model(false);
  readonly show_interface_labels = model(false);

  // Variable form fields
  readonly variableName = model('');
  readonly variableValue = model('');

  // Readme editing state
  readonly isReadmeEditing = signal(false);
  readonly selectedTab = signal(0);
  readonly isApplying = signal(false);

  // Store original variables for comparison
  private originalVariables: ProjectVariable[] = [];

  // Form validity
  readonly isFormValid = computed(() => {
    return (
      this.projectName().trim().length > 0 &&
      +this.width() >= 0 &&
      +this.height() >= 0 &&
      +this.nodeGridSize() >= 5 &&
      +this.nodeGridSize() <= 150 &&
      +this.drawingGridSize() >= 5 &&
      +this.drawingGridSize() <= 100
    );
  });

  readonly isVariableFormValid = computed(() => {
    return this.variableName().trim().length > 0 && this.variableValue().trim().length > 0;
  });

  ngOnInit() {
    this.projectName.set(this.project.name);
    this.width.set(this.project.scene_width);
    this.height.set(this.project.scene_height);
    this.nodeGridSize.set(this.project.grid_size);
    this.drawingGridSize.set(this.project.drawing_grid_size);
    if (this.project.variables) {
      this.variables.set([...this.project.variables]);
      this.originalVariables = [...this.project.variables];
    }
    this.auto_open.set(this.project.auto_open);
    this.auto_start.set(this.project.auto_start);
    this.auto_close.set(!this.project.auto_close);
    this.show_interface_labels.set(this.project.show_interface_labels);
  }

  onReadmeEditingChange(isEditing: boolean) {
    this.isReadmeEditing.set(isEditing);
  }

  onTabChange(event: any) {
    this.selectedTab.set(event.index);
  }

  addVariable(): void {
    if (this.isVariableFormValid()) {
      const variable: ProjectVariable = {
        name: this.variableName().trim(),
        value: this.variableValue().trim(),
      };
      this.variables.update((v) => v.concat([variable]));
    } else {
      this.toasterService.error('Fill all required fields with correct values.');
    }
  }

  deleteVariable(variable: ProjectVariable): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'confirmation-danger-panel', 'dialog-small-panel'],
      autoFocus: '.cancel-button',
      data: {
        title: 'Delete variable?',
        message: `Global variable "${variable.name}" will be removed from this project.`,
        confirmButtonText: 'Delete variable',
        tone: 'danger',
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.variables.update((v) => v.filter((elem) => elem !== variable));
      }
    });
  }

  /**
   * Check if variables have changed (added or deleted)
   */
  hasVariablesChanged(): boolean {
    const currentVariables = this.variables();

    // Check if count differs
    if (currentVariables.length !== this.originalVariables.length) {
      return true;
    }

    // Check if variables are the same (order doesn't matter)
    const currentSorted = [...currentVariables].sort((a, b) => a.name.localeCompare(b.name));
    const originalSorted = [...this.originalVariables].sort((a, b) => a.name.localeCompare(b.name));

    for (let i = 0; i < currentSorted.length; i++) {
      if (currentSorted[i].name !== originalSorted[i].name || currentSorted[i].value !== originalSorted[i].value) {
        return true;
      }
    }

    return false;
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  onYesClick(): void {
    if (!this.isFormValid()) {
      this.toasterService.error('Fill all required fields with correct values.');
      return;
    }

    const name = this.projectName().trim();
    if (name !== this.project.name && this.projectNameValidator.get({ value: name })) {
      this.toasterService.error('Project name contains invalid characters.');
      return;
    }

    if (+this.nodeGridSize() % +this.drawingGridSize() !== 0) {
      this.toasterService.error('Node grid size must be a multiple of drawing grid size.');
      return;
    }

    // Check if variables have changed and show confirmation dialog
    if (this.hasVariablesChanged()) {
      const dialogData: ConfirmationDialogData = {
        title: 'Global Variables Changed',
        message:
          'Adding or deleting project global variables will cause the GNS3 server to rebuild docker containers in the project to apply the new variables. If containers are running, this operation may take approximately 5-10 seconds. Do you want to continue?',
        confirmButtonText: 'Yes, apply',
        cancelButtonText: 'No, cancel',
      };

      const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
        data: dialogData,
        panelClass: ['base-confirmation-dialog-panel', 'confirmation-warning-panel', 'dialog-small-panel'],
      });

      dialogRef.afterClosed().subscribe((result) => {
        if (result) {
          // User confirmed, show loading and apply changes
          this.isApplying.set(true);
          this.applyChanges();
        }
      });
    } else {
      // No variable changes, apply directly
      this.isApplying.set(true);
      this.applyChanges();
    }
  }

  /**
   * Apply project changes to the server
   */
  private applyChanges(): void {
    this.project.name = this.projectName().trim();
    this.project.scene_width = +this.width();
    this.project.scene_height = +this.height();
    this.project.drawing_grid_size = +this.drawingGridSize();
    this.project.grid_size = +this.nodeGridSize();
    this.project.variables = this.variables();
    this.project.auto_open = this.auto_open();
    this.project.auto_start = this.auto_start();
    this.project.auto_close = !this.auto_close();
    this.project.show_interface_labels = this.show_interface_labels();

    this.projectService.update(this.controller, this.project).subscribe({
      next: (updatedProject: Project) => {
        this.projectService
          .postReadmeFile(this.controller, this.project.project_id, this.editor()?.markdown() ?? '')
          .subscribe({
            next: () => {
              this.toasterService.success(`Project ${updatedProject.name} updated.`);
              this.isApplying.set(false);
              this.dialogRef.close(updatedProject);
            },
            error: (err) => {
              const message = err.error?.message || err.message || 'Failed to update project readme';
              this.toasterService.error(message);
              this.isApplying.set(false);
            },
          });
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to update project';
        this.toasterService.error(message);
        this.isApplying.set(false);
      },
    });
  }
}
