import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  EventEmitter,
  Output,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Controller } from '@models/controller';
import { Project } from '@models/project';
import { MarkerDefinitionMap } from '@models/marker';
import { HasProjectPrivilegeDirective } from '@directives/has-project-privilege.directive';
import { MarkerRegistryService } from '@services/marker-registry.service';
import { MarkerService } from '@services/marker.service';
import { ToasterService } from '@services/toaster.service';

/** Inherited markers are keyed `global-{definitionName}` on the link. */
const INHERITED_PREFIX = 'global-';

@Component({
  selector: 'app-marker-legend',
  standalone: true,
  templateUrl: './marker-legend.component.html',
  styleUrl: './marker-legend.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MatTooltipModule,
    MatIconModule,
    MatButtonModule,
    MatSlideToggleModule,
    HasProjectPrivilegeDirective,
  ],
})
export class MarkerLegendComponent {
  private readonly registry = inject(MarkerRegistryService);
  private readonly markerService = inject(MarkerService);
  private readonly toasterService = inject(ToasterService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @Output() openMarkerManager = new EventEmitter<void>();

  readonly controller = input<Controller>();
  readonly project = input<Project>();

  /** Project marker definitions by name — the authority for a rule's `paused` state. */
  private readonly definitions = signal<MarkerDefinitionMap>({});
  /** The project id definitions were loaded for (guards duplicate loads on CD reruns). */
  private loadedProjectId: string | null = null;
  /** Definition names with a pause/resume request in flight — guards double clicks. */
  private readonly toggling = signal<Set<string>>(new Set());

  constructor() {
    effect(() => {
      const controller = this.controller();
      const project = this.project();
      const projectId = project?.project_id;
      if (!controller || !projectId || projectId === this.loadedProjectId) return;
      this.loadedProjectId = projectId;
      this.loadDefinitions(controller, projectId);
    });
  }

  /** Display entries (deduplicated by name, one per unique marker), joined with the
   *  definition list: `definitionName` is set for inherited (`global-*`) markers whose
   *  definition exists — only those rows get the pause/resume toggle. Private markers
   *  (no definition behind them) keep `definitionName: null`. */
  readonly entries = computed(() => {
    const defs = this.definitions();
    const seen = new Map<
      string,
      { bpf: string; color: string | undefined; definitionName: string | null; paused: boolean }
    >();
    for (const entry of this.registry.entries()) {
      if (seen.has(entry.name)) {
        continue;
      }
      const definitionName = entry.name.startsWith(INHERITED_PREFIX)
        ? entry.name.slice(INHERITED_PREFIX.length)
        : null;
      const paused = definitionName !== null && !!defs[definitionName]?.paused;
      seen.set(entry.name, { bpf: entry.bpf, color: entry.color, definitionName, paused });
    }
    return [...seen.entries()].map(([name, info]) => ({ name, ...info }));
  });

  isToggling(definitionName: string): boolean {
    return this.toggling().has(definitionName);
  }

  /** Pause/resume the rule's definition — the server disables/re-enables every inherited
   *  copy in one shot (same call as the marker manager's per-definition toggle). */
  toggle(entry: { definitionName: string | null; paused: boolean }): void {
    const name = entry.definitionName;
    const controller = this.controller();
    const projectId = this.project()?.project_id;
    if (!name || !controller || !projectId || this.isToggling(name)) return;
    const wantPaused = !entry.paused;
    this.markToggling(name, true);
    const req$ = wantPaused
      ? this.markerService.pauseDefinition(controller, projectId, name)
      : this.markerService.resumeDefinition(controller, projectId, name);
    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.markToggling(name, false);
        // 204 confirms the flip — patch locally instead of re-fetching the list.
        this.definitions.update((defs) => ({ ...defs, [name]: { ...defs[name], paused: wantPaused } }));
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.markToggling(name, false);
        const message =
          err.error?.message ||
          err.message ||
          (wantPaused ? 'Failed to pause marker rule' : 'Failed to resume marker rule');
        this.toasterService.error(message);
        this.cdr.markForCheck();
      },
    });
  }

  onClick(): void {
    this.openMarkerManager.emit();
  }

  private loadDefinitions(controller: Controller, projectId: string): void {
    this.markerService
      .listDefinitions(controller, projectId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (defs) => {
          this.definitions.set(defs ?? {});
          this.cdr.markForCheck();
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to load marker definitions';
          this.toasterService.error(message);
          this.cdr.markForCheck();
        },
      });
  }

  private markToggling(name: string, on: boolean): void {
    this.toggling.update((current) => {
      const next = new Set(current);
      if (on) {
        next.add(name);
      } else {
        next.delete(name);
      }
      return next;
    });
    this.cdr.markForCheck();
  }
}
