import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnInit,
  computed,
  inject,
  model,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Project } from '@models/project';
import { Controller } from '@models/controller';
import { ResourcePool } from '@models/resourcePools/ResourcePool';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { ResourcePoolsService } from '@services/resource-pools.service';
import { PermissionService } from '@services/permission.service';
import { ProjectNameValidator } from '../models/projectNameValidator';

@Component({
  standalone: true,
  selector: 'app-save-project-dialog',
  templateUrl: './save-project-dialog.component.html',
  styleUrls: ['./save-project-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
  ],
})
export class SaveProjectDialogComponent implements OnInit {
  private readonly dialogRef = inject(MatDialogRef<SaveProjectDialogComponent>);
  private readonly projectService = inject(ProjectService);
  private readonly toasterService = inject(ToasterService);
  private readonly resourcePoolsService = inject(ResourcePoolsService);
  private readonly permissionService = inject(PermissionService);
  private readonly projectNameValidator = inject(ProjectNameValidator);
  private readonly cd = inject(ChangeDetectorRef);

  controller: Controller;
  project: Project;

  readonly projectName = model('');
  readonly isCheckingName = signal(false);
  readonly isSaving = signal(false);
  readonly nameExistsError = signal(false);
  readonly selectedPoolId = model<string>('inherit');
  readonly resourcePools = signal<ResourcePool[]>([]);

  readonly onAddProject = new EventEmitter<string>();

  ngOnInit(): void {
    this.loadResourcePools();
  }

  loadResourcePools(): void {
    if (!this.permissionService.hasAny(['Pool.Audit'])) {
      return;
    }
    this.resourcePoolsService.getAll(this.controller).subscribe({
      next: (pools) => {
        this.resourcePools.set(pools || []);
        this.cd.markForCheck();
      },
      error: () => {
        this.resourcePools.set([]);
        this.cd.markForCheck();
      },
    });
  }

  readonly isNameValid = computed(() => {
    const name = this.projectName();
    if (!name || name.trim().length === 0) {
      return false;
    }
    const validationError = this.projectNameValidator.get({ value: name });
    return !validationError;
  });

  readonly hasInvalidCharacters = computed(() => {
    const name = this.projectName();
    if (!name || name.trim().length === 0) {
      return false;
    }
    const validationError = this.projectNameValidator.get({ value: name });
    return validationError?.invalidName === true;
  });

  onAddClick(): void {
    if (!this.isNameValid() || this.isCheckingName() || this.isSaving()) {
      return;
    }
    this.checkProjectNameExists();
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.onAddClick();
    }
  }

  private checkProjectNameExists(): void {
    this.isCheckingName.set(true);
    this.nameExistsError.set(false);

    this.projectService.list(this.controller).subscribe({
      next: (projects: Project[]) => {
        const projectName = this.projectName().trim();
        const existingProject = projects.find((project) => project.name === projectName);

        this.isCheckingName.set(false);

        if (existingProject) {
          this.nameExistsError.set(true);
          this.toasterService.error('Project with this name already exists.');
        } else {
          this.addProject();
        }
      },
      error: (err) => {
        this.isCheckingName.set(false);
        const message = err.error?.message || err.message || 'Failed to check project name';
        this.toasterService.error(message);
      },
    });
  }

  private addProject(): void {
    this.isSaving.set(true);
    const targetPoolId = this.selectedPoolId() === 'inherit' ? undefined : this.selectedPoolId();
    this.projectService
      .duplicate(this.controller, this.project.project_id, this.projectName().trim(), targetPoolId)
      .subscribe({
        next: (project: Project) => {
          this.dialogRef.close();
          this.toasterService.success(`Project ${project.name} added`);
          this.onAddProject.emit(project.project_id);
        },
        error: (err) => {
          this.isSaving.set(false);
          const message = err.error?.message || err.message || 'Failed to save project';
          this.toasterService.error(message);
          this.cd.markForCheck();
        },
      });
  }
}
