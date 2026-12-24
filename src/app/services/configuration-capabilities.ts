import { Node } from '../cartography/models/node';
import { startupMediaProfileDeviceType, StartupProfileLookup } from '@models/startup-media-profile';

/**
 * Single source of truth for "what can the configuration features do with this
 * node". Every surface (context menu, nodes menu, set dialog, node tab, services)
 * asks this module instead of keeping its own node-type list.
 */

/** A platform name of the server (`GET /v3/startup-configurations/platforms`), or `vpcs`. */
export type StartupDeviceType = string;

/** Platforms whose configuration is a file of the node. Every other one is read through the console. */
const FILE_PLATFORMS: ReadonlySet<string> = new Set(['vpcs', 'linux_interfaces', 'frr']);

/** The console recipe a configuration platform names, if it is one. The server only stores platforms it supports. */
export function configurationExportDriver(platform?: string | null): string | undefined {
  return platform && !FILE_PLATFORMS.has(platform) ? platform : undefined;
}

/** What the checks below need from the server's lists. */
export interface StartupLookup {
  /** The device type of a boot media profile. */
  profileType: StartupProfileLookup;
  /** The platform's startup is only delivered as boot media, never replayed through the console. */
  captureOnly: (platform?: string | null) => boolean;
}

/** Node types the server's configuration engines know about. */
const STARTUP_NODE_TYPES: ReadonlySet<string> = new Set(['dynamips', 'iou', 'qemu', 'docker', 'vpcs']);
/** Node types whose startup file can be written directly through the node-files API. */
const NODE_FILE_IMPORT_TYPES: ReadonlySet<string> = new Set(['vpcs', 'iou', 'dynamips']);

/** A Docker node the server handles as native IOS (Cisco IOL containers). */
export function isDockerIol(node: Node | undefined): boolean {
  return dockerHasNativeStartup(node) && node.configuration.platform === 'cisco_ios';
}

/** A Docker node the server handles as an FRRouting container. */
export function isDockerFrr(node: Node | undefined): boolean {
  return node?.node_type === 'docker' && node.configuration?.platform === 'frr';
}

/**
 * True when a boot media profile of this device type can be used on a node of the given configuration platform.
 * A node without a platform accepts every profile; one with a platform only its own appliance's profiles
 * (a Viptela profile on a Catalyst 8000v would deliver a configuration the guest cannot read).
 */
export function startupMediaProfileFitsPlatform(profileDeviceType: string, platform?: string | null): boolean {
  return !platform || platform === profileDeviceType;
}

/** The startup media profile selected on a QEMU node ('' and null mean none). */
export function startupMediaProfileId(node: Node | undefined): string | undefined {
  if (node?.node_type !== 'qemu') return undefined;
  const profile = node.properties?.startup_media_profile;
  return typeof profile === 'string' && profile.trim() ? profile.trim() : undefined;
}

/**
 * The device type of the node's startup entry. A QEMU node with a boot media
 * profile uses the profile's type; otherwise it is the node's configuration platform.
 */
export function startupDeviceType(node: Node, lookup?: StartupLookup): StartupDeviceType | undefined {
  const profileType = startupMediaProfileDeviceType(startupMediaProfileId(node), lookup?.profileType);
  if (profileType) return profileType as StartupDeviceType;
  // The editors hold a platform that is not saved yet; the other node types use what the server resolved.
  if (node?.node_type === 'qemu') return configurationExportDriver(node.config_platform);
  return (node?.configuration?.platform as StartupDeviceType) || undefined;
}

/** Docker nodes the server can wipe and start from a saved configuration: the network file, FRR or IOL. */
function dockerHasNativeStartup(node: Node | undefined): boolean {
  return node?.node_type === 'docker' && node.configuration?.delivery === 'native';
}

/** Why a saved configuration cannot be started on this node (server codes), if it cannot. */
export type StartupBlocker =
  | 'device_type_required'
  | 'device_type_unsupported'
  | 'configuration_profile_mismatch'
  | 'configuration_apply_unsupported'
  | 'configuration_restore_console_required'
  | 'configuration_wipe_unsupported';

/**
 * Mirrors the server's start/wipe checks. A QEMU node with a startup media
 * profile receives the text as boot media: it needs no configuration platform and
 * no Telnet or SSH console, only an entry of the profile's device type. Without
 * a profile the text is replayed through the console, so the node needs a
 * console recipe as its configuration platform, an entry of the same type and a
 * Telnet or SSH console; some platforms cannot be replayed (only delivered as media).
 * Docker nodes other than the network file, FRR and IOL cannot be wiped or restored.
 */
