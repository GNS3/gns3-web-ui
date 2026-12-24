import { describe, expect, it } from 'vitest';
import { Node } from '../cartography/models/node';
import {
  canCaptureConfiguration,
  configurationExportDriver,
  exportReadsConsole,
  isDockerFrr,
  isDockerIol,
  nodeConfigCapabilities,
  startupBlocker,
  StartupLookup,
  startupWarning,
  startupDeviceType,
  startupMediaProfileFitsPlatform,
  startupMediaProfileId,
  wipeableNodes,
} from './configuration-capabilities';

const file = (platform: string) => ({ platform, delivery: 'native' }) as const;
/** What the server reports for a node of these types without a configuration platform of its own. */
const RESOLVED = {
  vpcs: file('vpcs'),
  iou: file('cisco_ios'),
  dynamips: file('cisco_ios'),
  docker: file('linux_interfaces'),
};

const node = (overrides: Partial<Node>) =>
  ({
    node_id: 'n',
    status: 'stopped',
    properties: {},
    configuration: RESOLVED[overrides.node_type],
    ...overrides,
  }) as Node;

/** A started QEMU node with the usual fixture fields; tests override what they exercise. */
const started = (overrides: Partial<Node> = {}) =>
  ({
    node_id: 'node-1',
    project_id: 'project-1',
    name: 'R1',
    node_type: 'qemu',
    status: 'started',
    properties: {},
    configuration: RESOLVED[overrides.node_type],
    ...overrides,
  }) as Node;

describe('configurationExportDriver', () => {
  it.each([
    ['cisco_ios', 'cisco_ios'],
    ['mikrotik_routeros', 'mikrotik_routeros'],
    // A platform added to the server later needs no change here.
    ['future_os', 'future_os'],
    ['linux_interfaces', undefined],
    ['frr', undefined],
    ['', undefined],
    [undefined, undefined],
  ])('%s -> %s', (value, expected) => {
    expect(configurationExportDriver(value)).toBe(expected);
  });
});

describe('nodeConfigCapabilities', () => {
  it.each([
    // type, export, import, wipe
    ['vpcs', true, true, true],
    ['iou', true, true, true],
    ['dynamips', true, true, true],
    ['qemu', true, false, true],
    ['docker', true, false, true],
    ['cloud', false, false, false],
    ['ethernet_switch', false, false, false],
  ])('%s: supported=%s import=%s wipe=%s', (type, supported, canImport, canWipe) => {
    expect(nodeConfigCapabilities(node({ node_type: type }))).toMatchObject({
      supported,
      canImport,
      canWipe,
    });
  });

  it('offers wipe in every state of a supported node', () => {
    for (const status of ['started', 'stopped', 'suspended']) {
      expect(nodeConfigCapabilities(node({ node_type: 'qemu', status })).canWipe).toBe(true);
    }
  });

  it('can capture stopped VPCS/Docker-Linux but only started console devices with a driver', () => {
    expect(nodeConfigCapabilities(node({ node_type: 'vpcs', status: 'stopped' })).canCapture).toBe(true);
    expect(nodeConfigCapabilities(node({ node_type: 'docker', status: 'stopped' })).canCapture).toBe(true);
    expect(nodeConfigCapabilities(node({ node_type: 'iou', status: 'stopped' })).canCapture).toBe(false);
    expect(nodeConfigCapabilities(node({ node_type: 'iou', status: 'started' })).canCapture).toBe(true);
    expect(nodeConfigCapabilities(node({ node_type: 'qemu', status: 'started' })).canCapture).toBe(false);
    expect(
      nodeConfigCapabilities(node({ node_type: 'qemu', status: 'started', config_platform: 'cisco_asa' })).canCapture,
    ).toBe(true);
  });
});

