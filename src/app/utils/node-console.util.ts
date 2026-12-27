import { Node } from '../cartography/models/node';

/**
 * The console type that drives the console UI for a node.
 *
 * Cloud nodes keep their console settings in the remote_console_* node
 * properties and never expose the generic console_type field (the controller
 * does not forward console_type for builtin node types other than the
 * Ethernet switch), so their console type must be read from the properties.
 */
export function effectiveConsoleType(node: Node): string | undefined {
  if (node.node_type === 'cloud') {
    return node.properties?.remote_console_type;
  }
  return node.console_type;
}

/**
 * The host a console connection targets for a node (see effectiveConsoleType).
 */
export function effectiveConsoleHost(node: Node): string | undefined {
  if (node.node_type === 'cloud') {
    return node.properties?.remote_console_host;
  }
  return node.console_host;
}

/** Terminal console types rendered by the embedded web console widget. */
export const TERMINAL_CONSOLE_TYPES = ['telnet', 'ssh', 'docker_exec'];

/** Console types the web client can open: embedded widget or inline window alike. */
export const SUPPORTED_WEB_CONSOLE_TYPES = [...TERMINAL_CONSOLE_TYPES, 'vnc', 'http', 'https'];

/**
 * Console types the server proxies for cloud nodes. Cloud nodes keep the other
 * console types selectable (marked "(not supported)" in the UI), but they have
 * no working console: the compute layer has no WebSocket route for them.
 */
export const PROXIED_CLOUD_CONSOLE_TYPES = ['telnet', 'vnc'];
