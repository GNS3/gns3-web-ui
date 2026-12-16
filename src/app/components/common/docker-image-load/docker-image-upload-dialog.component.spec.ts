import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DockerImageUploadDialogComponent,
  DockerImageUploadDialogData,
} from './docker-image-upload-dialog.component';

describe('DockerImageUploadDialogComponent', () => {
  let component: DockerImageUploadDialogComponent;
  let fixture: ComponentFixture<DockerImageUploadDialogComponent>;
  let mockDialogRef: { close: ReturnType<typeof vi.fn> };
  let data: DockerImageUploadDialogData;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockDialogRef = { close: vi.fn() };
    data = {};

    await TestBed.configureTestingModule({
      imports: [DockerImageUploadDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DockerImageUploadDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  const selectFile = (name = 'image.tar') => {
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [new File(['tar-bytes'], name)] });
    component.onFileSelected({ target: input } as unknown as Event);
  };

  it('should create with the docker archive type selected by default', () => {
    expect(component).toBeTruthy();
    expect(component.uploadType()).toBe('docker-archive');
    expect(component.file()).toBeNull();
  });

  it('should seed the image name from the dialog data prefill', () => {
    // The dialog data is a shared object (useValue): mutating it and creating
    // a second component seeds the name at its construction time.
    data.prefillImageName = '  ceos:4.25.1F  ';
    const fixture2 = TestBed.createComponent(DockerImageUploadDialogComponent);
    const component2 = fixture2.componentInstance;
    expect(component2.imageName()).toBe('ceos:4.25.1F');
    fixture2.destroy();
  });

  it('should store the picked file and enable the upload', () => {
    selectFile('package.tar.gz');

    expect(component.file()?.name).toBe('package.tar.gz');
    expect(component.fileName()).toBe('package.tar.gz');
  });

  it('should close with the archive result and no image name', () => {
    selectFile('archive.tar');

    component.upload();

    expect(mockDialogRef.close).toHaveBeenCalledWith({
      file: expect.any(File),
      uploadType: 'docker-archive',
    });
  });

  it('should do nothing without a picked file', () => {
    component.upload();

    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });

  it('should refuse a rootfs upload without an image name and show the error', () => {
    selectFile('rootfs.tar');
    component.onTypeChanged('rootfs-image');

    component.upload();

    expect(mockDialogRef.close).not.toHaveBeenCalled();
    expect(component.imageNameError()).toContain('required');
  });

  it('should refuse a rootfs upload when the image name has forbidden characters', () => {
    selectFile('rootfs.tar');
    component.onTypeChanged('rootfs-image');
    component.onImageNameInput('my image');

    component.upload();

    expect(mockDialogRef.close).not.toHaveBeenCalled();
    expect(component.imageNameError()).toContain('Allowed characters');
  });

  it('should close with the trimmed image name for a rootfs import', () => {
    selectFile('rootfs.tar');
    component.onTypeChanged('rootfs-image');
    component.onImageNameInput('  ceos:4.25.1F  ');

    component.upload();

    expect(mockDialogRef.close).toHaveBeenCalledWith({
      file: expect.any(File),
      uploadType: 'rootfs-image',
      imageName: 'ceos:4.25.1F',
    });
  });

  it('should clear the name error when the name changes or the type switches', () => {
    selectFile('rootfs.tar');
    component.onTypeChanged('rootfs-image');

    component.upload();
    expect(component.imageNameError()).not.toBe('');

    component.onImageNameInput('ceos:4.25.1F');
    expect(component.imageNameError()).toBe('');

    component.onImageNameInput('');
    component.upload();
    expect(component.imageNameError()).not.toBe('');

    component.onTypeChanged('docker-archive');
    expect(component.imageNameError()).toBe('');
  });

  it('should close without a result on cancel', () => {
    component.cancel();

    expect(mockDialogRef.close).toHaveBeenCalledWith();
  });
});

describe('DockerImageUploadDialogComponent without dialog data', () => {
  // Regression for the Image Manager entry point: it opens the dialog without
  // `data`, MAT_DIALOG_DATA injects null, and the constructor must not read
  // prefillImageName off it.
  let fixture: ComponentFixture<DockerImageUploadDialogComponent>;

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [DockerImageUploadDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: null },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  it('should open with a blank image name and the default type', () => {
    fixture = TestBed.createComponent(DockerImageUploadDialogComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.imageName()).toBe('');
    expect(component.uploadType()).toBe('docker-archive');
    expect(component.file()).toBeNull();
  });
});
