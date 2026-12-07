import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { ProjectService } from '@services/project.service';
import { NotificationService, ProjectNotification } from '@services/notification.service';
import { PermissionService } from '@services/permission.service';
import { ToasterService } from '@services/toaster.service';
import { HasPrivilegeDirective } from '@directives/has-privilege.directive';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import {
  ConfirmationDeleteAllProjectsComponent,
  DeleteAllProjectsDialogData,
} from '../confirmation-delete-all-projects/confirmation-delete-all-projects.component';
import {
  DiscardedProjectDetailsDialogComponent,
  DiscardedProjectDetailsDialogData,
} from '../discarded-project-details-dialog/discarded-project-details-dialog.component';

/**
 * The discarded projects view: everything the discard-first delete workflow
 * parks here instead of destroying. Restore brings a project back to the
 * regular list; Delete purges it for real — the only destructive action in
 * the UI.
 *
 * The list is not owner-only: a shared project discarded by its owner also
 * shows up for its recipients (the server includes every project the user
 * has an ACE on). Restore/Delete are owner-or-superadmin server-side, so
 * the row actions render only for the owner; other rows are read-only.
 * "Delete my discarded projects" therefore only covers owned entries.
 */
@Component({
  selector: 'app-discarded-projects',
  templateUrl: './discarded-projects.component.html',
  styleUrl: './discarded-projects.component.scss',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatTableModule,
    MatTooltipModule,
    HasPrivilegeDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscardedProjectsComponent implements OnInit {
  controller: Controller;
  displayedColumns = ['name', 'created_by', 'discarded_at', 'discard_reason', 'details', 'actions'];

  private readonly _projects = signal<Project[]>([]);
  readonly tableDataSource = new MatTableDataSource<Project>([]);

  /** Entries the signed-in user created; the bulk delete covers only these. */
  readonly ownedEntries = computed(() =>
    this._projects().filter((project) => project.created_by === this.permissionService.username()),
  );

  private readonly paginator = viewChild(MatPaginator);

  /** Keep tableDataSource.data in sync with the list */
  private _syncTableData = effect(() => {
    this.tableDataSource.data = this._projects();
  });

  private _connectPaginator = effect(() => {
    const paginator = this.paginator();
    if (paginator) {
      this.tableDataSource.paginator = paginator;
    }
  });

  // ── Dependencies ─────────────────────────────────────────────
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private projectService = inject(ProjectService);
  private notificationService = inject(NotificationService);
  private dialog = inject(MatDialog);
  private toasterService = inject(ToasterService);
  private permissionService = inject(PermissionService);
  private cd = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.controller = this.route.snapshot.data['controller'];
    if (!this.controller) {
      this.router.navigate(['/controllers']);
      return;
    }
    this.load();

    const notificationSubscription = this.notificationService.projectNotificationEmitter.subscribe(
      (notification: ProjectNotification) => this.onProjectNotification(notification),
    );
    this.destroyRef.onDestroy(() => notificationSubscription.unsubscribe());
  }

  load(): void {
    this.projectService.list(this.controller, true).subscribe({
      next: (projects) => {
        // Newest discards first.
        projects.sort((a, b) => (b.discarded_at ?? '').localeCompare(a.discarded_at ?? ''));
        this._projects.set(projects);
        this.cd.markForCheck();
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load discarded projects';
        this.toasterService.error(message);
      },
    });
  }

  isOwner(project: Project): boolean {
    return this.permissionService.isSuperadmin() || project.created_by === this.permissionService.username();
  }

  backToProjects(): void {
    this.router.navigate(['/controller', this.controller.id, 'projects']);
  }

  /**
   * Open the read-only details dialog: topology preview, metadata (with the
   * discard timestamp and reason), stats and README. All three reads stay
   * available while a project is parked, so the dialog loads exactly like
   * the projects page panel does for a closed project.
   */
  viewDetails(project: Project): void {
    this.dialog.open(DiscardedProjectDetailsDialogComponent, {
      panelClass: ['base-dialog-panel', 'dialog-extra-large-panel'],
      autoFocus: '.cancel-button, .mat-mdc-dialog-close',
      data: { controller: this.controller, project } satisfies DiscardedProjectDetailsDialogData,
    });
  }

  restore(project: Project): void {
    this.projectService.restore(this.controller, project.project_id).subscribe({
      next: () => {
        this.toasterService.success(`Project "${project.name}" restored.`);
        this.remove(project.project_id);
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to restore project';
        this.toasterService.error(message);
      },
    });
  }

  deleteProject(project: Project): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'dialog-small-panel', 'confirmation-danger-panel'],
      autoFocus: '.cancel-button',
      data: {
        title: 'Delete project permanently?',
        message: `"${project.name}" and its project files will be permanently deleted.`,
        note: 'This action cannot be undone.',
        confirmButtonText: 'Delete project',
        tone: 'danger',
      },
    });
    dialogRef.afterClosed().subscribe((result: boolean) => {
      if (!result) {
        return;
      }
      this.projectService.delete(this.controller, project.project_id).subscribe({
        next: () => {
          this.toasterService.success(`Project "${project.name}" deleted.`);
          this.remove(project.project_id);
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to delete project';
          this.toasterService.error(message);
        },
      });
    });
  }

  /** Permanently delete every discarded project the user owns. */
  deleteOwnedEntries(): void {
    const owned = this.ownedEntries();
    if (owned.length === 0) {
      return;
    }
    const confirmationRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'confirmation-danger-panel', 'dialog-small-panel'],
      autoFocus: '.cancel-button',
      data: {
        title: 'Delete discarded projects?',
        message: `${owned.length} discarded ${owned.length === 1 ? 'project' : 'projects'} will be permanently deleted.`,
        details: owned.map((project) => project.name || project.project_id),
        note: 'This action cannot be undone.',
        confirmButtonText: owned.length === 1 ? 'Delete project' : 'Delete projects',
        tone: 'danger',
      },
    });

    confirmationRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) {
        return;
      }
      const dialogRef = this.dialog.open(ConfirmationDeleteAllProjectsComponent, {
        panelClass: [
          'base-confirmation-dialog-panel',
          'confirmation-danger-panel',
          'delete-all-projects-dialog-panel',
          'dialog-small-panel',
        ],
        autoFocus: false,
        disableClose: true,
        data: {
          controller: this.controller,
          deleteFilesPaths: owned,
          autoStart: true,
          operation: 'delete',
        } satisfies DeleteAllProjectsDialogData,
      });

      dialogRef.afterClosed().subscribe((allDeleted: boolean) => {
        if (allDeleted) {
          this.toasterService.success('All discarded projects deleted');
        }
        this.load();
      });
    });
  }

  // ── Live updates ─────────────────────────────────────────────
  /**
   * Mirror of the projects page: a discard adds the entry here, a restore
   * or a real delete removes it. Only these three events can touch a
   * discarded project — everything else answers 409 server-side.
   */
  private onProjectNotification(notification: ProjectNotification): void {
    const event = notification.event;
    this._projects.update((projects) => {
      const index = projects.findIndex((p) => p.project_id === event.project_id);
      switch (notification.action) {
        case 'project.discarded':
          if (index === -1) return [event, ...projects];
          break;
        case 'project.restored':
        case 'project.deleted':
          if (index >= 0) {
            const list = [...projects];
            list.splice(index, 1);
            return list;
          }
          break;
      }
      return projects;
    });
  }

  private remove(projectId: string): void {
    this._projects.update((projects) => projects.filter((project) => project.project_id !== projectId));
  }
}
