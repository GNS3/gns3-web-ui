import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Controller } from '@models/controller';
import { ToasterService } from '@services/toaster.service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileUploadService } from './file-upload.service';
import { UploadServiceService } from './upload-service.service';

class FakeXhr {
  static requests: FakeXhr[] = [];
  upload: any = {};
  headers: Record<string, string> = {};
  status = 0;
  response = '';
  url: string;
  body: any;
  onload: () => void;
  onerror: () => void;
  onabort: () => void;

  constructor() {
    FakeXhr.requests.push(this);
  }
  open(_method: string, url: string) {
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  getAllResponseHeaders() {
    return '';
  }
  send(body: any) {
    this.body = body;
  }
  abort() {
    this.onabort();
  }
  respond(status: number, response = '') {
    this.status = status;
    this.response = response;
    this.onload();
  }
}

describe('FileUploadService', () => {
  const controller = { authToken: 'token' } as Controller;
  const fileA = new File(['A'], 'a.qcow2');
  const fileB = new File(['B'], 'b.qcow2');
  let service: FileUploadService;
  let progressBar: UploadServiceService;
  let toaster: any;
  let progress: number[];

  beforeEach(() => {
    FakeXhr.requests = [];
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    toaster = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        FileUploadService,
        { provide: ToasterService, useValue: toaster },
        { provide: MatSnackBar, useValue: { openFromComponent: vi.fn() } },
      ],
    });
    service = TestBed.inject(FileUploadService);
    progressBar = TestBed.inject(UploadServiceService);
    progress = [];
    progressBar.currentCount.subscribe((count: number) => progress.push(count));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should send the second file when another one was uploaded before', () => {
    service.uploadImage(fileA, '/a', controller, vi.fn());
    FakeXhr.requests[0].respond(201);
    service.uploadImage(fileB, '/b', controller, vi.fn());

    expect(FakeXhr.requests).toHaveLength(2);
    expect(FakeXhr.requests[1].url).toBe('/b');
    expect(FakeXhr.requests[1].body).toBe(fileB);
    expect(FakeXhr.requests[1].headers['Authorization']).toBe('Bearer token');
  });

  it('should replace an upload that is still running', () => {
    service.uploadImage(fileA, '/a', controller, vi.fn());
    service.uploadImage(fileB, '/b', controller, vi.fn());
    expect(FakeXhr.requests[1].body).toBe(fileB);

    FakeXhr.requests[1].respond(201);
    expect(service.uploaded()).toBe(true);
  });

  it('should report the image as uploaded only after the server accepted it', () => {
    const onSuccess = vi.fn();
    service.uploadImage(fileA, '/a', controller, onSuccess);
    FakeXhr.requests[0].upload.onprogress({ lengthComputable: true, loaded: 1, total: 2 });
    expect(progress).toEqual([50]);
    expect(service.uploaded()).toBe(false);

    FakeXhr.requests[0].respond(201);
    expect(service.uploaded()).toBe(true);
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('should show the server message and close the progress bar when the upload fails', () => {
    service.uploadImage(fileA, '/a', controller, vi.fn());
    FakeXhr.requests[0].respond(409, '{"message":"Image already exists"}');

    expect(service.uploaded()).toBe(false);
    expect(toaster.error).toHaveBeenCalledWith('An error occurred: Image already exists');
    expect(progress).toEqual([null]);
  });

  it('should show a message when the connection is lost', () => {
    service.uploadImage(fileA, '/a', controller, vi.fn());
    FakeXhr.requests[0].onerror();

    expect(toaster.error).toHaveBeenCalledWith('An error occurred: Upload failed');
  });

  it('should warn once when the user cancels, and ignore later cancels', () => {
    service.uploadImage(fileA, '/a', controller, vi.fn());
    FakeXhr.requests[0].respond(201);
    service.uploadImage(fileB, '/b', controller, vi.fn());

    progressBar.cancelFileUploading(true);
    progressBar.cancelFileUploading(true);

    expect(service.uploaded()).toBe(false);
    expect(toaster.warning).toHaveBeenCalledOnce();
    expect(progress).toEqual([null]);
  });
});
