import { TestBed } from '@angular/core/testing';
import { Controller } from '@models/controller';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigurationPlatformsService } from './configuration-platforms.service';
import { HttpController } from './http-controller.service';

describe('ConfigurationPlatformsService', () => {
  const controller = { id: 1 } as Controller;
  const http = { get: vi.fn() };
  let service: ConfigurationPlatformsService;

  beforeEach(() => {
    http.get.mockReset().mockReturnValue(
      of([
        { name: 'cisco_ios', title: 'Cisco IOS', node_types: ['qemu'], restorable: true },
        { name: 'future_os', title: 'Future OS', node_types: ['qemu'], restorable: false },
      ]),
    );
    TestBed.configureTestingModule({ providers: [{ provide: HttpController, useValue: http }] });
    service = TestBed.inject(ConfigurationPlatformsService);
  });

  it('knows from the server list which platforms are only restored as boot media', () => {
    expect(service.captureOnly(controller, 'future_os')).toBe(false);
    service.list(controller).subscribe();
    service.list(controller).subscribe();
    expect(http.get).toHaveBeenCalledOnce();
    expect(service.captureOnly(controller, 'future_os')).toBe(true);
    expect(service.captureOnly(controller, 'cisco_ios')).toBe(false);
    expect(service.captureOnly(controller, null)).toBe(false);
    expect(service.captureOnly({ id: 2 } as Controller, 'future_os')).toBe(false);
  });

  it('asks again after a failure', () => {
    http.get.mockReturnValueOnce(throwError(() => new Error('offline')));
    service.list(controller).subscribe({ error: () => undefined });
    service.list(controller).subscribe();
    expect(service.captureOnly(controller, 'future_os')).toBe(true);
  });
});
