import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ValidationService } from '../base/validation.service';
import { DockerValidationService } from './docker-validation.service';
import { ExtraConfig } from '@models/templates/extra-config';

describe('DockerValidationService', () => {
  let service: DockerValidationService;

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [ValidationService, DockerValidationService],
    });

    service = TestBed.inject(DockerValidationService);
  });

  describe('validateExtraConfigs', () => {
    it('should pass validation for an empty list', () => {
      const result = service.validateExtraConfigs([]);

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });

    it('should pass validation for entirely blank rows', () => {
      const result = service.validateExtraConfigs([{ target: '', content: '' }, { target: '   ', content: '' }]);

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });

    it('should pass validation for absolute targets', () => {
      const configs: ExtraConfig[] = [
        { target: '/firstboot.cfg', content: 'hostname xrd' },
        { target: '/etc/frr/frr.conf', content: '' },
      ];

      const result = service.validateExtraConfigs(configs);

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });

    it('should fail validation for content without a target', () => {
      const result = service.validateExtraConfigs([{ target: '/firstboot.cfg', content: 'ok' }, { target: '', content: 'hostname xrd' }]);

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe('Extra files, row 2: file content requires a container target path');
    });

    it('should fail validation for a relative target path', () => {
      const result = service.validateExtraConfigs([{ target: 'etc/frr/frr.conf', content: 'frr config' }]);

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe('Extra files, row 1: target "etc/frr/frr.conf" must be an absolute path (e.g., /firstboot.cfg)');
    });

    it('should fail validation for a target containing ..', () => {
      const result = service.validateExtraConfigs([{ target: '/a/../etc/passwd', content: '' }]);

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe("Extra files, row 1: target \"/a/../etc/passwd\" must not contain '..'");
    });

    it('should fail validation for duplicate targets', () => {
      const configs: ExtraConfig[] = [
        { target: '/etc/frr/frr.conf', content: 'first' },
        { target: '/firstboot.cfg', content: 'other' },
        { target: '/etc/frr/frr.conf', content: 'second' },
      ];

      const result = service.validateExtraConfigs(configs);

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe('Extra files, row 3: duplicate target path "/etc/frr/frr.conf"');
    });

    it('should pass validation for a target with empty content', () => {
      const result = service.validateExtraConfigs([{ target: '/etc/nginx/nginx.conf', content: '' }]);

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });
  });

  describe('validateExtraVolumes', () => {
    it('should pass validation for empty input', () => {
      expect(service.validateExtraVolumes('')).toEqual({ isValid: true });
      expect(service.validateExtraVolumes('   ')).toEqual({ isValid: true });
    });

    it('should pass validation for plain container paths (made persistent)', () => {
      const result = service.validateExtraVolumes('/data\n\n  \n/config');

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });

    it('should pass validation for host binds with an explicit mount mode', () => {
      const result = service.validateExtraVolumes('/opt/gns3/data:/data:rw\n/opt/gns3/config:/config:ro');

      expect(result.isValid).toBe(true);
      expect(result.errorMessage).toBeUndefined();
    });

    it('should refuse a bare host:container pair missing its mount mode', () => {
      const result = service.validateExtraVolumes('/opt/gns3/data:/data');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe(
        'Extra volumes, line 1: host path bind "/opt/gns3/data:/data" is missing its mount mode: ' +
          "append ':rw' (read-write) or ':ro' (read-only)"
      );
    });

    it('should refuse an unsupported docker-style option suffix', () => {
      const result = service.validateExtraVolumes('/host/dir:/container:z');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe(
        'Extra volumes, line 1: host path bind "/host/dir:/container:z" uses an unsupported mount option: ' +
          "only ':rw' (read-write) and ':ro' (read-only) are supported"
      );
    });

    it('should refuse a colonful entry that is not a bind (gate-independent on the server)', () => {
      const result = service.validateExtraVolumes('/data:ro');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe(
        'Extra volumes, line 1: extra volume "/data:ro" is invalid: \':\' is not allowed in a container path. ' +
          "A container path must be a plain absolute path (e.g. '/data'); " +
          "to mount a host path, use '<host path>:<container path>:rw' or ':ro'"
      );
    });

    it('should refuse a bind-shaped entry with a relative container path', () => {
      const result = service.validateExtraVolumes('/opt/gns3/data:data:rw');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain("':' is not allowed in a container path");
    });

    it('should refuse a host path containing ..', () => {
      const result = service.validateExtraVolumes('/opt/../etc:/data:ro');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toBe(
        'Extra volumes, line 1: host path "/opt/../etc" in extra volume "/opt/../etc:/data:ro" ' +
          "must be an absolute path and not contain '..'"
      );
    });

    it('should report the first offending line number', () => {
      const result = service.validateExtraVolumes('/data\n/opt/gns3/data:/data');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain('line 2:');
      expect(result.errorMessage).toContain('is missing its mount mode');
    });

    it('should check the lines after a valid host bind', () => {
      const result = service.validateExtraVolumes('/srv/a:/a:ro\n/srv/b:/b');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain('line 2:');
    });

    it('should prefix errors with the provided section label', () => {
      const result = service.validateExtraVolumes('/data:ro', 'Advanced > Extra volumes');

      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain('Advanced > Extra volumes, line 1:');
    });
  });
});
