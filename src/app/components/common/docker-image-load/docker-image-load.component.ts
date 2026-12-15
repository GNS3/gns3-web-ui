import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Controller } from '@models/controller';
import { DockerImageLoadService } from './docker-image-load.service';
import {
  DockerImageUploadDialogComponent,
  DockerImageUploadDialogData,
  DockerImageUploadDialogResult,
} from './docker-image-upload-dialog.component';

/**
 * "Upload image file" action with inline feedback: opens the shared upload
 * dialog (file, docker archive vs rootfs image kind, imported-image name)
 * and then uploads via `DockerImageLoadService`, showing byte progress
 * followed by the daemon's load/import phase.
 *
 * The service must be provided by the host component so the page can render
 * the same progress elsewhere (e.g. the Image Manager jobs row).
 */
@Component({
  selector: 'app-docker-image-load',
  templateUrl: './docker-image-load.component.html',
  styleUrl: './docker-image-load.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule],
})
export class DockerImageLoadComponent {
  private load = inject(DockerImageLoadService);
  private dialog = inject(MatDialog);

  /** Controller used for the upload request. */
  readonly controller = input.required<Controller>();
  /** Compute that should receive the image. */
  readonly computeId = input('local');
  /** Lets the parent disable the action (e.g. while another one is running). */
  readonly disabled = input(false);
  /**
   * Seed for the imported-image name (e.g. the docker image of the template
   * being created), handed to the upload dialog.
   */
  readonly imageNamePrefill = input('');
  /**
   * Button emphasis. `raised` matches toolbars whose actions are filled
   * primary buttons; `stroked` fits inline form rows.
   */
  readonly variant = input<'raised' | 'stroked'>('stroked');
  /** Emits the image name once the compute finished loading/importing it. */
  readonly imageLoaded = output<string>();

  readonly loadState = this.load.loadState;
  readonly loadProgress = this.load.loadProgress;
  readonly loadFileName = this.load.loadFileName;
  readonly isBusy = this.load.isBusy;
  readonly buttonLabel = this.load.buttonLabel;
  readonly progressLabel = this.load.progressLabel;

  constructor() {
    this.load.imageLoaded.subscribe((imageName) => this.imageLoaded.emit(imageName));
  }

  openUploadDialog(): void {
    if (this.disabled()) {
      return;
    }
    const dialogRef = this.dialog.open<
      DockerImageUploadDialogComponent,
      DockerImageUploadDialogData,
      DockerImageUploadDialogResult
    >(DockerImageUploadDialogComponent, {
      panelClass: ['base-dialog-panel', 'dialog-small-panel', 'docker-image-upload-dialog-panel'],
      autoFocus: 'input',
      data: { prefillImageName: this.imageNamePrefill() },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (!result || this.disabled()) {
        return;
      }
      this.load.start(this.controller(), this.computeId(), result.file, result.uploadType, result.imageName);
    });
  }

  cancel(): void {
    this.load.cancel();
  }
}
