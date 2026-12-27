import { describe, it, expect, beforeEach } from 'vitest';
import { InfoService } from './info.service';
import { Node } from '../cartography/models/node';
import { Controller } from '@models/controller';
import { Port } from '@models/port';

describe('InfoService', () => {
  let service: InfoService;
  let mockController: Controller;
  let mockNode: Node;
  let mockPorts: Port[];

  beforeEach(() => {
    service = new InfoService();

    // Mock Controller
    mockController = {
      id: 1,
      authToken: '',
      name: 'Test Controller',
      location: 'local',
      host: 'localhost',
      port: 3080,
      path: '',
      ubridge_path: '',
      status: 'running',
      protocol: 'http:',
      username: '',
      password: '',
      tokenExpired: false,
    } as Controller;

    // Mock Ports
    mockPorts = [
      { name: 'eth0', link_type: 'ethernet', port_number: 0, mac_address: 'aa:bb:cc:dd:ee:ff' } as Port,
      { name: 'eth1', link_type: 'ethernet', port_number: 1 } as Port,
      { name: 'serial0', link_type: 'serial', port_number: 0 } as Port,
    ];

    // Mock Node
    mockNode = {
      node_id: 'test-node-uuid',
      name: 'Test Node',
      node_type: 'qemu',
      status: 'started',
      console: 5000,
      console_type: 'telnet',
      command_line: 'qemu-system-x86_64 -m 1024',
      ports: mockPorts,
    } as Node;
  });

  describe('Service Creation', () => {
    it('should create the service', () => {
      expect(service).toBeTruthy();
    });

    it('should be instance of InfoService', () => {
      expect(service).toBeInstanceOf(InfoService);
    });
  });

  describe('getInfoAboutNode', () => {
    describe('Always-On Node Types', () => {
      it.each([
        ['cloud', 'Cloud'],
        ['nat', 'NAT'],
        ['ethernet_hub', 'Ethernet hub'],
        ['ethernet_switch', 'Ethernet switch'],
        ['frame_relay_switch', 'Frame relay switch'],
        ['atm_switch', 'ATM switch'],
        ['dynamips', 'Dynamips router'],
        ['iou', 'IOU device'],
      ])('should report %s as always on', (nodeType, label) => {
        const node = { ...mockNode, node_type: nodeType };
        const result = service.getInfoAboutNode(node, mockController);

        expect(result.alwaysOn).toBe(true);
        expect(result.statusLabel).toBe('Always on');
        expect(result.nodeType).toBe(nodeType);
        expect(result.nodeTypeLabel).toBe(label);
      });

      it('should recognize ethernet hub with underscore spelling (regression)', () => {
        // GNS3 API emits 'ethernet_hub'; a legacy hyphen check silently matched nothing.
        const hubNode = { ...mockNode, node_type: 'ethernet_hub' as any, name: 'Hub1' };
        const result = service.getInfoAboutNode(hubNode, mockController);

        expect(result.alwaysOn).toBe(true);
        expect(result.nodeTypeLabel).toBe('Ethernet hub');
      });
    });

    describe('Status-Bearing Node Types', () => {
      it.each([
        ['docker', 'Docker container'],
        ['qemu', 'QEMU VM'],
        ['vpcs', 'VPCS host'],
      ])('should report %s status', (nodeType, label) => {
        const node = { ...mockNode, node_type: nodeType, status: 'started' };
        const result = service.getInfoAboutNode(node, mockController);

        expect(result.alwaysOn).toBe(false);
        expect(result.status).toBe('started');
        expect(result.statusLabel).toBe('Started');
        expect(result.nodeTypeLabel).toBe(label);
      });

      it('should show stopped status', () => {
        const dockerNode = { ...mockNode, node_type: 'docker' as any, status: 'stopped' };
        const result = service.getInfoAboutNode(dockerNode, mockController);

        expect(result.statusLabel).toBe('Stopped');
      });

      it('should show suspended status', () => {
        const qemuNode = { ...mockNode, node_type: 'qemu' as any, status: 'suspended' };
        const result = service.getInfoAboutNode(qemuNode, mockController);

        expect(result.statusLabel).toBe('Suspended');
      });

      it('should fall back to the raw status string for unknown statuses', () => {
        const unknownNode = { ...mockNode, node_type: 'unknown-type' as any, status: 'running' };
        const result = service.getInfoAboutNode(unknownNode, mockController);

        expect(result.statusLabel).toBe('running');
      });
    });

    describe('Controller Information', () => {
      it('should include controller id, name and port', () => {
        const result = service.getInfoAboutNode(mockNode, mockController);

        expect(result.controller).toEqual({ id: 1, name: 'Test Controller', port: 3080 });
      });

      it('should include node ID', () => {
        const result = service.getInfoAboutNode(mockNode, mockController);

        expect(result.nodeId).toBe('test-node-uuid');
      });

      it('should work with different controllers', () => {
        const customController = { ...mockController, port: 8080, name: 'Custom Controller' };
        const result = service.getInfoAboutNode(mockNode, customController);

        expect(result.controller).toEqual({ id: 1, name: 'Custom Controller', port: 8080 });
      });
    });

    describe('Console Information', () => {
      it('should include console info when console_type is telnet', () => {
        const result = service.getInfoAboutNode(mockNode, mockController);

        expect(result.console).toEqual({ port: 5000, type: 'telnet' });
      });

      it('should include console info when console_type is other types', () => {
        const nodeWithConsole = { ...mockNode, console_type: 'serial' };
        const result = service.getInfoAboutNode(nodeWithConsole, mockController);

        expect(result.console).toEqual({ port: 5000, type: 'serial' });
      });

      it('should not include console info when console_type is none', () => {
        const nodeWithoutConsole = { ...mockNode, console_type: 'none' };
        const result = service.getInfoAboutNode(nodeWithoutConsole, mockController);

        expect(result.console).toBeNull();
      });

      it('should not include console info when console_type is null', () => {
        const nodeWithoutConsole = { ...mockNode, console_type: 'null' };
        const result = service.getInfoAboutNode(nodeWithoutConsole, mockController);

        expect(result.console).toBeNull();
      });

      it('should not include console info when console_type is empty', () => {
        const nodeWithoutConsole = { ...mockNode, console_type: '' };
        const result = service.getInfoAboutNode(nodeWithoutConsole, mockController);

        expect(result.console).toBeNull();
      });
    });

    describe('Ports Information', () => {
      it('should map all ports', () => {
        const result = service.getInfoAboutNode(mockNode, mockController);

        expect(result.ports).toEqual([
          { name: 'eth0', linkType: 'ethernet', macAddress: 'aa:bb:cc:dd:ee:ff' },
          { name: 'eth1', linkType: 'ethernet' },
          { name: 'serial0', linkType: 'serial' },
        ]);
      });

      it('should handle empty ports array', () => {
        const nodeWithoutPorts = { ...mockNode, ports: [] };
        const result = service.getInfoAboutNode(nodeWithoutPorts, mockController);

        expect(result.ports).toEqual([]);
        expect(result.nodeId).toBe('test-node-uuid');
      });

      it('should handle ports with different link types', () => {
        const customPorts = [
          { name: 'gi0/0', link_type: 'gigabitethernet' } as Port,
          { name: 'fa0/0', link_type: 'fastethernet' } as Port,
        ];
        const nodeWithCustomPorts = { ...mockNode, ports: customPorts };
        const result = service.getInfoAboutNode(nodeWithCustomPorts, mockController);

        expect(result.ports).toEqual([
          { name: 'gi0/0', linkType: 'gigabitethernet' },
          { name: 'fa0/0', linkType: 'fastethernet' },
        ]);
      });
    });
  });

  describe('getCommandLine', () => {
    describe('Unsupported Node Types', () => {
      it.each([
        'cloud',
        'nat',
        'ethernet_hub',
        'ethernet_switch',
        'frame_relay_switch',
        'atm_switch',
        'dynamips',
        'iou',
      ])('should return unsupported info for %s node', (nodeType) => {
        const node = { ...mockNode, node_type: nodeType, command_line: 'ignored' };
        const result = service.getCommandLine(node);

        expect(result.kind).toBe('unsupported');
        expect(result.commandLine).toBe('');
        expect(result.message).toBe('Command line information is not supported for this type of node.');
      });
    });

    describe('Supported Node Types', () => {
      it('should return command line for Docker node when available', () => {
        const dockerNode = {
          ...mockNode,
          node_type: 'docker' as any,
          command_line: 'docker run -it ubuntu',
        };
        const result = service.getCommandLine(dockerNode);

        expect(result.kind).toBe('available');
        expect(result.commandLine).toBe('docker run -it ubuntu');
        expect(result.message).toBe('');
      });

      it('should return start message for Docker node when command line is empty', () => {
        const dockerNode = {
          ...mockNode,
          node_type: 'docker' as any,
          command_line: undefined,
        };
        const result = service.getCommandLine(dockerNode);

        expect(result.kind).toBe('not-running');
        expect(result.commandLine).toBe('');
        expect(result.message).toBe('Please start the node in order to get the command line information.');
      });

      it.each([
        ['qemu', 'qemu-system-x86_64 -m 2048'],
        ['vpcs', 'vpcs -p 5000'],
      ])('should return command line for %s node when available', (nodeType, commandLine) => {
        const node = { ...mockNode, node_type: nodeType, command_line: commandLine };
        const result = service.getCommandLine(node);

        expect(result.kind).toBe('available');
        expect(result.commandLine).toBe(commandLine);
      });

      it('should return start message for supported nodes without command line', () => {
        const qemuNode = {
          ...mockNode,
          node_type: 'qemu' as any,
          command_line: undefined,
        };
        const result = service.getCommandLine(qemuNode);

        expect(result.kind).toBe('not-running');
        expect(result.message).toBe('Please start the node in order to get the command line information.');
      });
    });
  });

  describe('getNodeApiInfo', () => {
    // A function on purpose: describe-level constants evaluate before beforeEach
    // initializes mockNode, so a spread captured here would lose node_id.
    const nodeWithProject = () => ({ ...mockNode, project_id: 'test-project-uuid' }) as Node;
    const nodePath = '/v3/projects/test-project-uuid/nodes/test-node-uuid';
    const baseUrl = 'http://localhost:3080/v3';
    const nodeUrl = 'http://localhost:3080/v3/projects/test-project-uuid/nodes/test-node-uuid';

    const findEndpoint = (result: any, method: string, path: string) =>
      result.groups.flatMap((group: any) => group.endpoints).find((e: any) => e.method === method && e.path === path);

    describe('Base URL', () => {
      it('should compose the base URL from controller protocol, host, port and the API version', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);

        expect(result.baseUrl).toBe(baseUrl);
      });

      it('should default to http when the controller protocol is missing', () => {
        const controllerWithoutProtocol = { ...mockController, protocol: undefined } as unknown as Controller;
        const result = service.getNodeApiInfo(nodeWithProject(), controllerWithoutProtocol);

        expect(result.baseUrl).toBe(baseUrl);
      });

      it('should keep https controllers', () => {
        const httpsController = { ...mockController, protocol: 'https:' as const, port: 8443 };
        const result = service.getNodeApiInfo(nodeWithProject(), httpsController);

        expect(result.baseUrl).toBe('https://localhost:8443/v3');
      });
    });

    describe('Endpoint groups', () => {
      it('should expose the node CRUD endpoints with real project and node IDs', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);
        const nodeGroup = result.groups.find((group) => group.label === 'Node');

        expect(nodeGroup.endpoints.map((e) => `${e.method} ${e.path}`)).toEqual([
          `GET ${nodePath}`,
          `PUT ${nodePath}`,
          `DELETE ${nodePath}`,
          `POST ${nodePath}/duplicate`,
        ]);
      });

      it('should expose power management endpoints for status-bearing node types', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);
        const powerGroup = result.groups.find((group) => group.label === 'Power management');

        expect(powerGroup.endpoints.map((e) => `${e.method} ${e.path}`)).toEqual([
          `POST ${nodePath}/start`,
          `POST ${nodePath}/stop`,
          `POST ${nodePath}/suspend`,
          `POST ${nodePath}/reload`,
        ]);
      });

      it.each(['cloud', 'nat', 'ethernet_switch', 'dynamips', 'iou'])(
        'should omit power management endpoints for always-on %s nodes',
        (nodeType) => {
          const alwaysOnNode = { ...nodeWithProject(), node_type: nodeType } as Node;
          const result = service.getNodeApiInfo(alwaysOnNode, mockController);

          expect(result.groups.find((group) => group.label === 'Power management')).toBeUndefined();
        },
      );

      it('should expose links, files and isolation endpoints', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);
        const linksGroup = result.groups.find((group) => group.label === 'Links and files');

        expect(linksGroup.endpoints.map((e) => `${e.method} ${e.path}`)).toEqual([
          `GET ${nodePath}/links`,
          `GET ${nodePath}/files`,
          `POST ${nodePath}/isolate`,
          `POST ${nodePath}/unisolate`,
        ]);
      });

      it('should only show the curated groups in order', () => {
        const statusBearingResult = service.getNodeApiInfo(nodeWithProject(), mockController);
        expect(statusBearingResult.groups.map((group) => group.label)).toEqual([
          'Node',
          'Power management',
          'Links and files',
        ]);

        const alwaysOnResult = service.getNodeApiInfo(
          { ...nodeWithProject(), node_type: 'cloud' } as Node,
          mockController,
        );
        expect(alwaysOnResult.groups.map((group) => group.label)).toEqual(['Node', 'Links and files']);
      });
    });

    describe('Curl commands', () => {
      it('should build absolute curl commands with the authentication placeholder', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);
        const start = findEndpoint(result, 'POST', `${nodePath}/start`);

        expect(start.curl).toBe(`curl -X POST "${nodeUrl}/start" -H "Authorization: Bearer $GNS3_API_KEY"`);
      });

      it('should include a JSON body example and content type on the update endpoint', () => {
        const result = service.getNodeApiInfo(nodeWithProject(), mockController);
        const update = findEndpoint(result, 'PUT', nodePath);

        expect(update.curl).toBe(
          `curl -X PUT "${nodeUrl}" -H "Authorization: Bearer $GNS3_API_KEY" ` +
            `-H "Content-Type: application/json" -d '{"name": "new-name"}'`,
        );
      });

      it('should never embed controller credentials in curl commands', () => {
        const controllerWithSecrets = { ...mockController, password: 's3cret-pass', authToken: 'jwt-secret-token' };
        const result = service.getNodeApiInfo(nodeWithProject(), controllerWithSecrets);
        const curls = result.groups.flatMap((group) => group.endpoints).map((e) => e.curl);

        expect(curls.length).toBeGreaterThan(0);
        for (const curl of curls) {
          expect(curl).toContain('$GNS3_API_KEY');
          expect(curl).not.toContain('s3cret-pass');
          expect(curl).not.toContain('jwt-secret-token');
        }
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle node with empty name', () => {
      const nodeWithEmptyName = { ...mockNode, name: '' };
      const result = service.getInfoAboutNode(nodeWithEmptyName, mockController);

      expect(result.nodeId).toBe('test-node-uuid');
      expect(result.nodeTypeLabel).toBe('QEMU VM');
    });

    it('should handle controller with special characters in name', () => {
      const controllerWithSpecialName = {
        ...mockController,
        name: 'Controller (Test) #1',
      };
      const result = service.getInfoAboutNode(mockNode, controllerWithSpecialName);

      expect(result.controller.name).toBe('Controller (Test) #1');
    });

    it('should handle node with very long command line', () => {
      const longCommandLine = 'qemu-system-x86_64 ' + '-m 1024 '.repeat(100);
      const nodeWithLongCmd = {
        ...mockNode,
        command_line: longCommandLine,
      };
      const result = service.getCommandLine(nodeWithLongCmd);

      expect(result.kind).toBe('available');
      expect(result.commandLine).toBe(longCommandLine);
    });

    it('should handle ports with null or undefined properties gracefully', () => {
      const portsWithIssues = [
        { name: 'eth0', link_type: null as any },
        { name: 'eth1', link_type: undefined as any },
      ];
      const nodeWithIssuePorts = { ...mockNode, ports: portsWithIssues } as unknown as Node;
      const result = service.getInfoAboutNode(nodeWithIssuePorts, mockController);

      expect(result.ports).toEqual([
        { name: 'eth0', linkType: '' },
        { name: 'eth1', linkType: '' },
      ]);
    });
  });
});
