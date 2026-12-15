import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpEventType } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of } from 'rxjs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DockerImageLoadComponent } from './docker-image-load.component';
import { DockerImageLoadService } from './docker-image-load.service';
import { DockerImageUploadDialogResult } from './docker-image-upload-dialog.component';
import { DockerService } from '@services/docker.service';
import { ToasterService } from '@services/toaster.service';
import { Controller } from '@models/controller';

describe('DockerImageLoadComponent', () => {
  let component: DockerImageLoadComponent;
  let fixture: ComponentFixture<DockerImageLoadComponent>;
  let mockDockerService: any;
  let mockToasterService: any;
  let mockDialog: { open: ReturnType<typeof vi.fn> };
  let controller: Controller;

  beforeEach(async () => {
    vi.clearAllMocks();

    mockDockerService = {
      loadImage: vi.fn(),
      importImage: vi.fn(),
    };

    mockToasterService = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
    };

    mockDialog = { open: vi.fn() };

    controller = {
      id: 1,
      name: 'Test Controller',
      host: 'localhost',
      port: 3080,
      protocol: 'http:',
      authToken: 'test-token',
    } as Controller;

    await TestBed.configureTestingModule({
      imports: [DockerImageLoadComponent],
      providers: [
        // The component reads the service from its host's injector: the host
        // owns the upload slot so a page can render the same progress.
        DockerImageLoadService,
        { provide: DockerService, useValue: mockDockerService },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: MatDialog, useValue: mockDialog },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DockerImageLoadComponent);
    fixture.componentRef.setInput('controller', controller);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  /** Simulate the shared dialog closing with the given result (or being cancelled). */
  const closeDialog = (result?: DockerImageUploadDialogResult) => {
    (mockDialog.open as any).mockReturnValue({
      afterClosed: () => of(result ?? undefined),
    });
    component.openUploadDialog();
  };

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the upload button when idle', () => {
    const button = fixture.nativeElement.querySelector('button.docker-image-load__button');
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('Upload image file');
  });

  it('should keep the icon outside the label so the text stays vertically centred', () => {
    const button = fixture.nativeElement.querySelector('button.docker-image-load__button');
    expect(button.querySelector(':scope > mat-icon')).toBeTruthy();
    expect(button.querySelector('.mdc-button__label mat-icon')).toBeNull();
  });

  it('should open the shared upload dialog with the name prefill', () => {
    fixture.componentRef.setInput('imageNamePrefill', 'ceos:4.25.1F');
    fixture.detectChanges();

    closeDialog();

    expect(mockDialog.open).toHaveBeenCalledTimes(1);
    const [, config] = (mockDialog.open as any).mock.calls[0];
    expect(config.data).toEqual({ prefillImageName: 'ceos:4.25.1F' });
    expect(config.panelClass).toContain('base-dialog-panel');
  });

  it('should not open the dialog while disabled', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    closeDialog();

    expect(mockDialog.open).not.toHaveBeenCalled();
    expect(mockDockerService.loadImage).not.toHaveBeenCalled();
  });

  it('should do nothing when the dialog is cancelled', () => {
    closeDialog(undefined);

    expect(mockDockerService.loadImage).not.toHaveBeenCalled();
    expect(mockDockerService.importImage).not.toHaveBeenCalled();
    expect(component.loadState()).toBe('idle');
  });

  it('should load a docker archive onto the local compute and track byte progress', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    const file = closeDialog({ file: new File(['tar-bytes'], 'package.tar.gz'), uploadType: 'docker-archive' });

    expect(mockDockerService.loadImage).toHaveBeenCalledWith(controller, 'local', expect.any(File));
    expect(component.loadState()).toBe('uploading');

    events.next({ type: HttpEventType.UploadProgress, loaded: 500, total: 1000 });
    expect(component.loadProgress()).toBe(50);

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('50%');
  });

  it('should switch to the loading phase once all bytes are transferred', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    closeDialog({ file: new File(['tar-bytes'], 'image.tar'), uploadType: 'docker-archive' });

    events.next({ type: HttpEventType.UploadProgress, loaded: 1000, total: 1000 });

    expect(component.loadState()).toBe('loading');

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading into Docker');
  });

  it('should import a rootfs tarball under the given name and toast the import', () => {
    const events = new Subject<any>();
    mockDockerService.importImage.mockReturnValue(events);
    const loaded: string[] = [];
    component.imageLoaded.subscribe((name: string) => loaded.push(name));

    closeDialog({
      file: new File(['tar-bytes'], 'rootfs.tar'),
      uploadType: 'rootfs-image',
      imageName: 'ceos:4.25.1F',
    });

    expect(mockDockerService.importImage).toHaveBeenCalledWith(controller, 'local', expect.any(File), 'ceos:4.25.1F');
    expect(mockDockerService.loadImage).not.toHaveBeenCalled();

    events.next({ type: HttpEventType.Response, body: '' });

    expect(mockToasterService.success).toHaveBeenCalledWith("Docker image 'ceos:4.25.1F' imported");
    expect(loaded).toEqual(['ceos:4.25.1F']);
    expect(component.loadState()).toBe('idle');
  });

  it('should report the import phase while the daemon imports the rootfs tarball', () => {
    const events = new Subject<any>();
    mockDockerService.importImage.mockReturnValue(events);
    closeDialog({
      file: new File(['tar-bytes'], 'rootfs.tar'),
      uploadType: 'rootfs-image',
      imageName: 'ceos:4.25.1F',
    });

    events.next({ type: HttpEventType.UploadProgress, loaded: 1000, total: 1000 });

    expect(component.loadState()).toBe('loading');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Importing into Docker');
  });

  it('should toast success, emit imageLoaded and reset on response', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    const loaded: string[] = [];
    component.imageLoaded.subscribe((name: string) => loaded.push(name));

    closeDialog({ file: new File(['tar-bytes'], 'package.tar'), uploadType: 'docker-archive' });
    events.next({ type: HttpEventType.Response, body: '' });

    expect(loaded).toEqual(['package.tar']);
    expect(mockToasterService.success).toHaveBeenCalledWith("Docker image 'package.tar' loaded");
    expect(component.loadState()).toBe('idle');
  });

  it('should surface the server error and reset to idle', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    closeDialog({ file: new File(['tar-bytes'], 'image.tar'), uploadType: 'docker-archive' });

    events.error({ error: { message: 'invalid tar archive' } });

    expect(mockToasterService.error).toHaveBeenCalledWith('invalid tar archive');
    expect(component.loadState()).toBe('idle');
  });

  it('should cancel the in-flight upload and ignore later events', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    closeDialog({ file: new File(['tar-bytes'], 'image.tar'), uploadType: 'docker-archive' });
    events.next({ type: HttpEventType.UploadProgress, loaded: 100, total: 1000 });

    component.cancel();

    expect(mockToasterService.warning).toHaveBeenCalledWith('Docker image upload cancelled');
    expect(component.loadState()).toBe('idle');

    events.next({ type: HttpEventType.Response, body: '' });
    expect(mockToasterService.success).not.toHaveBeenCalled();
  });

  it('should ignore a new upload while busy', () => {
    const events = new Subject<any>();
    mockDockerService.loadImage.mockReturnValue(events);
    closeDialog({ file: new File(['tar-bytes'], 'first.tar'), uploadType: 'docker-archive' });

    (mockDialog.open as any).mockReturnValue({
      afterClosed: () =>
        of({ file: new File(['tar-bytes'], 'second.tar'), uploadType: 'docker-archive' } as DockerImageUploadDialogResult),
    });
    component.openUploadDialog();

    expect(mockDockerService.loadImage).toHaveBeenCalledTimes(1);
    expect(component.loadFileName()).toBe('first.tar');
  });
});
