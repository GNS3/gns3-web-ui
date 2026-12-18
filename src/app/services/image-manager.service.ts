import { Injectable } from '@angular/core';
import { Controller } from '@models/controller';
import { HttpController } from './http-controller.service';
import { Observable } from 'rxjs';
import {
  Image,
  ImageSyncJob,
  ImageCompatibility,
  ImageCompatibilityCatalog,
  ImagePrunePreview,
  ImagePruneResult,
} from '@models/images';
import { environment } from 'environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ImageManagerService {
  constructor(private httpController: HttpController) {}

  getImages(controller: Controller) {
    return this.httpController.get<Image[]>(controller, '/images') as Observable<Image[]>;
  }

  syncImages(controller: Controller, forceChecksum = false, dryRun = false): Observable<ImageSyncJob> {
    return this.httpController.post<ImageSyncJob>(controller, '/images/sync', {
      force_checksum: forceChecksum,
      dry_run: dryRun,
    });
  }

  getSyncJob(controller: Controller, jobId: string): Observable<ImageSyncJob> {
    return this.httpController.get<ImageSyncJob>(controller, `/images/sync/jobs/${encodeURIComponent(jobId)}`);
  }

  getCompatibilityCatalog(controller: Controller): Observable<ImageCompatibilityCatalog> {
    return this.httpController.get<ImageCompatibilityCatalog>(controller, '/images/compatibility/catalog');
  }

  checkCompatibility(controller: Controller, checksums: string[]): Observable<ImageCompatibility[]> {
    return this.httpController.post<ImageCompatibility[]>(controller, '/images/compatibility', { checksums });
  }

  private encodePath(path: string): string {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  getImagePath(controller: Controller, install_appliance: boolean, image_path: string, subdirectory = ''): string {
    const encodedPath = this.encodePath(image_path);
    const folder = subdirectory ? `&subdirectory=${encodeURIComponent(subdirectory)}` : '';
    return `${controller.protocol}//${controller.host}:${controller.port}/${environment.current_version}/images/upload/${encodedPath}?install_appliances=${install_appliance}${folder}`;
  }

  uploadedImage(controller: Controller, install_appliance, image_path, file) {
    return this.httpController.post<Image[]>(
      controller,
      `/images/upload/${this.encodePath(image_path)}?install_appliances=${install_appliance}`,
      file
    ) as Observable<Image[]>;
  }

  deleteFile(controller: Controller, image_path) {
    return this.httpController.delete<Image[]>(controller, `/images/${this.encodePath(image_path)}`) as Observable<Image[]>;
  }

  /**
   * Step 1 of the two-step prune: mint the candidate list and the single-use
   * token that bound to it. Required before any deletion can happen.
   */
  previewPrune(controller: Controller): Observable<ImagePrunePreview> {
    return this.httpController.post<ImagePrunePreview>(controller, '/images/prune/preview', {});
  }

  /**
   * Step 2: execute the prune with the token from `previewPrune`. A 409 means
   * the token expired, was already used or the candidate list changed; the
   * caller must preview again.
   */
  pruneImages(controller: Controller, pruneToken: string): Observable<ImagePruneResult> {
    return this.httpController.delete<ImagePruneResult>(controller, '/images/prune', undefined, {
      prune_token: pruneToken,
    });
  }

  installImages(controller: Controller) {
    return this.httpController.post(controller, '/images/install', {});
  }
}
