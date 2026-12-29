import { ChangeDetectionStrategy, Component, EventEmitter, computed, inject, model, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { switchMap } from 'rxjs/operators';
import { v4 as uuid } from 'uuid';
import { ToasterService } from '@services/toaster.service';
import { Project } from '@models/project';
import { Controller } from '@models/controller';
import { ProjectService } from '@services/project.service';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { ProjectNameValidator } from '../models/projectNameValidator';
import { FileUploadService } from '../../../common/uploading-processbar/file-upload.service';

@Component({
  standalone: true,
  selector: 'app-import-project-dialog',
  templateUrl: 'import-project-dialog.component.html',
  styleUrls: ['import-project-dialog.component.scss'],
  providers: [FileUploadService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatTooltipModule,
  ],
})
export class ImportProjectDialogComponent {
  private dialog = inject(MatDialog);
  public dialogRef = inject(MatDialogRef<ImportProjectDialogComponent>);
  private projectService = inject(ProjectService);
  private projectNameValidator = inject(ProjectNameValidator);
  private toasterService = inject(ToasterService);
  readonly fileUpload = inject(FileUploadService);
  readonly data = inject(MAT_DIALOG_DATA);

  private file?: File;
  controller: Controller;
  private projectToOverwrite?: Project;

  readonly isImportEnabled = signal(false);
  readonly isFinishEnabled = signal(false);
  readonly isDeleteVisible = signal(false);
  readonly resultMessage = signal('The project is being imported… Please wait');
  readonly projectName = model('');
  readonly submitted = signal(false);
  readonly isFirstStepCompleted = signal(false);
  readonly uuid = signal('');

  readonly onImportProject = new EventEmitter<string>();

  readonly isNameEmpty = computed(() => {
    const name = this.projectName();
    return !name || name.trim().length === 0;
  });

  readonly isNameValid = computed(() => {
    const name = this.projectName();
    if (this.isNameEmpty()) {
      return false;
    }
    const validationError = this.projectNameValidator.get({ value: name });
    return !validationError;
  });

  readonly hasInvalidCharacters = computed(() => {
    const name = this.projectName();
    if (this.isNameEmpty()) {
      return false;
    }
    const validationError = this.projectNameValidator.get({ value: name });
    return validationError?.invalidName === true;
  });

  uploadProjectFile(event: any): void {
    this.file = event.target.files[0];
    // so that the same file can be chosen again after it was removed
    event.target.value = '';
    this.projectName.set(this.file.name.split('.')[0]);
    this.isImportEnabled.set(true);
    this.isDeleteVisible.set(true);
  }

  onImportClick(): void {
    if (!this.isNameValid()) {
      this.submitted.set(true);
    } else {
      this.projectService.list(this.controller).subscribe({
        next: (projects: Project[]) => {
          const projectName = this.projectName().trim();
          const existingProject = projects.find((project) => project.name === projectName);

          if (existingProject) {
            this.openConfirmationDialog(existingProject);
          } else {
            this.importProject();
          }
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to list projects';
          this.toasterService.error(message);
        },
      });
    }
  }

  importProject(): void {
    const url = this.prepareUploadPath();
    this.isFirstStepCompleted.set(true);
    this.fileUpload.upload(this.file, url, this.controller, 'Project', {
      onSuccess: (response) => {
        if (this.projectToOverwrite) {
          this.replaceProject(this.projectToOverwrite, JSON.parse(response));
        } else {
          this.onImportSucceeded();
        }
      },
      onError: (message) => {
        this.resultMessage.set('An error has occurred: ' + message);
        this.isFinishEnabled.set(true);
      },
      onCancel: () => this.dialogRef.close(true),
    });
  }

  openConfirmationDialog(existingProject: Project): void {
    const projectIsOpen = existingProject.status === 'opened';
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'dialog-small-panel', 'confirmation-warning-panel'],
      data: projectIsOpen
        ? {
            title: 'Project is currently open',
            message: `Project "${existingProject.name}" cannot be overwritten while it is open.`,
            cancelButtonText: 'OK',
            hideConfirm: true,
            tone: 'warning',
            icon: 'folder_open',
          }
        : {
            title: 'Overwrite existing project?',
            message: `Project "${existingProject.name}" already exists. Its current files will be replaced.`,
            note: 'This action cannot be undone.',
            confirmButtonText: 'Overwrite project',
            tone: 'danger',
            icon: 'folder_delete',
          },
      autoFocus: '.cancel-button',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((answer: boolean) => {
      if (answer) {
        this.projectService.close(this.controller, existingProject.project_id).subscribe({
          next: () => {
            // The existing project is only removed once the upload has succeeded
            this.projectToOverwrite = existingProject;
            this.importProject();
          },
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to close project';
            this.toasterService.error(message);
          },
        });
      }
    });
  }

  private replaceProject(existingProject: Project, importedProject: Project): void {
    this.projectService
      .delete(this.controller, existingProject.project_id)
      .pipe(
        // the controller imported under a free name, because the old one was still taken
        switchMap(() =>
          this.projectService.update(this.controller, { ...importedProject, name: existingProject.name })
        )
      )
      .subscribe({
        next: () => this.onImportSucceeded(),
        error: (err) => {
          const message = err.error?.message || err.message;
          this.resultMessage.set(
            `Project was imported as "${importedProject.name}", but replacing "${existingProject.name}" failed: ${message}`
          );
          this.isFinishEnabled.set(true);
        },
      });
  }

  private onImportSucceeded(): void {
    this.onImportProject.emit(this.uuid());
    this.resultMessage.set('Project was imported succesfully!');
    this.isFinishEnabled.set(true);
  }

  onNoClick(): void {
    this.dialogRef.close(false);
  }

  onFinishClick(): void {
    this.dialogRef.close(false);
  }

  onDeleteClick(): void {
    this.file = undefined;
    this.isImportEnabled.set(false);
    this.isDeleteVisible.set(false);
    this.projectName.set('');
  }

  prepareUploadPath(): string {
    this.uuid.set(uuid());
    const projectName = this.projectName().trim();
    return this.projectService.getUploadPath(this.controller, this.uuid(), projectName);
  }
}
