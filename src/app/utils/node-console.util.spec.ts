import { describe, expect, it } from 'vitest';
import { Node } from '../cartography/models/node';
import {
  PROXIED_CLOUD_CONSOLE_TYPES,
  SUPPORTED_WEB_CONSOLE_TYPES,
  TERMINAL_CONSOLE_TYPES,
  effectiveConsoleHost,
  effectiveConsoleType,
} from './node-console.util';

const createNode = (overrides: Partial<Node> = {}): Node =>
  ({
    node_id: 'node-1',
    node_type: 'qemu',
    console_type: 'telnet',
    console_host: 'localhost',
    properties: {},
    ...overrides,
  }) as Node;

describe('effectiveConsoleType', () => {
  it('reads the generic console_type for non-cloud nodes', () => {
    const node = createNode({ console_type: 'vnc' });
    expect(effectiveConsoleType(node)).toBe('vnc');
  });

  it('reads the remote_console_type property for cloud nodes', () => {
    const node = createNode({
      node_type: 'cloud',
      console_type: undefined,
      properties: { remote_console_type: 'vnc' } as any,
    });
    expect(effectiveConsoleType(node)).toBe('vnc');
  });

  it('ignores the generic console_type for cloud nodes even when populated', () => {
    const node = createNode({
      node_type: 'cloud',
      console_type: 'telnet',
      properties: { remote_console_type: 'none' } as any,
    });
    expect(effectiveConsoleType(node)).toBe('none');
  });

  it('returns undefined for cloud nodes without the property', () => {
    const node = createNode({ node_type: 'cloud', properties: {} as any });
    expect(effectiveConsoleType(node)).toBeUndefined();
  });
});

describe('effectiveConsoleHost', () => {
  it('reads the generic console_host for non-cloud nodes', () => {
    expect(effectiveConsoleHost(createNode())).toBe('localhost');
  });

  it('reads the remote_console_host property for cloud nodes', () => {
    const node = createNode({
      node_type: 'cloud',
      properties: { remote_console_host: '192.168.1.10' } as any,
    });
    expect(effectiveConsoleHost(node)).toBe('192.168.1.10');
  });

  it('returns undefined for cloud nodes without the property', () => {
    const node = createNode({ node_type: 'cloud', properties: {} as any });
    expect(effectiveConsoleHost(node)).toBeUndefined();
  });
});

describe('console type constants', () => {
  it('offers only the console types the server proxies for cloud nodes', () => {
    expect(PROXIED_CLOUD_CONSOLE_TYPES).toEqual(['telnet', 'vnc']);
  });

  it('keeps the terminal types inside the supported web console types', () => {
    for (const type of TERMINAL_CONSOLE_TYPES) {
      expect(SUPPORTED_WEB_CONSOLE_TYPES).toContain(type);
    }
    expect(SUPPORTED_WEB_CONSOLE_TYPES).toContain('vnc');
    expect(SUPPORTED_WEB_CONSOLE_TYPES).toContain('http');
    expect(SUPPORTED_WEB_CONSOLE_TYPES).toContain('https');
  });
});