describe('QEMU startup configuration profile', () => {
  const qemu = (overrides: Partial<Node> = {}, profile?: string | null) =>
    node({ node_type: 'qemu', properties: { startup_media_profile: profile } as any, ...overrides });
  const entry = (device_type: string) => ({ device_type });
  const lookup: StartupLookup = {
    profileType: () => undefined,
    captureOnly: (platform) => platform === 'boot_media_os',
  };

  describe('without a profile (console restore)', () => {
    it.each([
      [{}, undefined, 'device_type_required'],
      [{ config_platform: 'frr' }, undefined, 'device_type_unsupported'],
      [{ config_platform: 'cisco_ios', console_type: 'vnc' }, undefined, 'configuration_restore_console_required'],
      [{ config_platform: 'cisco_ios', console_type: 'telnet' }, undefined, undefined],
      [{ config_platform: 'cisco_ios' }, undefined, undefined],
      [{ config_platform: 'cisco_ios', console_type: 'spice' }, undefined, 'configuration_restore_console_required'],
      [{ config_platform: 'cisco_ios', console_type: 'none' }, undefined, 'configuration_restore_console_required'],
      [{ config_platform: 'cisco_asa' }, 'cisco_asa', undefined],
      [{ config_platform: 'cisco_ios', console_type: 'ssh' }, 'cisco_asa', 'configuration_profile_mismatch'],
    ])('%j entry=%s -> %s', (overrides, entryType, expected) => {
      expect(startupBlocker(qemu(overrides as any), entryType ? entry(entryType) : undefined)).toBe(expected);
    });
    it.each([null, ''])('treats the profile %j as none', (profile) => {
      expect(startupBlocker(qemu({}, profile))).toBe('device_type_required');
      expect(startupMediaProfileId(qemu({}, profile))).toBeUndefined();
    });
    it('refuses a platform the server only restores as boot media', () => {
      const node = qemu({ config_platform: 'boot_media_os', console_type: 'telnet' });
      expect(startupBlocker(node, undefined, lookup)).toBe('configuration_apply_unsupported');
      expect(startupBlocker(node, entry('boot_media_os'), lookup)).toBe('configuration_apply_unsupported');
      expect(startupBlocker(qemu({ config_platform: 'cisco_ios' }), undefined, lookup)).toBeUndefined();
      // Without the server's list nothing is refused here; the server checks again.
      expect(startupBlocker(node)).toBeUndefined();
    });
    it('refuses a Viptela entry on a node whose console type is another recipe', () => {
      expect(startupBlocker(qemu({ config_platform: 'cisco_ios' }), entry('cisco_viptela'))).toBe(
        'configuration_profile_mismatch',
      );
    });
  });

  describe('with a profile (boot media)', () => {
    it.each([
      ['cisco-c8000v-autonomous', 'cisco_ios'],
      ['cisco-c8000v-controller', 'cisco_ios'],
      ['cisco-viptela', 'cisco_viptela'],
      ['paloalto-panos', 'paloalto_panos'],
      ['arista-veos', 'arista_eos'],
      ['juniper-vsrx', 'juniper_junos'],
    ])('%s needs neither a Netmiko type nor a console, and takes %s entries', (profile, deviceType) => {
      const bare = qemu({ console_type: 'vnc' }, profile);
      expect(startupBlocker(bare)).toBeUndefined();
      expect(startupBlocker(bare, entry(deviceType))).toBeUndefined();
      expect(startupDeviceType(bare)).toBe(deviceType);
    });
    it('blocks an entry of another device type with configuration_profile_mismatch', () => {
      expect(startupBlocker(qemu({}, 'cisco-viptela'), entry('cisco_ios'))).toBe('configuration_profile_mismatch');
      expect(startupBlocker(qemu({}, 'cisco-c8000v-controller'), entry('cisco_viptela'))).toBe(
        'configuration_profile_mismatch',
      );
    });
    it('allows Viptela with the profile even when the Netmiko type is Viptela', () => {
      expect(startupBlocker(qemu({ config_platform: 'cisco_viptela' }, 'cisco-viptela'), entry('cisco_viptela'))).toBe(
        undefined,
      );
    });
    it('does not block an unknown (newer) profile and keeps the console recipe for the entry type', () => {
      const future = qemu({ config_platform: 'cisco_asa' }, 'future-profile');
      expect(startupBlocker(future, entry('cisco_asa'))).toBeUndefined();
      expect(startupDeviceType(future)).toBe('cisco_asa');
    });
    it('does not apply to other node types', () => {
      const docker = node({ node_type: 'docker', properties: { startup_media_profile: 'cisco-viptela' } as any });
      expect(startupMediaProfileId(docker)).toBeUndefined();
    });
    it('keeps export and capture on the console requirements', () => {
      const started = (extra: Partial<Node>) => qemu({ status: 'started', ...extra }, 'cisco-viptela');
      expect(nodeConfigCapabilities(started({})).canCapture).toBe(false);
      expect(nodeConfigCapabilities(started({ config_platform: 'cisco_viptela' })).canCapture).toBe(true);
      expect(nodeConfigCapabilities(started({})).supported).toBe(true);
    });
    it('offers wipe and uses the profile device type', () => {
      expect(startupDeviceType(qemu({}, 'cisco-viptela'))).toBe('cisco_viptela');
      expect(nodeConfigCapabilities(qemu({}, 'cisco-viptela')).canWipe).toBe(true);
    });
  });
});