export function startupBlocker(
  node: Node | undefined,
  entry?: { device_type?: string | null },
  lookup?: StartupLookup,
): StartupBlocker | undefined {
  if (node?.node_type === 'docker') return dockerHasNativeStartup(node) ? undefined : 'configuration_wipe_unsupported';
  if (node?.node_type !== 'qemu') return undefined;
  const profile = startupMediaProfileId(node);
  if (profile) {
    const required = startupMediaProfileDeviceType(profile, lookup?.profileType);
    return required &&
      (!startupMediaProfileFitsPlatform(required, node.config_platform) ||
        (entry?.device_type && entry.device_type !== required))
      ? 'configuration_profile_mismatch'
      : undefined;
  }
  const declared = node.config_platform || '';
  const recipe = configurationExportDriver(declared);
  if (!recipe) return declared ? 'device_type_unsupported' : 'device_type_required';
  if (lookup?.captureOnly(recipe)) return 'configuration_apply_unsupported';
  if (entry?.device_type && entry.device_type !== recipe) return 'configuration_profile_mismatch';
  // An unknown console type is not a refusal; a graphical or absent console is.
  return !node.console_type || ['telnet', 'ssh'].includes(node.console_type)
    ? undefined
    : 'configuration_restore_console_required';
}

/** A start that works but leaves the device open, worth saying before it happens; '' when there is none. */
export function startupWarning(entry?: { device_type?: string | null; content?: string } | null): string {
  return entry?.device_type === 'juniper_junos' &&
    entry.content?.trim() &&
    !/\broot-authentication\b/.test(entry.content)
    ? 'This configuration sets no root password: after the restore, root logs in without one.'
    : '';
}

/** True when "Export config" reads the running console, which needs console access on top of audit access. */
export function exportReadsConsole(node: Node | undefined): boolean {
  // IOU and Dynamips download their saved files; a running FRR container is read with a command in it.
  return node?.node_type === 'qemu' || (isDockerFrr(node) && node.status === 'started');
}

function captureAvailability(
  node: Node | undefined,
  deviceType: StartupDeviceType | undefined,
): 'ready' | 'start_required' | 'unavailable' {
  if (FILE_PLATFORMS.has(deviceType)) return 'ready';
  // Export reads the running console, so a QEMU node needs its own console recipe even with a boot media profile.
  if (
    !node ||
    !configurationExportDriver(deviceType) ||
    (node.node_type === 'qemu' && !configurationExportDriver(node.config_platform))
  ) {
    return 'unavailable';
  }
  return node.status === 'started' ? 'ready' : 'start_required';
}

export function canCaptureConfiguration(node: Node | undefined, deviceType: StartupDeviceType): boolean {
  return captureAvailability(node, deviceType) === 'ready';
}

interface NodeConfigCapabilities {
  /** The node type has a configuration engine at all; such a node offers the "Export config" download. */
  supported: boolean;
  /** Context-menu file import (writes the node's own startup file). */
  canImport: boolean;
  /** Wipe is offered in any state (the server stops a running node first), except for unsupported Docker nodes. */
  canWipe: boolean;
  /** The node's configuration can be captured into a set right now. */
  canCapture: boolean;
  /** The node has a capture source but must be running first. */
  captureRequiresStart: boolean;
}

export function nodeConfigCapabilities(node: Node | undefined): NodeConfigCapabilities {
  const supported = !!node && STARTUP_NODE_TYPES.has(node.node_type);
  const deviceType = supported ? startupDeviceType(node) : undefined;
  const capture = captureAvailability(node, deviceType);
  // Startup and wipe share one rule: only Docker nodes without a native startup are refused.
  const startable = supported && (node.node_type !== 'docker' || !startupBlocker(node));
  return {
    supported,
    canImport: supported && NODE_FILE_IMPORT_TYPES.has(node.node_type),
    canWipe: startable,
    canCapture: capture === 'ready',
    captureRequiresStart: capture === 'start_required',
  };
}

/** Nodes in `nodes` that a project-wide wipe may touch (any state). */
export function wipeableNodes(nodes: Node[]): Node[] {
  return (nodes || []).filter((node) => nodeConfigCapabilities(node).canWipe);
}
