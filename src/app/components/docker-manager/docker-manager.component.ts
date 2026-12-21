import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  model,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { DockerImageLoadService } from '@components/common/docker-image-load/docker-image-load.service';
import {
  DockerImageUploadDialogComponent,
  DockerImageUploadDialogData,
  DockerImageUploadDialogResult,
} from '@components/common/docker-image-load/docker-image-upload-dialog.component';
import { DockerImagePullDialogComponent } from '@components/image-manager/docker-image-pull-dialog/docker-image-pull-dialog.component';
import { DeleteAllImageFilesDialogComponent } from '@components/image-manager/deleteallfiles-dialog/deleteallfiles-dialog.component';
import { DockerImagePullService } from '@services/docker-image-pull.service';
import { Controller } from '@models/controller';
import { DockerImage } from '@models/docker/docker-image';
import { ImageTableRow } from '@components/image-manager/image-database-file';
import { ControllerService } from '@services/controller.service';
import { DockerService } from '@services/docker.service';
import { NotificationService } from '@services/notification.service';
import { ToasterService } from '@services/toaster.service';
import { Subscription } from 'rxjs';
import { HasPrivilegeDirective } from '@directives/has-privilege.directive';
import { TooltipIfTruncatedDirective } from '@directives/tooltip-if-truncated.directive';

type DockerSortDirection = 'asc' | 'desc' | '';

