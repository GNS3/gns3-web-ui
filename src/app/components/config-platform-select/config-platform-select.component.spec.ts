import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfigurationPlatform } from '@models/configuration-platform';
import { Controller } from '@models/controller';
import { ConfigurationPlatformsService } from '@services/configuration-platforms.service';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ConfigPlatformSelectComponent } from './config-platform-select.component';

const PLATFORMS: ConfigurationPlatform[] = [
  { name: 'cisco_asa', title: 'Cisco ASA', node_types: ['qemu', 'docker'], restorable: true },
  { name: 'frr', title: 'FRRouting (Docker)', node_types: ['docker'], restorable: true },
];

describe('ConfigPlatformSelectComponent', () => {
  const create = (
    nodeType: 'qemu' | 'docker',
    value = '',
    list: Observable<ConfigurationPlatform[]> = of(PLATFORMS),
  ) => {
    TestBed.configureTestingModule({
      imports: [ConfigPlatformSelectComponent],
      providers: [{ provide: ConfigurationPlatformsService, useValue: { list: () => list } }],
    });
    const fixture: ComponentFixture<ConfigPlatformSelectComponent> =
      TestBed.createComponent(ConfigPlatformSelectComponent);
    fixture.componentRef.setInput('controller', { id: 1 } as Controller);
    fixture.componentRef.setInput('nodeType', nodeType);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const names = (select: ConfigPlatformSelectComponent) => select.options().map((platform) => platform.name);

  it('shows the readable name and keeps the value', () => {
    const docker = create('docker', 'frr');
    expect(docker.label()).toBe('FRRouting (Docker)');
    expect(docker.value()).toBe('frr');
  });

  it('offers only the platforms of the node type', () => {
    const qemu = create('qemu');
    expect(names(qemu)).toEqual(['cisco_asa']);
    expect(qemu.label()).toBe('None');
    TestBed.resetTestingModule();
    const docker = create('docker');
    expect(names(docker)).toEqual(['cisco_asa', 'frr']);
    expect(docker.label()).toBe('Automatic');
  });

  it('keeps the saved value when the server does not list it or cannot be read', () => {
    expect(names(create('qemu', 'future_os'))).toEqual(['future_os', 'cisco_asa']);
    TestBed.resetTestingModule();
    const failed = create(
      'docker',
      'frr',
      throwError(() => new Error('offline')),
    );
    expect(names(failed)).toEqual(['frr']);
    expect(failed.label()).toBe('frr');
    expect(failed.value()).toBe('frr');
  });
});
