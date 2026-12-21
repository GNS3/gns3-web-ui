/**
 * Node types that are always running and support no lifecycle actions:
 * the server answers stop and suspend with HTTP 405 for them.
 */
export const ALWAYS_RUNNING_NODE_TYPES: readonly string[] = [
  'cloud',
  'nat',
  'ethernet_switch',
  'ethernet_hub',
  'atm_switch',
  'frame_relay_switch',
];

/**
 * Whether nodes of the given type support lifecycle actions such as stop and suspend.
 */
export function isLifecycleSupportedNodeType(nodeType: string): boolean {
  return !ALWAYS_RUNNING_NODE_TYPES.includes(nodeType);
}
