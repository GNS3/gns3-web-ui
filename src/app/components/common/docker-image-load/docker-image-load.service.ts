import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { Subject, Subscription } from 'rxjs';
import { Controller } from '@models/controller';
import { DockerService } from '@services/docker.service';
import { ToasterService } from '@services/toaster.service';

export type DockerImageLoadState = 'idle' | 'uploading' | 'loading';
export type DockerImageUploadType = 'docker-archive' | 'rootfs-image';

/**
 * Upload state for a Docker image file, of one of two kinds chosen in the
 * upload dialog: a `docker save` archive (plain tar or gzip — loaded as-is,
 * the archive carries its own name) or a rootfs filesystem tarball (imported
 * under an explicit name, `docker import` semantics).
 *
 * The request streams bytes first (`uploading`, determinate progress) and then
 * waits for the blocking 204 while the compute's Docker daemon loads or
 * imports the image (`loading`, indeterminate). Cancelling aborts the XHR; the
 * server recovers on its own.
 *
 * Provide it per host component so a page and the shared dialog do not share
 * a single upload slot. The file, kind and name are collected by
 * `DockerImageUploadDialogComponent` and handed to `start()`.
 */
@Injectable()
export class DockerImageLoadService implements OnDestroy {
  private dockerService = inject(DockerService);
  private toasterService = inject(ToasterService);

  readonly loadState = signal<DockerImageLoadState>('idle');
  readonly loadProgress = signal(0);
  readonly loadFileName = signal('');
  /** Kind of the in-flight (or last) upload; drives the phase wording. */
  private readonly uploadType = signal<DockerImageUploadType>('docker-archive');

  readonly isBusy = computed(() => this.loadState() !== 'idle');
  readonly buttonLabel = computed(() => {
    switch (this.loadState()) {
      case 'uploading':
        return `Uploading ${this.loadProgress()}%`;
      case 'loading':
        return this.uploadType() === 'rootfs-image' ? 'Importing…' : 'Loading…';
      default:
        return 'Upload image file';
    }
  });
  readonly progressLabel = computed(() => {
    switch (this.loadState()) {
      case 'uploading':
        return `${this.loadProgress()}%`;
      case 'loading':
        return this.uploadType() === 'rootfs-image' ? 'Importing into Docker…' : 'Loading into Docker…';
      default:
        return '';
    }
  });

  /** Emits the archive name once the compute finished loading the image. */
  readonly imageLoaded = new Subject<string>();

  private subscription?: Subscription;

  start(
    controller: Controller,
    computeId: string,
    file: File,
    uploadType: DockerImageUploadType,
    imageName?: string
  ): void {
    if (!file || !controller || this.isBusy()) {
      return;
    }

    this.uploadType.set(uploadType);
    this.loadFileName.set(file.name);
    this.loadProgress.set(0);
    this.loadState.set('uploading');

    const name = imageName?.trim() ?? '';
    const request$ =
      uploadType === 'rootfs-image'
        ? this.dockerService.importImage(controller, computeId, file, name)
        : this.dockerService.loadImage(controller, computeId, file);

    this.subscription = request$.subscribe({
      next: (httpEvent) => {
        if (httpEvent.type === HttpEventType.UploadProgress) {
          const percent = httpEvent.total ? Math.round((100 * httpEvent.loaded) / httpEvent.total) : 0;
          this.loadProgress.set(percent);
          if (percent >= 100) {
            // All bytes transferred; the request stays open until docker load/import finishes.
            this.loadState.set('loading');
          }
        } else if (httpEvent.type === HttpEventType.Response) {
          const label = uploadType === 'rootfs-image' ? name : file.name;
          const verb = uploadType === 'rootfs-image' ? 'imported' : 'loaded';
          this.reset();
          this.toasterService.success(`Docker image '${label}' ${verb}`);
          this.imageLoaded.next(label);
        }
      },
      error: (err) => {
        this.reset();
        const message = err?.error?.message || err?.message || `Failed to upload Docker image '${file.name}'`;
        this.toasterService.error(message);
      },
    });
  }

  cancel(): void {
    // Unsubscribing aborts the underlying XHR; the server recovers on its own.
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    this.reset();
    this.toasterService.warning('Docker image upload cancelled');
  }

  private reset(): void {
    this.loadState.set('idle');
    this.loadProgress.set(0);
    this.loadFileName.set('');
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }
}