describe('startupMediaProfileFitsPlatform', () => {
  it.each([
    ['cisco_ios', 'cisco_ios', true],
    ['cisco_viptela', 'cisco_viptela', true],
    ['cisco_viptela', 'cisco_ios', false],
    ['cisco_ios', 'cisco_viptela', false],
    ['cisco_viptela', '', true],
    ['cisco_viptela', null, true],
    ['cisco_viptela', 'linux', false],
  ])('profile of %s on a node of type %s: %s', (profile, platform, fits) => {
    expect(startupMediaProfileFitsPlatform(profile, platform)).toBe(fits);
  });
});

describe('bulk filters', () => {
  const nodes = [
    node({ node_id: 'a', node_type: 'vpcs', status: 'stopped' }),
    node({ node_id: 'b', node_type: 'iou', status: 'stopped' }),
    node({ node_id: 'c', node_type: 'iou', status: 'started' }),
    node({ node_id: 'd', node_type: 'cloud', status: 'started' }),
  ];
  it('wipeableNodes keeps every supported node regardless of state', () => {
    expect(wipeableNodes(nodes).map((n) => n.node_id)).toEqual(['a', 'b', 'c']);
  });
  it('distinguishes nodes that need to start from unsupported nodes and readable saved files', () => {
    const candidates = [
      ...nodes,
      node({ node_type: 'qemu', status: 'stopped' }),
      node({ node_type: 'qemu', status: 'suspended', config_platform: 'cisco_ios' }),
      node({ node_type: 'docker', status: 'stopped' }),
    ];
    expect(
      candidates.map((candidate) => {
        const { canCapture, captureRequiresStart } = nodeConfigCapabilities(candidate);
        return [canCapture, captureRequiresStart];
      }),
    ).toEqual([
      [true, false],
      [false, true],
      [true, false],
      [false, false],
      [false, false],
      [false, true],
      [true, false],
    ]);
  });
});

describe('startupDeviceType', () => {
  it.each([
    [{ node_type: 'iou' }, 'cisco_ios'],
    [{ node_type: 'dynamips' }, 'cisco_ios'],
    [{ node_type: 'vpcs' }, 'vpcs'],
    [{ node_type: 'qemu', config_platform: 'cisco_nxos' }, 'cisco_nxos'],
    [{ node_type: 'qemu', config_platform: 'frr' }, undefined],
    [{ node_type: 'qemu' }, undefined],
    [{ node_type: 'docker' }, 'linux_interfaces'],
    [{ node_type: 'docker', configuration: file('cisco_ios') }, 'cisco_ios'],
    [{ node_type: 'docker', configuration: file('frr') }, 'frr'],
    // A container GNS3 cannot configure, such as cEOS.
    [{ node_type: 'docker', configuration: { platform: null, delivery: 'console' } }, undefined],
  ])('%j -> %s', (overrides, expected) => {
    expect(startupDeviceType(started(overrides as Partial<Node>))).toBe(expected);
  });
});

