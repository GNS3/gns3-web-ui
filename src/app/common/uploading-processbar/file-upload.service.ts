import { Injectable, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Controller } from '@models/controller';
import { ToasterService } from '@services/toaster.service';
import { FileUploader } from 'ng2-file-upload';
import { UploadServiceService } from './upload-service.service';
import { UploadingProcessbarComponent } from './uploading-processbar.component';

export interface FileUploadHandlers {
  onSuccess: (response: string) => void;
  onError: (message: string, status: number) => void;
  onProgress?: (percent: number) => void;
  onCancel?: () => void;
}

/**
 * Upload one file. Every upload gets its own FileUploader, because a shared
 * queue keeps earlier files and can send one of them instead.
 */
export function startFileUpload(
  file: File,
  url: string,
  controller: Controller,
  handlers: FileUploadHandlers,
  disableMultipart = true,
): FileUploader {
  const uploader = new FileUploader({
    url,
    disableMultipart,
    headers: [{ name: 'Authorization', value: `Bearer ${controller.authToken}` }],
  });
  uploader.onAfterAddingFile = (item) => {
    item.withCredentials = false;
  };
  uploader.onProgressItem = (_item, percent) => handlers.onProgress?.(percent);
  uploader.onSuccessItem = (_item, response) => handlers.onSuccess(response);
  uploader.onErrorItem = (_item, response, status) => handlers.onError(errorMessage(response), status);
  uploader.onCancelItem = () => handlers.onCancel?.();
  uploader.addToQueue([file]);
  uploader.uploadItem(uploader.queue[0]);
  return uploader;
}

function errorMessage(response: string): string {
  try {
    return JSON.parse(response).message || 'Upload failed';
  } catch {
    // no JSON answer, e.g. the connection was lost
    return 'Upload failed';
  }
}

/** Upload with the progress bar and its Cancel button. Provide it in the component that uses it. */
@Injectable()
export class FileUploadService {
  private uploadServiceService = inject(UploadServiceService);
  private snackBar = inject(MatSnackBar);
  private toasterService = inject(ToasterService);
  private uploader?: FileUploader;

  /** True once the server has accepted the last chosen file. */
  readonly uploaded = signal(false);

  uploadImage(file: File, url: string, controller: Controller, onSuccess: () => void): void {
    this.upload(file, url, controller, 'Image', {
      onSuccess: () => {
        onSuccess();
        this.toasterService.success('Image uploaded');
      },
      onError: (message) => this.toasterService.error('An error occurred: ' + message),
    });
  }

  upload(
    file: File,
    url: string,
    controller: Controller,
    type: 'Image' | 'Project',
    handlers: FileUploadHandlers,
  ): void {
    this.uploader?.cancelAll();
    this.uploaded.set(false);

    const cancelSubscription = this.uploadServiceService.currentCancelItemDetails.subscribe((isCancel) => {
      if (isCancel) {
        this.uploader.cancelAll();
      }
    });
    this.snackBar.openFromComponent(UploadingProcessbarComponent, {
      panelClass: 'uplaoding-file-snackabar',
      data: { upload_file_type: type },
    });
    this.uploader = startFileUpload(
      file,
      url,
      controller,
      {
        onProgress: (percent) => this.uploadServiceService.processBarCount(percent),
        onSuccess: (response) => {
          cancelSubscription.unsubscribe();
          this.uploaded.set(true);
          handlers.onSuccess(response);
        },
        onError: (message, status) => {
          cancelSubscription.unsubscribe();
          this.uploadServiceService.processBarCount(null);
          handlers.onError(message, status);
        },
        onCancel: () => {
          cancelSubscription.unsubscribe();
          this.uploadServiceService.processBarCount(null);
          this.toasterService.warning('File upload cancelled');
          handlers.onCancel?.();
        },
      },
      type === 'Image',
    );
  }
}
