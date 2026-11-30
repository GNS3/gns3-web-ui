import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnInit,
  inject,
  model,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Project } from '@models/project';
import { Controller } from '@models/controller';
import { ResourcePool } from '@models/resourcePools/ResourcePool';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { ResourcePoolsService } from '@services/resource-pools.service';
import { PermissionService } from '@services/permission.service';

@Component({
  standalone: true,
  selector: 'app-choose-name-dialog',
  templateUrl: './choose-name-dialog.component.html',
  styleUrls: ['./choose-name-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatProgressSpinnerModule,
  ],
})
export class ChooseNameDialogComponent implements OnInit {
  public dialogRef = inject(MatDialogRef<ChooseNameDialogComponent>);
  private projectService = inject(ProjectService);
  private toasterService = inject(ToasterService);
  private resourcePoolsService = inject(ResourcePoolsService);
  private permissionService = inject(PermissionService);
  private cd = inject(ChangeDetectorRef);

  @Input() controller: Controller;
  @Input() project: Project;
  readonly name = model('');
  readonly isSaving = signal(false);
  readonly selectedPoolId = model<string>('inherit');
  readonly resourcePools = signal<ResourcePool[]>([]);

  ngOnInit() {
    this.name.set(this.project.name);
    this.loadResourcePools();
    this.cd.markForCheck();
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

  onCloseClick() {
    this.dialogRef.close();
  }

  onSaveClick() {
    if (this.isSaving()) {
      return;
    }
    this.isSaving.set(true);
    const targetPoolId = this.selectedPoolId() === 'inherit' ? undefined : this.selectedPoolId();
    this.projectService.duplicate(this.controller, this.project.project_id, this.name(), targetPoolId).subscribe({
      next: () => {
        this.toasterService.success(`Project duplicated as "${this.name()}".`);
        this.dialogRef.close();
      },
      error: (err) => {
        this.isSaving.set(false);
        const message = err.error?.message || err.message || 'Failed to duplicate project';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }
}
