import { Injectable } from '@angular/core';
import { CssFixer } from '../../helpers/css-fixer';
import { FontBBoxCalculator } from '../../helpers/font-bbox-calculator';
import { FontFixer } from '../../helpers/font-fixer';
import { MapNode } from '../../models/map/map-node';
import { Node } from '../../models/node';
import { Converter } from '../converter';
import { LabelToMapLabelConverter } from './label-to-map-label-converter';
import { PortToMapPortConverter } from './port-to-map-port-converter';

@Injectable()
export class NodeToMapNodeConverter implements Converter<Node, MapNode> {
  constructor(
    private labelToMapLabel: LabelToMapLabelConverter,
    private portToMapPort: PortToMapPortConverter,
    private fontBBoxCalculator: FontBBoxCalculator,
    private cssFixer: CssFixer,
    private fontFixer: FontFixer
  ) {}

  convert(node: Node) {
    const mapNode = new MapNode();
    mapNode.id = node.node_id;
    mapNode.aux = node.aux;
    mapNode.auxType = node.aux_type;
    mapNode.commandLine = node.command_line;
    mapNode.computeId = node.compute_id;
    mapNode.console = node.console;
    mapNode.consoleHost = node.console_host;
    mapNode.consoleType = node.console_type;
    mapNode.firstPortName = node.first_port_name;
    mapNode.height = node.height;
    mapNode.label = this.labelToMapLabel
      ? this.labelToMapLabel.convert(node.label, { node_id: node.node_id })
      : undefined;
    mapNode.locked = node.locked;
    mapNode.name = node.name;
    mapNode.nodeDirectory = node.node_directory;
    mapNode.nodeType = node.node_type;
    mapNode.netmikoDeviceType = node.netmiko_device_type;
    mapNode.configPlatform = node.config_platform;
    mapNode.configuration = node.configuration;
    mapNode.portNameFormat = node.port_name_format;
    mapNode.portSegmentSize = node.port_segment_size;
    mapNode.ports = node.ports ? node.ports.map((port) => this.portToMapPort.convert(port)) : [];
    mapNode.properties = node.properties;
    mapNode.projectId = node.project_id;
    mapNode.status = node.status;
    mapNode.symbol = node.symbol;
    mapNode.symbolUrl = node.symbol_url;
    mapNode.usage = node.properties.usage; // we are using usage key inside the properties object
    mapNode.width = node.width;
    mapNode.x = node.x;
    mapNode.y = node.y;
    mapNode.z = node.z;
    mapNode.missingImage = node.missing_image;
    mapNode.missingImages = node.missing_images;

    if (mapNode.label !== undefined) {
      const fixedCss = this.cssFixer.fix(mapNode.label.style);
      const fixedFont = this.fontFixer.fixStyles(fixedCss);
      const box = this.fontBBoxCalculator.calculate(mapNode.label.text, fixedFont);

      if (node.label.x === null || node.label.y === null) {
        mapNode.label.x = node.width / 2 - box.width / 2 + 3;
        mapNode.label.y = -8;
      }
    }
    return mapNode;
  }
}
