import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { ProjectStatistics } from '@models/project-statistics';
import { ProjectService } from '@services/project.service';
import { TopologyPreviewService } from '@services/topology-preview.service';
import { TopologyPreviewData } from '@services/gns3-file.mapper';
import { TopologyPreviewComponent } from '../topology-preview/topology-preview.component';
import {
  TopologyPreviewDialogComponent,
  TopologyPreviewDialogData,
} from '../topology-preview/topology-preview-dialog.component';
import { ProjectDetailsInfoComponent } from '../project-details-info/project-details-info.component';

export interface DiscardedProjectDetailsDialogData {
  controller: Controller;
  project: Project;
}

/**
 * Read-only details of a discarded project, shown as a focused dialog: the
 * static .gns3 topology preview, the metadata rows (including the discard
 * timestamp and reason) and the README description.
 *
 * A discarded project is parked read-only, but its read endpoints stay
 * available, so all three loads work exactly like on any closed project.
 * Restore/Delete stay in the caller's table row — nothing here can act on
 * the project.
 */
@Component({
  selector: 'app-discarded-project-details-dialog',
  templateUrl: './discarded-project-details-dialog.component.html',
  styleUrl: './discarded-project-details-dialog.component.scss',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    TopologyPreviewComponent,
    ProjectDetailsInfoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscardedProjectDetailsDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<DiscardedProjectDetailsDialogComponent>);
  readonly data = inject(MAT_DIALOG_DATA) as DiscardedProjectDetailsDialogData;

  readonly previewState = signal<'loading' | 'error' | 'empty' | 'ready'>('loading');
  readonly previewTopology = signal<TopologyPreviewData | null>(null);
  readonly stats = signal<ProjectStatistics | null>(null);
  readonly description = signal('');

  private readonly projectService = inject(ProjectService);
  private readonly topologyPreviewService = inject(TopologyPreviewService);
  private readonly dialog = inject(MatDialog);

  ngOnInit(): void {
    const { controller, project } = this.data;

    this.topologyPreviewService.load(controller, project).subscribe({
      next: (topology: TopologyPreviewData) => {
        this.previewTopology.set(topology);
        const empty = topology.nodes.length === 0 && topology.links.length === 0 && topology.drawings.length === 0;
        this.previewState.set(empty ? 'empty' : 'ready');
      },
      error: () => {
        this.previewState.set('error');
      },
    });

    this.projectService.getStatistics(controller, project.project_id).subscribe({
      next: (stats: ProjectStatistics) => this.stats.set(stats),
      error: () => {
        // Stats are not critical, silently ignore errors
        this.stats.set(null);
      },
    });

    this.projectService.getReadmeFile(controller, project.project_id).subscribe({
      next: (readme: string | null) => this.description.set(readme?.trim() || ''),
      error: () => {
        // A README is optional; an absent file should not affect the dialog.
        this.description.set('');
      },
    });
  }

  /** Enlarge the preview card into the shared 70%-viewport preview dialog. */
  enlargePreview(): void {
    const topology = this.previewTopology();
    if (!topology || this.previewState() !== 'ready') return;
    this.dialog.open(TopologyPreviewDialogComponent, {
      panelClass: ['base-dialog-panel', 'dialog-large-panel', 'topology-preview-dialog-panel'],
      data: {
        controller: this.data.controller,
        project: this.data.project,
        topology,
      } satisfies TopologyPreviewDialogData,
    });
  }
}
