import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { DockerImageUploadType } from './docker-image-load.service';

/**
 * Same name pattern the server enforces on `POST /docker/images/import`
 * (gns3server/utils/images.py DOCKER_IMAGE_NAME_PATTERN): a 422 otherwise
 * answers with an unreadable validation dump.
 */
const DOCKER_IMAGE_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/:@-]*$/;

export interface DockerImageUploadDialogData {
  /** Seed for the imported-image name (e.g. the docker image of the template). */
  prefillImageName?: string;
}

export interface DockerImageUploadDialogResult {
  file: File;
  uploadType: DockerImageUploadType;
  /** Required for a rootfs import; ignored for a docker archive. */
  imageName?: string;
}

/**
 * Collects the file to upload and its kind, mirroring the pull dialog: the
 * dialog only gathers the input and closes with a typed result — the host
 * runs the upload so progress/error feedback stays on the page.
 */
@Component({
  selector: 'app-docker-image-upload-dialog',
  templateUrl: './docker-image-upload-dialog.component.html',
  styleUrl: './docker-image-upload-dialog.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatRadioModule],
})
export class DockerImageUploadDialogComponent {
  private dialogRef = inject(MatDialogRef<DockerImageUploadDialogComponent, DockerImageUploadDialogResult>);
  private data = inject(MAT_DIALOG_DATA) as DockerImageUploadDialogData;

  readonly file = signal<File | null>(null);
  readonly fileName = signal('');
  readonly uploadType = signal<DockerImageUploadType>('docker-archive');
  // MAT_DIALOG_DATA injects null when a caller opens the dialog without data.
  readonly imageName = signal(this.data?.prefillImageName?.trim() ?? '');
  readonly imageNameError = signal('');

  onFileSelected(event: Event): void {
    const fileInput = event.target as HTMLInputElement;
    const file = fileInput.files?.[0] ?? null;
    fileInput.value = '';
    this.file.set(file);
    this.fileName.set(file?.name ?? '');
  }

  onTypeChanged(type: DockerImageUploadType): void {
    this.uploadType.set(type);
    this.imageNameError.set('');
  }

  onImageNameInput(name: string): void {
    this.imageName.set(name);
    this.imageNameError.set('');
  }

  upload(): void {
    const file = this.file();
    if (!file) {
      return;
    }
    if (this.uploadType() === 'rootfs-image') {
      const name = this.imageName().trim();
      if (!name) {
        this.imageNameError.set('The image name is required (repo:tag, e.g. ceos:4.25.1F).');
        return;
      }
      if (!DOCKER_IMAGE_NAME_PATTERN.test(name)) {
        this.imageNameError.set('Allowed characters: letters, digits and . _ / : @ -');
        return;
      }
      this.dialogRef.close({ file, uploadType: 'rootfs-image', imageName: name });
      return;
    }
    this.dialogRef.close({ file, uploadType: 'docker-archive' });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
