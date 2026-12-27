import { Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Node } from '../cartography/models/node';
import { Controller } from '@models/controller';

/** Node types that have no start/stop lifecycle. Underscore spelling per GNS3 API. */
const ALWAYS_ON_NODE_TYPES = new Set<string>([
  'cloud',
  'nat',
  'ethernet_hub',
  'ethernet_switch',
  'frame_relay_switch',
  'atm_switch',
  'dynamips',
  'iou',
]);

const NODE_TYPE_LABELS: Record<string, string> = {
  cloud: 'Cloud',
  nat: 'NAT',
  ethernet_hub: 'Ethernet hub',
  ethernet_switch: 'Ethernet switch',
  frame_relay_switch: 'Frame relay switch',
  atm_switch: 'ATM switch',
  docker: 'Docker container',
  dynamips: 'Dynamips router',
  iou: 'IOU device',
  qemu: 'QEMU VM',
  vpcs: 'VPCS host',
};

const STATUS_LABELS: Record<string, string> = {
  started: 'Started',
  stopped: 'Stopped',
  suspended: 'Suspended',
};

export interface NodeInfoConsole {
  port: number;
  type: string;
}

export interface NodeInfoController {
  id: number | string;
  name: string;
  port: number;
}

export interface NodeInfoPort {
  name: string;
  linkType: string;
  macAddress?: string;
}

export interface NodeInfo {
  status: string;
  statusLabel: string;
  alwaysOn: boolean;
  nodeType: string;
  nodeTypeLabel: string;
  nodeId: string;
  console: NodeInfoConsole | null;
  controller: NodeInfoController;
  ports: NodeInfoPort[];
}

export type NodeCommandLineKind = 'available' | 'unsupported' | 'not-running';

export interface NodeCommandLineInfo {
  kind: NodeCommandLineKind;
  commandLine: string;
  message: string;
}

export type NodeApiMethod = 'GET' | 'PUT' | 'POST' | 'DELETE';

export interface NodeApiEndpoint {
  method: NodeApiMethod;
  label: string;
  /** Versioned path with the real project and node IDs, relative to the base URL. */
  path: string;
  /** Ready-to-use curl command with an authentication placeholder instead of real credentials. */
  curl: string;
}

export interface NodeApiEndpointGroup {
  label: string;
  endpoints: NodeApiEndpoint[];
}

export interface NodeApiInfo {
  baseUrl: string;
  groups: NodeApiEndpointGroup[];
}

@Injectable()
export class InfoService {
  getInfoAboutNode(node: Node, controller: Controller): NodeInfo {
    const alwaysOn = ALWAYS_ON_NODE_TYPES.has(node.node_type);
    return {
      status: node.status,
      statusLabel: alwaysOn ? 'Always on' : (STATUS_LABELS[node.status] ?? node.status),
      alwaysOn,
      nodeType: node.node_type,
      nodeTypeLabel: NODE_TYPE_LABELS[node.node_type] ?? node.node_type,
      nodeId: node.node_id,
      console:
        node.console_type && node.console_type !== 'none' && node.console_type !== 'null'
          ? { port: node.console, type: node.console_type }
          : null,
      controller: { id: controller.id, name: controller.name, port: controller.port },
      ports: node.ports.map((port) => ({
        name: port.name,
        linkType: port.link_type ?? '',
        macAddress: port.mac_address,
      })),
    };
  }

  getCommandLine(node: Node): NodeCommandLineInfo {
    if (ALWAYS_ON_NODE_TYPES.has(node.node_type)) {
      return {
        kind: 'unsupported',
        commandLine: '',
        message: 'Command line information is not supported for this type of node.',
      };
    }
    if (node.command_line) {
      return { kind: 'available', commandLine: node.command_line, message: '' };
    }
    return {
      kind: 'not-running',
      commandLine: '',
      message: 'Please start the node in order to get the command line information.',
    };
  }

  getNodeApiInfo(node: Node, controller: Controller): NodeApiInfo {
    const version = environment.current_version;
    const protocol = controller.protocol || 'http:';
    const baseUrl = `${protocol}//${controller.host}:${controller.port}/${version}`;
    const nodeUrl = `${baseUrl}/projects/${node.project_id}/nodes/${node.node_id}`;
    const nodePath = `/${version}/projects/${node.project_id}/nodes/${node.node_id}`;
    const authHeader = '-H "Authorization: Bearer $GNS3_API_KEY"';

    const endpoint = (method: NodeApiMethod, label: string, suffix: string, body?: string): NodeApiEndpoint => {
      const curl = [
        `curl -X ${method} "${nodeUrl}${suffix}"`,
        authHeader,
        ...(body ? ['-H "Content-Type: application/json"', `-d '${body}'`] : []),
      ].join(' ');
      return { method, label, path: `${nodePath}${suffix}`, curl };
    };

    const groups: NodeApiEndpointGroup[] = [
      {
        label: 'Node',
        endpoints: [
          endpoint('GET', 'Get node details', ''),
          endpoint('PUT', 'Update node properties', '', '{"name": "new-name"}'),
          endpoint('DELETE', 'Delete the node', ''),
          endpoint('POST', 'Duplicate the node', '/duplicate'),
        ],
      },
    ];

    // Power operations are rejected for always-on node types, so their group is omitted.
    if (!ALWAYS_ON_NODE_TYPES.has(node.node_type)) {
      groups.push({
        label: 'Power management',
        endpoints: [
          endpoint('POST', 'Start the node', '/start'),
          endpoint('POST', 'Stop the node', '/stop'),
          endpoint('POST', 'Suspend the node', '/suspend'),
          endpoint('POST', 'Reload the node', '/reload'),
        ],
      });
    }

    groups.push({
      label: 'Links and files',
      endpoints: [
        endpoint('GET', "List the node's links", '/links'),
        endpoint('GET', "List the node's files", '/files'),
        endpoint('POST', 'Isolate the node (suspend its links)', '/isolate'),
        endpoint('POST', 'Unisolate the node (resume its links)', '/unisolate'),
      ],
    });

    return { baseUrl, groups };
  }
}
