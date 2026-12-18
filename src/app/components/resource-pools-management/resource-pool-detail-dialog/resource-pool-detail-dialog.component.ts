import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDialogModule, MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Controller } from '@models/controller';
import { ToasterService } from '@services/toaster.service';
import { ResourcePool } from '@models/resourcePools/ResourcePool';
import { ResourcePoolsService } from '@services/resource-pools.service';
import { map, startWith } from 'rxjs/operators';
import { Project } from '@models/project';
import { Observable } from 'rxjs';
import { Resource } from '@models/resourcePools/Resource';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { HasPrivilegeDirective } from '@directives/has-privilege.directive';

export interface ResourcePoolDetailDialogData {
  pool: ResourcePool;
  controller: Controller;
}

@Component({
  selector: 'app-resource-pool-detail-dialog',
  templateUrl: './resource-pool-detail-dialog.component.html',
  styleUrl: './resource-pool-detail-dialog.component.scss',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatAutocompleteModule,
    MatDialogModule,
    MatCardModule,
    MatTooltipModule,
    HasPrivilegeDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResourcePoolDetailDialogComponent implements OnInit {
  private toastService = inject(ToasterService);
  private dialogRef = inject(MatDialogRef<ResourcePoolDetailDialogComponent>);
  private data = inject<ResourcePoolDetailDialogData>(MAT_DIALOG_DATA);
  private resourcePoolsService = inject(ResourcePoolsService);
  private dialog = inject(MatDialog);
  private cd = inject(ChangeDetectorRef);

  controller: Controller;
  private resourcesChanged = false;
  pool = signal<ResourcePool | undefined>(undefined);
  addResourceFormControl = new FormControl('');
  addResourceFilteredOptions: Observable<string[]>;
  projects = signal<Project[]>([]);

  editPoolForm: FormGroup = new FormGroup({
    poolname: new FormControl(''),
  });

  ngOnInit(): void {
    this.controller = this.data.controller;
    this.pool.set(this.data.pool);
    this.editPoolForm.patchValue({ poolname: this.data.pool.name });
    this.refresh();
  }

  onUpdate(): void {
    const name = this.editPoolForm.get('poolname')?.value;
    if (name && this.pool()) {
      this.pool.update((p) => (p ? { ...p, name } : p));
      this.resourcePoolsService.update(this.controller, this.pool()).subscribe({
        next: (pool: ResourcePool) => {
          this.toastService.success(`Pool ${pool.name} updated`);
          this.dialogRef.close(true);
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to update pool';
          this.toastService.error(message);
          this.cd.markForCheck();
        },
      });
    }
  }

  /** Resources are added and removed immediately, so the list behind the dialog needs a refresh. */
  onClose(): void {
    this.dialogRef.close(this.resourcesChanged);
  }

  addResource(): void {
    const selected = (this.addResourceFormControl.value || '').trim();
    if (!selected) {
      this.toastService.error('Please select a project to add');
      return;
    }
    // An exact name wins, even when it is also part of other project names.
    // The partial match ignores case, like the suggestions in the dropdown.
    const exact = this.projects().filter((p) => p.name === selected);
    const project =
      exact.length === 1
        ? exact
        : this.projects().filter((p) => p.name.toLowerCase().includes(selected.toLowerCase()));
    if (project.length === 1) {
      this.resourcePoolsService.addResource(this.controller, this.pool(), project[0]).subscribe({
        next: () => {
          this.toastService.success(`Project ${project[0].name} added to pool: ${this.pool().name}`);
          this.resourcesChanged = true;
          this.refresh();
          this.addResourceFormControl.setValue('');
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to add resource to pool';
          this.toastService.error(message);
          this.cd.markForCheck();
        },
      });
      return;
    }
    if (project.length === 0) {
      this.toastService.error(`Cannot find related project with string: ${selected}`);
      return;
    }
    if (project.length > 1) {
      this.toastService.error(`${project.length} matches for ${selected}, please be more accurate`);
    }
  }

  deleteResource(resource: Resource): void {
    this.dialog
      .open(ConfirmationDialogComponent, {
        panelClass: ['base-confirmation-dialog-panel', 'confirmation-danger-panel', 'dialog-small-panel'],
        autoFocus: '.cancel-button',
        data: {
          title: 'Delete resource?',
          message: `Resource "${resource.name}" (${resource.resource_type}) will be removed from this pool.`,
          confirmButtonText: 'Delete resource',
          tone: 'danger',
        },
      })
      .afterClosed()
      .subscribe((confirmed: boolean) => {
        if (confirmed) {
          this.resourcePoolsService.deleteResource(this.controller, resource, this.pool()).subscribe({
            next: () => {
              this.resourcesChanged = true;
              this.refresh();
              this.toastService.success(`Resource ${resource.name} deleted from pool ${this.pool().name}`);
            },
            error: (err) => {
              const message = err.error?.message || err.message || 'Failed to delete resource from pool';
              this.toastService.error(message);
              this.cd.markForCheck();
            },
          });
        }
      });
  }

  private refresh(): void {
    this.resourcePoolsService.get(this.controller, this.pool().resource_pool_id).subscribe({
      next: (pool) => {
        this.pool.set(pool);
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load pool';
        this.toastService.error(message);
        this.cd.markForCheck();
      },
    });

    this.resourcePoolsService.getFreeResources(this.controller).subscribe({
      next: (projects: Project[]) => {
        this.projects.set(projects);
        this.addResourceFilteredOptions = this.addResourceFormControl.valueChanges.pipe(
          startWith(''),
          map((value: string) =>
            this.projects()
              .filter((project: Project) => project.name.toLowerCase().includes(value?.toLowerCase() || ''))
              .map((project: Project) => project.name)
          )
        );
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load free resources';
        this.toastService.error(message);
        this.cd.markForCheck();
      },
    });
  }
}
