import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HttpEventType } from '@angular/common/http';
import { DockerService } from './docker.service';
import { HttpController } from './http-controller.service';
import { Observable, of, throwError } from 'rxjs';
import { Controller } from '@models/controller';
import { DockerTemplate } from '@models/templates/docker-template';

vi.mock('environments/environment', () => ({
  environment: {
    current_version: '3.0.0',
    compute_id: 'local',
  },
}));

describe('DockerService', () => {
  let service: DockerService;
  let mockHttpController: any;
  let mockController: Controller;

  beforeEach(() => {
    mockHttpController = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      postFile: vi.fn(),
    };

    mockController = {
      id: 1,
      name: 'Test Controller',
      location: 'local',
      host: 'localhost',
      port: 3080,
      protocol: 'http:',
      status: 'running',
    } as Controller;

    service = new DockerService(mockHttpController);
  });

  describe('Service Creation', () => {
    it('should create the service', () => {
      expect(service).toBeTruthy();
    });

    it('should be instance of DockerService', () => {
      expect(service).toBeInstanceOf(DockerService);
    });
  });

  describe('getTemplates', () => {
    it('should call httpController.get with templates endpoint', () => {
      mockHttpController.get.mockReturnValue(of([]));

      service.getTemplates(mockController);

      expect(mockHttpController.get).toHaveBeenCalledWith(mockController, '/templates');
    });

    it('should return Observable of DockerTemplate array', () => {
      mockHttpController.get.mockReturnValue(of([]));

      const result = service.getTemplates(mockController);

      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('getTemplate', () => {
    it('should call httpController.get with template_id', () => {
      mockHttpController.get.mockReturnValue(of({}));

      service.getTemplate(mockController, 'docker-1');

      expect(mockHttpController.get).toHaveBeenCalledWith(mockController, '/templates/docker-1');
    });

    it('should return Observable', () => {
      mockHttpController.get.mockReturnValue(of({}));

      const result = service.getTemplate(mockController, 'docker-1');

      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('getImages', () => {
    it('should call httpController.get with docker images endpoint', () => {
      mockHttpController.get.mockReturnValue(of([]));

      service.getImages(mockController);

      expect(mockHttpController.get).toHaveBeenCalledWith(mockController, '/computes/local/docker/images');
    });

    it('should return Observable of DockerImage array', () => {
      mockHttpController.get.mockReturnValue(of([]));

      const result = service.getImages(mockController);

      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('getImagesForCompute', () => {
    it('should get Docker images from the requested compute', () => {
      mockHttpController.get.mockReturnValue(of([]));

      service.getImagesForCompute(mockController, 'remote-compute');

      expect(mockHttpController.get).toHaveBeenCalledWith(
        mockController,
        '/computes/remote-compute/docker/images'
      );
    });
  });

  describe('pullImage', () => {
    it('should pull the image on the selected compute', () => {
      mockHttpController.post.mockReturnValue(of(undefined));

      service.pullImage(mockController, 'nginx:latest', 'remote-compute');

      expect(mockHttpController.post).toHaveBeenCalledWith(
        mockController,
        '/computes/remote-compute/docker/images/pull',
        { image: 'nginx:latest' }
      );
    });

    it('should forward the progress id for notification-stream events', () => {
      mockHttpController.post.mockReturnValue(of(undefined));

      service.pullImage(mockController, 'nginx:latest', 'local', 'pull-123');

      expect(mockHttpController.post).toHaveBeenCalledWith(
        mockController,
        '/computes/local/docker/images/pull?progress_id=pull-123',
        { image: 'nginx:latest' }
      );
    });
  });

  describe('loadImage', () => {
    it('should stream the archive to the compute load endpoint', () => {
      mockHttpController.postFile.mockReturnValue(of({ type: HttpEventType.Response, body: '' }));

      const file = new File(['tar-bytes'], 'iol-xe.tar.gz');
      const result = service.loadImage(mockController, 'remote-compute', file);

      expect(mockHttpController.postFile).toHaveBeenCalledWith(
        mockController,
        '/computes/remote-compute/docker/images/load',
        file
      );
      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('importImage', () => {
    it('should stream the rootfs tarball to the compute import endpoint with the encoded name', () => {
      mockHttpController.postFile.mockReturnValue(of({ type: HttpEventType.Response, body: '' }));

      const file = new File(['tar-bytes'], 'rootfs.tar');
      const result = service.importImage(mockController, 'remote-compute', file, 'ceos:4.25.1F');

      expect(mockHttpController.postFile).toHaveBeenCalledWith(
        mockController,
        '/computes/remote-compute/docker/images/import?image=ceos%3A4.25.1F',
        file
      );
      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('deleteImage', () => {
    it('should delete by encoded image reference without force by default', () => {
      mockHttpController.delete.mockReturnValue(of(undefined));

      service.deleteImage(mockController, 'local', 'ios-xr/xrd-control-plane:24.4.1');

      expect(mockHttpController.delete).toHaveBeenCalledWith(
        mockController,
        '/computes/local/docker/images/ios-xr%2Fxrd-control-plane%3A24.4.1?force=false'
      );
    });

    it('should forward the force flag', () => {
      mockHttpController.delete.mockReturnValue(of(undefined));

      service.deleteImage(mockController, 'local', 'ubuntu:latest', true);

      expect(mockHttpController.delete).toHaveBeenCalledWith(
        mockController,
        '/computes/local/docker/images/ubuntu%3Alatest?force=true'
      );
    });
  });

  describe('addTemplate', () => {
    it('should call httpController.post with template', () => {
      const template: DockerTemplate = { name: 'New Docker' } as DockerTemplate;
      const expectedTemplate = { name: 'New Docker', custom_adapters: [] };
      mockHttpController.post.mockReturnValue(of(template));

      service.addTemplate(mockController, template);

      expect(mockHttpController.post).toHaveBeenCalledWith(mockController, '/templates', expectedTemplate);
    });

    it('should return Observable', () => {
      const template: DockerTemplate = { name: 'New Docker' } as DockerTemplate;
      mockHttpController.post.mockReturnValue(of(template));

      const result = service.addTemplate(mockController, template);

      expect(result).toBeInstanceOf(Observable);
    });
  });

  describe('saveTemplate', () => {
    it('should call httpController.put with template_id', () => {
      const template: DockerTemplate = { template_id: 'docker-1', name: 'Updated' } as DockerTemplate;
      const expectedTemplate = { template_id: 'docker-1', name: 'Updated', custom_adapters: [] };
      mockHttpController.put.mockReturnValue(of(template));

      service.saveTemplate(mockController, template);

      expect(mockHttpController.put).toHaveBeenCalledWith(mockController, '/templates/docker-1', expectedTemplate);
    });

    it('should return Observable', () => {
      const template: DockerTemplate = { template_id: 'docker-1', name: 'Updated' } as DockerTemplate;
      mockHttpController.put.mockReturnValue(of(template));

      const result = service.saveTemplate(mockController, template);

      expect(result).toBeInstanceOf(Observable);
    });
  });
});
