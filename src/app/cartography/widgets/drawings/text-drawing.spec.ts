import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { select } from 'd3-selection';
import { FontFixer } from '../../helpers/font-fixer';
import { TextElement } from '../../models/drawings/text-element';
import { MapDrawing } from '../../models/map/map-drawing';
import { TextDrawingWidget } from './text-drawing';

describe('TextDrawingWidget hit area', () => {
  let body: SVGGElement;
  const proto = SVGElement.prototype as any;
  const original = proto.getBBox;

  beforeEach(() => {
    proto.getBBox = () => ({ x: 0, y: 0, width: 120, height: 60 });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    body = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
    document.body.appendChild(svg);
    const element = Object.assign(new TextElement(), { text: 'a\nlonger line', width: 120, height: 60, fill_opacity: 0.5 });
    select(body).datum(Object.assign(new MapDrawing(), { element }));
    const widget = new TextDrawingWidget(new FontFixer());
    widget.draw(select(body) as any);
    widget.draw(select(body) as any);
  });

  afterEach(() => {
    proto.getBBox = original;
    body.ownerSVGElement.remove();
  });

  it('covers the whole text box, under the text', () => {
    const areas = body.querySelectorAll('rect.text_hit_area');
    expect(areas).toHaveLength(1);
    expect(areas[0].getAttribute('width')).toBe('120');
    expect(areas[0].getAttribute('height')).toBe('60');
    expect(areas[0].nextElementSibling.getAttribute('class')).toContain('text_element');
  });

  it('draws the text with its opacity', () => {
    expect(body.querySelector('text').getAttribute('fill-opacity')).toBe('0.5');
  });

  it('passes a double click on to the text, which opens the editor', () => {
    const onDoubleClick = vi.fn();
    body.querySelector('text').addEventListener('dblclick', onDoubleClick);
    body.querySelector('rect.text_hit_area').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(onDoubleClick).toHaveBeenCalledTimes(1);
  });
});
