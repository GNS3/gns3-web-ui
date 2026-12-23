import { Injectable } from '@angular/core';
import { MapNode } from '../../models/map/map-node';
import { Node } from '../../models/node';
import { Converter } from '../converter';
import { MapLabelToLabelConverter } from './map-label-to-label-converter';
import { MapPortToPortConverter } from './map-port-to-port-converter';

@Injectable()
export class MapNodeToNodeConverter implements Converter<MapNode, Node> {
  constructor(private mapLabelToLabel: MapLabelToLabelConverter, private mapPortToPort: MapPortToPortConverter) {}

  convert(mapNode: MapNode) {
    const node = new Node();
    node.node_id = mapNode.id;
    node.aux = mapNode.aux;
    node.aux_type = mapNode.auxType;
    node.command_line = mapNode.commandLine;
    node.compute_id = mapNode.computeId;
    node.console = mapNode.console;
    node.console_host = mapNode.consoleHost;
    node.console_type = mapNode.consoleType;
    node.first_port_name = mapNode.firstPortName;
    node.height = mapNode.height;
    node.label = mapNode.label ? this.mapLabelToLabel.convert(mapNode.label) : undefined;
    node.locked = mapNode.locked;
    node.name = mapNode.name;
    node.node_directory = mapNode.nodeDirectory;
    node.node_type = mapNode.nodeType;
    node.netmiko_device_type = mapNode.netmikoDeviceType;
    node.config_platform = mapNode.configPlatform;
    node.configuration = mapNode.configuration;
    node.port_name_format = mapNode.portNameFormat;
    node.port_segment_size = mapNode.portSegmentSize;
    node.ports = mapNode.ports ? mapNode.ports.map((mapPort) => this.mapPortToPort.convert(mapPort)) : [];
    node.properties = mapNode.properties;
    node.project_id = mapNode.projectId;
    node.status = mapNode.status;
    node.symbol = mapNode.symbol;
    node.symbol_url = mapNode.symbolUrl;
    node.usage = mapNode.usage;
    node.width = mapNode.width;
    node.x = mapNode.x;
    node.y = mapNode.y;
    node.z = mapNode.z;
    node.missing_image = mapNode.missingImage;
    node.missing_images = mapNode.missingImages;
    return node;
  }
}
