// @vitest-environment jsdom

import { select } from 'd3-selection';
import { describe, expect, it } from 'vitest';

import { MapLink } from '../models/map/map-link';
import { LinkWidget } from './link';

function createWidget(): LinkWidget {
  const noop = { draw: () => undefined };
  return new LinkWidget(
    { linkTranslation: () => ({ dx: 0, dy: 0 }) } as any,
    noop as any,
    noop as any,
    { isSelected: () => false } as any,
    noop as any,
    noop as any,
    {} as any,
    { itemChanged: { subscribe: () => ({ unsubscribe: () => undefined }) } } as any,
    { redrawArrows: () => undefined } as any,
  );
}

function createView(link: Partial<MapLink>) {
  const mapLink = {
    id: 'link-1',
    source: { x: 0, y: 0 },
    target: { x: 100, y: 0 },
    suspend: false,
    filters: {},
    ...link,
  } as MapLink;
  return select(document.body).append('svg').append('g').datum(mapLink) as any;
}

describe('LinkWidget', () => {
  it('draws the capture icon on the first draw of a capturing link and keeps one icon on redraw', () => {
    const widget = createWidget();
    const view = createView({ capturing: true });

    widget.draw(view);
    expect(view.selectAll('g.capture-icon').size()).toBe(1);

    widget.draw(view);
    expect(view.selectAll('g.capture-icon').size()).toBe(1);
  });
});
