import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Project, isDiscarded, isDistributedCopy, isFrozenTemplate } from '@models/project';
import { ProjectStatistics } from '@models/project-statistics';
import { MarkdownViewerComponent } from '../../../common/markdown-viewer/markdown-viewer.component';

/**
 * The read-only details content of a project: metadata rows (status, owner,
 * access, distribution state, discard state, server stats) and the README
 * description. Pure display — no services, no fetches; the host page owns
 * loading and passes the resolved values in.
 *
 * Shared by the projects page details panel and the discarded projects
 * view's details panel. The discard rows only render for a discarded
 * project, which the projects list can never contain — they exist for the
 * discarded view.
 */
@Component({
  selector: 'app-project-details-info',
  templateUrl: './project-details-info.component.html',
  styleUrl: './project-details-info.component.scss',
  standalone: true,
  imports: [CommonModule, MatIconModule, MarkdownViewerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailsInfoComponent {
  readonly project = input.required<Project>();
  /** Server stats (nodes/links/drawings/snapshots); null while loading. */
  readonly stats = input<ProjectStatistics | null>(null);
  /** Trimmed README content; empty hides the description row. */
  readonly description = input<string>('');

  protected readonly isFrozenTemplate = isFrozenTemplate;
  protected readonly isDiscarded = isDiscarded;
  protected readonly isProvidedByTeacher = isDistributedCopy;
}
