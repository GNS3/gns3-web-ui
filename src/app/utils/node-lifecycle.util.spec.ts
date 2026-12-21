import { describe, expect, it } from 'vitest';
import { ALWAYS_RUNNING_NODE_TYPES, isLifecycleSupportedNodeType } from './node-lifecycle.util';

describe('isLifecycleSupportedNodeType', () => {
  it('accepts the lifecycle-capable node types', () => {
    ['qemu', 'docker', 'dynamips', 'vpcs', 'iou'].forEach((nodeType) => {
      expect(isLifecycleSupportedNodeType(nodeType)).toBe(true);
    });
  });

  it('rejects every always-running node type', () => {
    ALWAYS_RUNNING_NODE_TYPES.forEach((nodeType) => {
      expect(isLifecycleSupportedNodeType(nodeType)).toBe(false);
    });
  });

  it('treats unknown node types as lifecycle-capable', () => {
    expect(isLifecycleSupportedNodeType('future-node-type')).toBe(true);
  });
});