@Component({
  selector: 'app-docker-manager',
  templateUrl: './docker-manager.component.html',
  styleUrl: './docker-manager.component.scss',
  imports: [
    CommonModule,
    MatDialogModule,
    MatSortModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    HasPrivilegeDirective,
    TooltipIfTruncatedDirective,
  ],
  providers: [DockerImageLoadService, DockerImagePullService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DockerManagerComponent implements OnInit, OnDestroy {
  controller: Controller;
  controllerId: number;
  readonly searchText = model('');
  readonly sortActive = signal('filename');
  readonly sortDirection = signal<DockerSortDirection>('asc');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(25);
  /** Docker rows of the managed compute, refreshed from the daemon. */
  readonly rows = signal<ImageTableRow[]>([]);
  readonly selectedImage = signal<ImageTableRow | null>(null);
  /**
   * The image list requires Compute.Audit on the server; a Compute.Modify-only
   * user may open this page and act, but sees this note instead of the list.
   */
  readonly listForbidden = signal(false);
  /** Usage view: string sentinels, never null (mat-select clears null values). */
  readonly filterUsage = signal<'all' | 'used' | 'unused'>('all');
  /** Registry pull progress, fed by the global `docker.image.pull` stream. */
  readonly dockerPull = inject(DockerImagePullService);
  /** Tar upload state; the progress row lives under the toolbar row. */
  readonly dockerLoad = inject(DockerImageLoadService);
  readonly pageSizeOptions = [5, 10, 25, 50, 100];
  readonly displayedColumns = ['select', 'filename', 'usage', 'image_size', 'created_at', 'actions'];
  readonly dateTimeFormatShort = 'yyyy-MM-dd HH:mm';
  readonly dateTimeFormatFull = 'yyyy-MM-dd HH:mm:ss';

  /**
   * Docker images are per-compute. This page manages the local compute;
   * a compute picker is a future extension, not part of the split.
   */
  private readonly computeId = 'local';

  readonly filteredRows = computed(() => {
    const search = this.searchText().trim().toLowerCase();
    let rows = this.rows();

    if (search) {
      rows = rows.filter((row) =>
        [row.filename, row.dockerId].filter(Boolean).some((value) => String(value).toLowerCase().includes(search))
      );
    }

    const usage = this.filterUsage();
    if (usage !== 'all') {
      rows = rows.filter((row) => (usage === 'used' ? this.isImageInUse(row) : this.isImageUnused(row)));
    }

    const active = this.sortActive();
    const direction = this.sortDirection();
    if (!active || !direction) {
      return rows;
    }

    return [...rows].sort((left, right) => {
      const a = this.sortValue(left, active);
      const b = this.sortValue(right, active);
      const comparison =
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
      return comparison * (direction === 'asc' ? 1 : -1);
    });
  });

  readonly paginatedRows = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  /** Bulk-selection bookkeeping, same mechanism as the image manager. */
  selectedPaths = new Set<string>();
  /**
   * Bumped on every selection change. Checkbox bindings live inside Material
   * Table's throttled/OnPush view, so mutating a plain Set does not mark them
   * dirty in zoneless mode; reading this signal in the selection getters makes
   * the header and row checkboxes update.
   */
  private readonly selectionVersion = signal(0);
  private lastSelectedKey: string | null = null;

  private dockerLoadSubscription?: Subscription;
  private dockerPullSubscription?: Subscription;
  private dockerDeletedSubscription?: Subscription;
  private destroyed = false;

  private dockerService = inject(DockerService);
  private notificationService = inject(NotificationService);
  private route = inject(ActivatedRoute);
  private controllerService = inject(ControllerService);
  private dialog = inject(MatDialog);
  private toasterService = inject(ToasterService);
  private cd = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.controllerId = parseInt(this.route.snapshot.paramMap.get('controller_id'), 10);

    // Refresh the table when a tar archive finished loading on the compute.
    this.dockerLoadSubscription = this.dockerLoad.imageLoaded.subscribe(() => this.getImages());
    // Refresh after a registry pull completes.
    this.dockerPullSubscription = this.dockerPull.completed.subscribe(() => this.getImages());
    // Another client (or session) may delete an image; the server announces
    // it on the global stream so every open Docker Manager stays in sync.
    this.dockerDeletedSubscription = this.notificationService.dockerImageDeletedEmitter.subscribe((notification) => {
      const computeId = notification?.event?.compute_id;
      if (!computeId || computeId === this.computeId) {
        this.getImages();
      }
    });

    this.controllerService.get(this.controllerId).then(
      (controller: Controller) => {
        if (this.destroyed) return;
        this.controller = controller;
        if (controller.authToken) {
          this.getImages();
        }
      },
      (err) => {
        if (this.destroyed) return;
        const message = err.error?.message || err.message || 'Failed to load controller';
        this.toasterService.error(message);
        this.cd.markForCheck();
      }
    );
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.dockerLoadSubscription?.unsubscribe();
    this.dockerPullSubscription?.unsubscribe();
    this.dockerDeletedSubscription?.unsubscribe();
  }

  /** List the Docker images present on the managed compute's daemon. */
  getImages(): void {
    if (!this.controller) return;
    this.dockerService.getImagesForCompute(this.controller, this.computeId).subscribe({
      next: (images) => {
        this.listForbidden.set(false);
        this.rows.set(this.toRows(images || []));
        this.removeInvalidSelections();
        this.cd.markForCheck();
      },
      error: (err) => {
        // HttpController rewrites failures to ControllerError; the status
        // stays on originalError. The list needs Compute.Audit: a
        // Compute.Modify-only user can still pull/load/delete, so show a
        // permission note instead of a bare empty state.
        const status = err?.originalError?.status ?? err?.status;
        this.listForbidden.set(status === 403);
        this.rows.set([]);
        this.removeInvalidSelections();
        this.cd.markForCheck();
      },
    });
  }

  private toRows(images: DockerImage[]): ImageTableRow[] {
    return images.map((image) => ({
      rowType: 'docker' as const,
      filename: image.image,
      image_type: 'docker',
      image_size: image.size,
      created_at: image.created != null ? new Date(Number(image.created) * 1000).toISOString() : undefined,
      availability: 'available',
      dockerImage: image.image,
      dockerId: image.id,
      templates_count: image.templates_count,
      containers_count: image.containers_count,
    }));
  }

  /** Ask for an image reference and pull it onto the local compute. */
  openPullDockerImageDialog(): void {
    const dialogRef = this.dialog.open(DockerImagePullDialogComponent, {
      panelClass: ['base-dialog-panel', 'dialog-small-panel', 'docker-image-pull-dialog-panel'],
      autoFocus: 'input',
    });
    dialogRef.afterClosed().subscribe((image: string | undefined) => {
      const name = image?.trim();
      if (!name || !this.controller) return;
      this.dockerPull.start(this.controller, name, this.computeId);
    });
  }

  /** Start a tar upload from the toolbar's hidden file input. */
  openDockerUploadDialog(): void {
    if (!this.controller) return;
    const dialogRef = this.dialog.open<
      DockerImageUploadDialogComponent,
      DockerImageUploadDialogData,
      DockerImageUploadDialogResult
    >(DockerImageUploadDialogComponent, {
      panelClass: ['base-dialog-panel', 'dialog-small-panel', 'docker-image-upload-dialog-panel'],
      autoFocus: 'input',
      data: {},
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (!result || !this.controller) return;
      this.dockerLoad.start(this.controller, this.computeId, result.file, result.uploadType, result.imageName);
    });
  }

  onUsageFilterChange(value: string): void {
    this.filterUsage.set(value as 'all' | 'used' | 'unused');
    this.unChecked();
    this.resetPage();
  }

  /**
   * Usage fields exist only on servers that report them (3.1+). Absent fields
   * mean usage is unknown: such rows must never look prunable, so they match
   * neither the "in use" badge nor the "unused" filter.
   */
  hasUsageData(row: ImageTableRow): boolean {
    return row.templates_count != null || row.containers_count != null;
  }

  isImageInUse(row: ImageTableRow): boolean {
    return this.hasUsageData(row) && ((row.templates_count || 0) > 0 || (row.containers_count || 0) > 0);
  }

  isImageUnused(row: ImageTableRow): boolean {
    return this.hasUsageData(row) && !(row.templates_count || 0) && !(row.containers_count || 0);
  }

  /** One-line usage summary for the row tooltip and the details panel. */
  usageSummary(row: ImageTableRow): string {
    const templates = row.templates_count || 0;
    const containers = row.containers_count || 0;
    if (!templates && !containers) {
      return 'Not used by any Docker template or container';
    }
    const parts = [`Used by ${templates} ${templates === 1 ? 'template' : 'templates'}`];
    if (containers) {
      parts.push(`${containers} ${containers === 1 ? 'container' : 'containers'}`);
    }
    return parts.join(' · ');
  }

  /** Short cell label; "—" when the server does not report usage. */
  usageLabel(row: ImageTableRow): string {
    if (this.isImageInUse(row)) {
      return 'In use';
    }
    if (this.isImageUnused(row)) {
      return 'Unused';
    }
    return '—';
  }

  /** Remove a Docker image from the local daemon, offering force on a 409. */
  deleteDockerImage(row: ImageTableRow): void {
    const image = row?.dockerImage;
    if (!image || !this.controller) return;

    // Proactive hints from the read-time usage counts; the 409 force flow
    // stays as the backstop when the counts have gone stale.
    const notes: string[] = [];
    const templates = row.templates_count || 0;
    const containers = row.containers_count || 0;
    if (templates > 0) {
      notes.push(
        `Referenced by ${templates} Docker ${templates === 1 ? 'template' : 'templates'}. ` +
          'Deleting the image does not delete the templates, but nodes created from them cannot start.'
      );
    }
    if (containers > 0) {
      notes.push(`${containers} ${containers === 1 ? 'container' : 'containers'} on this compute use this image.`);
    }

    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'confirmation-danger-panel', 'dialog-small-panel'],
      autoFocus: '.cancel-button',
      data: {
        title: 'Delete Docker image?',
        message: `"${image}" will be removed from the local server and from the other computes connected to this controller. An offline compute applies the deletion when it reconnects.`,
        note: notes.length ? notes.join(' ') : 'Containers using this image are not deleted.',
        confirmButtonText: 'Delete image',
        tone: 'danger',
      },
    });

    dialogRef.afterClosed().subscribe((result: boolean) => {
      if (!result) {
        return;
      }
      this.removeDockerImage(image, false);
    });
  }

  /**
   * Delete a Docker image. A 409 carries a structured `code` identifying the
   * conflict; each code is confirmed at most once, so forcing past template
   * references can still surface the running-container conflict, but a code
   * repeating after its confirmation is reported instead of looping.
   */
  private removeDockerImage(image: string, force: boolean, confirmedCode?: string): void {
    this.dockerService.deleteImage(this.controller, this.computeId, image, force).subscribe({
      next: () => {
        if (this.selectedImage()?.dockerImage === image) {
          this.closeDetails();
        }
        this.getImages();
        this.toasterService.success(`Docker image '${image}' deleted`);
        this.cd.markForCheck();
      },
      error: (err) => {
        // HttpController rewrites failures to ControllerError; the parsed
        // response body ({message, code, details}) stays on
        // `originalError.error`.
        const body = err?.originalError?.error ?? err?.error;
        const status = err?.originalError?.status ?? err?.status;
        const code = body?.code;
        if (status === 409 && code && code !== confirmedCode) {
          this.confirmForceRemoveDockerImage(image, code, body, err?.message);
          return;
        }
        const message = err?.message || body?.message || `Failed to delete Docker image '${image}'`;
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }

  private confirmForceRemoveDockerImage(image: string, code: string, body: any, fallbackMessage?: string): void {
    const isTemplateConflict = code === 'image_referenced_by_templates';
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'confirmation-warning-panel', 'dialog-small-panel'],
      autoFocus: '.cancel-button',
      data: isTemplateConflict
        ? {
            title: 'Image is used by templates',
            message: `"${image}" is referenced by templates. Nodes created from these templates cannot start once the image is deleted.`,
            details: body?.details?.referenced_by_templates?.length
              ? body.details.referenced_by_templates
              : undefined,
            note: 'Deleting the image does not delete the templates.',
            confirmButtonText: 'Delete anyway',
            tone: 'warning',
          }
        : {
            title: 'Image is in use',
            // compute_conflict messages are already human readable (node + project).
            message: body?.message || fallbackMessage || `"${image}" is still in use.`,
            note: 'Force removal may break the node that uses this image.',
            confirmButtonText: 'Force remove',
            tone: 'warning',
          },
    });

    dialogRef.afterClosed().subscribe((result: boolean) => {
      if (!result) {
        return;
      }
      this.removeDockerImage(image, true, code);
    });
  }

  deleteAllFiles(): void {
    const images = this.getSelectedRows();
    const confirmationRef = this.dialog.open(ConfirmationDialogComponent, {
      panelClass: ['base-confirmation-dialog-panel', 'confirmation-danger-panel', 'dialog-small-panel'],
      autoFocus: '.cancel-button',
      data: {
        title: 'Delete selected Docker images?',
        message: `${images.length} selected ${images.length === 1 ? 'image' : 'images'} will be permanently deleted.`,
        details: images.map((image) => image.filename),
        note: 'Deleting a Docker image removes it from every compute connected to this controller. Images used by templates or running containers will be reported and kept.',
        confirmButtonText: images.length === 1 ? 'Delete image' : 'Delete images',
        tone: 'danger',
      },
    });

    confirmationRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) {
        return;
      }
      this.openImageDeletionProgress(images);
    });
  }

  private openImageDeletionProgress(images: ImageTableRow[]): void {
    const dialogRef = this.dialog.open(DeleteAllImageFilesDialogComponent, {
      panelClass: [
        'base-confirmation-dialog-panel',
        'confirmation-danger-panel',
        'delete-all-images-dialog-panel',
        'dialog-small-panel',
      ],
      autoFocus: false,
      disableClose: true,
      data: {
        controller: this.controller,
        computeId: this.computeId,
        deleteFilesPaths: images,
        autoStart: true,
      },
    });

    dialogRef.afterClosed().subscribe((allFilesDeleted: boolean) => {
      this.unChecked();
      this.getImages();
      if (allFilesDeleted) {
        this.toasterService.success('All images deleted');
      }
    });
  }

  onPageEvent(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  onSearchChange(value: string): void {
    this.searchText.set(value);
    this.unChecked();
    this.resetPage();
  }

  onSortChange(sort: Sort): void {
    this.sortActive.set(sort.active || 'filename');
    this.sortDirection.set(sort.direction);
    this.resetPage();
  }

  /** Sort picker: change the key, keep the current direction. */
  onSortByChange(value: string): void {
    this.sortActive.set(value);
    if (!this.sortDirection()) {
      this.sortDirection.set('asc');
    }
    this.resetPage();
  }

  selectImage(row: ImageTableRow): void {
    this.selectedImage.set(row);
  }

  closeDetails(): void {
    this.selectedImage.set(null);
  }

  isDetailsRow(row: ImageTableRow): boolean {
    const selected = this.selectedImage();
    return !!selected && this.rowKey(selected) === this.rowKey(row);
  }

  isRowSelected(row: ImageTableRow): boolean {
    this.selectionVersion();
    const key = this.rowKey(row);
    return !!key && this.selectedPaths.has(key);
  }

  isAllSelected(): boolean {
    this.selectionVersion();
    const keys = this.getSelectableKeys();
    const numSelected = Array.from(this.selectedPaths).filter((key) => keys.has(key)).length;
    return keys.size > 0 && numSelected === keys.size;
  }

  selectAllImages(): void {
    this.isAllSelected() ? this.unChecked() : this.allChecked();
  }

  hasSelection(): boolean {
    this.selectionVersion();
    return this.selectedPaths.size > 0;
  }

  selectedCount(): number {
    this.selectionVersion();
    return this.selectedPaths.size;
  }

  onRowCheckboxClick(event: MouseEvent, row: ImageTableRow): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleRowSelection(row, !this.isRowSelected(row));
    this.lastSelectedKey = this.rowKey(row) || null;
  }

  trackByRow(index: number, row: ImageTableRow): string {
    // MatTable calls the trackBy function detached from the component, so this
    // method must not rely on `this`. Inline the row key here.
    return row?.dockerImage || row?.dockerId || `${row?.filename}-${index}`;
  }

  formatImageSize(row: ImageTableRow): string {
    if (row.image_size == null) {
      return '—';
    }
    const size = Number(row.image_size);
    if (!size) {
      return '0 MB';
    }
    return `${(size / 1_000_000).toFixed(2)} MB`;
  }

  private resetPage(): void {
    this.pageIndex.set(0);
  }

  private sortValue(row: ImageTableRow, active: string): string | number {
    if (active === 'image_size') {
      return Number(row.image_size || 0);
    }
    if (active === 'created_at') {
      const value = row.created_at;
      return value ? new Date(value).getTime() : 0;
    }
    return String(row[active as keyof ImageTableRow] || '').toLowerCase();
  }

  private rowKey(row: ImageTableRow): string {
    return row.dockerImage || row.dockerId || '';
  }

  private getSelectableKeys(): Set<string> {
    return new Set(this.rows().map((row) => this.rowKey(row)).filter((key): key is string => !!key));
  }

  private unChecked(): void {
    this.selectedPaths.clear();
    this.lastSelectedKey = null;
    this.touchSelection();
  }

  private allChecked(): void {
    this.rows().forEach((row) => {
      const key = this.rowKey(row);
      if (key) {
        this.selectedPaths.add(key);
      }
    });
    this.touchSelection();
  }

  private touchSelection(): void {
    this.selectionVersion.update((version) => version + 1);
  }

  private toggleRowSelection(row: ImageTableRow, shouldSelect: boolean): void {
    const key = this.rowKey(row);
    if (!key) {
      return;
    }
    if (shouldSelect) {
      this.selectedPaths.add(key);
    } else {
      this.selectedPaths.delete(key);
    }
    this.lastSelectedKey = key;
    this.touchSelection();
  }

  private getSelectedRows(): ImageTableRow[] {
    return this.rows().filter((row) => {
      const key = this.rowKey(row);
      return !!key && this.selectedPaths.has(key);
    });
  }

  private removeInvalidSelections(): void {
    const validKeys = this.getSelectableKeys();
    let changed = false;
    Array.from(this.selectedPaths).forEach((key) => {
      if (!validKeys.has(key)) {
        this.selectedPaths.delete(key);
        changed = true;
      }
    });
    if (changed) {
      this.touchSelection();
    }
    if (this.lastSelectedKey && !validKeys.has(this.lastSelectedKey)) {
      this.lastSelectedKey = null;
    }
  }
}