describe('canCaptureConfiguration', () => {
  it('lets VPCS and Docker-Linux be read in any state, and console devices only while started', () => {
    expect(canCaptureConfiguration(started({ status: 'stopped' }), 'vpcs')).toBe(true);
    expect(canCaptureConfiguration(started({ status: 'stopped' }), 'linux_interfaces')).toBe(true);
    expect(canCaptureConfiguration(started({ status: 'stopped' }), 'cisco_asa')).toBe(false);
    expect(canCaptureConfiguration(started({ status: 'started', config_platform: 'cisco_asa' }), 'cisco_asa')).toBe(
      true,
    );
    // Reading the running console needs the node's own Netmiko recipe, even when startup is delivered as boot media.
    expect(canCaptureConfiguration(started({ status: 'started' }), 'cisco_asa')).toBe(false);
    expect(canCaptureConfiguration(undefined, 'cisco_asa')).toBe(false);
  });
});

describe('startupBlocker for native engines and Docker', () => {
  it('does not block native engines', () => {
    for (const node_type of ['dynamips', 'iou', 'vpcs']) expect(startupBlocker(started({ node_type }))).toBeUndefined();
  });
  it('blocks Docker nodes the server cannot wipe, but not the network file or IOL', () => {
    const docker = (overrides: Partial<Node> = {}) => started({ node_type: 'docker', ...overrides });
    expect(startupBlocker(docker())).toBeUndefined();
    expect(startupBlocker(docker({ configuration: file('frr') }))).toBeUndefined();
    expect(startupBlocker(docker({ configuration: file('cisco_ios') }))).toBeUndefined();
    expect(startupBlocker(docker({ configuration: { platform: 'cisco_xr', delivery: 'console' } }))).toBe(
      'configuration_wipe_unsupported',
    );
  });
  it('keeps unsupported Docker nodes out of wipe and startup but still exportable', () => {
    const ceos = started({ node_type: 'docker', configuration: { platform: null, delivery: 'console' } });
    expect(nodeConfigCapabilities(ceos)).toMatchObject({ supported: true, canWipe: false });
    expect(nodeConfigCapabilities(started({ node_type: 'docker' }))).toMatchObject({ canWipe: true });
  });
});

describe('exportReadsConsole', () => {
  it.each([
    ['qemu', 'stopped', true],
    ['iou', 'started', false],
    ['dynamips', 'started', false],
    ['vpcs', 'started', false],
    ['docker', 'started', false],
  ])('%s node that is %s: %s', (node_type, status, reads) => {
    expect(exportReadsConsole({ node_type, status } as Node)).toBe(reads);
  });

  it('counts a running FRR container, which is read with a command inside it', () => {
    const frr = (status: string) => ({ node_type: 'docker', status, configuration: file('frr') }) as Node;
    expect(exportReadsConsole(frr('started'))).toBe(true);
    expect(exportReadsConsole(frr('stopped'))).toBe(false);
  });
});

describe('startupWarning', () => {
  it('warns about a Junos configuration without a root password only', () => {
    const entry = (content: string) => ({ device_type: 'juniper_junos', content });
    expect(startupWarning(entry('system {\n host-name a;\n}'))).toContain('no root password');
    expect(startupWarning(entry('system {\n root-authentication {\n }\n}'))).toBe('');
    expect(startupWarning(entry('  '))).toBe('');
    expect(startupWarning({ device_type: 'cisco_nxos', content: 'hostname a' })).toBe('');
  });
});

describe('Docker IOL and FRR containers', () => {
  it('are recognized by what the server resolved', () => {
    const docker = (platform: string) => node({ node_type: 'docker', configuration: file(platform) });
    expect(isDockerIol(docker('cisco_ios'))).toBe(true);
    expect(isDockerFrr(docker('frr'))).toBe(true);
    expect(isDockerIol(docker('frr')) || isDockerFrr(docker('linux_interfaces'))).toBe(false);
    // A console recipe on a Docker node is not native IOS.
    const console = node({ node_type: 'docker', configuration: { platform: 'cisco_ios', delivery: 'console' } });
    expect(isDockerIol(console)).toBe(false);
    expect(nodeConfigCapabilities(docker('frr'))).toMatchObject({ canCapture: true, canWipe: true });
  });

  it('keep the resolved platform whatever the Netmiko device type is', () => {
    const frr = node({ node_type: 'docker', netmiko_device_type: 'gns3_frr_telnet', configuration: file('frr') });
    expect(startupDeviceType(frr)).toBe('frr');
    expect(startupBlocker(frr)).toBeUndefined();
  });
});
