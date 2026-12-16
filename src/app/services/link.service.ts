import { Injectable } from '@angular/core';
import { Node } from '../cartography/models/node';
import { CapturingSettings } from '@models/capturingSettings';
import { FilterDescription } from '@models/filter-description';
import { Link } from '@models/link';
import { LinkNode } from '@models/link-node';
import { Port } from '@models/port';
import { Controller } from '@models/controller';
import { HttpController } from './http-controller.service';
import { MapSettingsService } from './mapsettings.service';

@Injectable()
export class LinkService {
  constructor(private httpController: HttpController, private mapSettingsService: MapSettingsService) {}

  createLink(
    controller: Controller,
    source_node: Node,
    source_port: Port,
    target_node: Node,
    target_port: Port,
    xLabelSourceNode: number,
    yLabelSourceNode: number,
    xLabelTargetNode: number,
    yLabelTargetNode: number
  ) {
    const payload: Pick<Link, 'nodes' | 'link_style'> = {
      nodes: [
        {
          node_id: source_node.node_id,
          port_number: source_port.port_number,
          adapter_number: source_port.adapter_number,
          label: {
            rotation: 0,
            style: 'font-size: 10; font-family: Verdana',
            text: source_port.short_name,
            x: xLabelSourceNode,
            y: yLabelSourceNode,
          },
        },
        {
          node_id: target_node.node_id,
          port_number: target_port.port_number,
          adapter_number: target_port.adapter_number,
          label: {
            rotation: 0,
            style: 'font-size: 10; font-family: Verdana',
            text: target_port.short_name,
            x: xLabelTargetNode,
            y: yLabelTargetNode,
          },
        },
      ],
    };
    if (this.mapSettingsService.hasDefaultLinkStyle()) {
      payload.link_style = this.mapSettingsService.getDefaultLinkStyle();
    }
    return this.httpController.post(controller, `/projects/${source_node.project_id}/links`, payload);
  }

  getLink(controller: Controller, projectId: string, linkId: string) {
    return this.httpController.get<Link>(controller, `/projects/${projectId}/links/${linkId}`);
  }

  deleteLink(controller: Controller, link: Link) {
    return this.httpController.delete(controller, `/projects/${link.project_id}/links/${link.link_id}`);
  }

  updateLink(controller: Controller, link: Link) {
    const payload: Pick<Partial<Link>, 'nodes' | 'filters' | 'suspend' | 'show_filters_icon'> = {};

    if (link.nodes !== undefined) {
      payload.nodes = link.nodes;
    }
    if (link.filters !== undefined) {
      payload.filters = link.filters;
    }
    if (link.suspend !== undefined) {
      payload.suspend = link.suspend;
    }
    if (link.show_filters_icon !== undefined) {
      payload.show_filters_icon = link.show_filters_icon;
    }

    return this.httpController.put<Link>(controller, `/projects/${link.project_id}/links/${link.link_id}`, payload);
  }

  updateLinkStyle(controller: Controller, link: Link) {
    return this.httpController.put<Link>(controller, `/projects/${link.project_id}/links/${link.link_id}`, {
      link_style: link.link_style,
    });
  }

  getAvailableFilters(controller: Controller, link: Link) {
    return this.httpController.get<FilterDescription[]>(
      controller,
      `/projects/${link.project_id}/links/${link.link_id}/available_filters`
    );
  }

  updateNodes(controller: Controller, link: Link, nodes: LinkNode[]) {
    const requestNodes = nodes.map((linkNode) => {
      return {
        node_id: linkNode.node_id,
        port_number: linkNode.port_number,
        adapter_number: linkNode.adapter_number,
        label: {
          rotation: linkNode.label.rotation,
          style: linkNode.label.style,
          text: linkNode.label.text,
          x: Math.round(linkNode.label.x),
          y: Math.round(linkNode.label.y),
        },
      };
    });

    return this.httpController.put(controller, `/projects/${link.project_id}/links/${link.link_id}`, {
      nodes: requestNodes,
    });
  }

  startCaptureOnLink(controller: Controller, link: Link, settings: CapturingSettings) {
    return this.httpController.post<Link>(
      controller,
      `/projects/${link.project_id}/links/${link.link_id}/capture/start`,
      settings
    );
  }

  stopCaptureOnLink(controller: Controller, link: Link) {
    return this.httpController.post(controller, `/projects/${link.project_id}/links/${link.link_id}/capture/stop`, {});
  }

  restartWiresharkCapture(controller: Controller, link: Link) {
    return this.httpController.post<{ status: string; ws_url: string }>(
      controller,
      `/projects/${link.project_id}/links/${link.link_id}/capture/wireshark/restart`,
      {}
    );
  }

  resetLink(controller: Controller, link: Link) {
    return this.httpController.post(controller, `/projects/${link.project_id}/links/${link.link_id}/reset`, {});
  }

  streamPcap(controller: Controller, link: Link) {
    return this.httpController.get(controller, `/projects/${link.project_id}/links/${link.link_id}/capture/stream`);
  }

  downloadPcap(controller: Controller, link: Link) {
    return this.httpController.getBlob(controller, `/projects/${link.project_id}/links/${link.link_id}/capture/file`);
  }
}
