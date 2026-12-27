import { Injectable } from '@angular/core';

@Injectable()
export class BuiltInTemplatesConfigurationService {
  getCategoriesForCloudNodes() {
    let categories = [
      ['Default', 'guest'],
      ['Routers', 'router'],
      ['Switches', 'switch'],
      ['End devices', 'guest'],
      ['Security devices', 'firewall'],
    ];

    return categories;
  }

  getConsoleTypesForCloudNodes() {
    // Mirror of the server CloudConsoleType enum (gns3server schema). Only telnet
    // and vnc are actually proxied by the server for cloud nodes; the rest stay
    // selectable for legacy data and are flagged in the UI (see
    // getUnsupportedConsoleTypesForCloudNodes).
    return ['telnet', 'ssh', 'vnc', 'spice', 'http', 'https', 'none'];
  }

  getUnsupportedConsoleTypesForCloudNodes() {
    // Cloud console types that are selectable but non-functional: the server
    // proxies only telnet and vnc for cloud nodes, and the web UI has no direct
    // URL action for the others. The dropdowns mark them "(not supported)".
    return ['ssh', 'spice', 'http', 'https'];
  }

  getCategoriesForEthernetHubs() {
    let categories = [
      ['Default', 'guest'],
      ['Routers', 'router'],
      ['Switches', 'switch'],
      ['End devices', 'guest'],
      ['Security devices', 'firewall'],
    ];

    return categories;
  }

  getCategoriesForEthernetSwitches() {
    let categories = [
      ['Default', 'guest'],
      ['Routers', 'router'],
      ['Switches', 'switch'],
      ['End devices', 'guest'],
      ['Security devices', 'firewall'],
    ];

    return categories;
  }

  getConsoleTypesForEthernetSwitches() {
    return ['telnet', 'none'];
  }

  getPortTypesForEthernetSwitches() {
    return ['access', 'dot1q', 'qinq'];
  }

  getEtherTypesForEthernetSwitches() {
    return ['0x8100', '0x88A8', '0x9100', '0x9200'];
  }
}
