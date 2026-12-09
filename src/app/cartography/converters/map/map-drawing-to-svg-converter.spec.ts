// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { SvgToDrawingConverter } from '../../helpers/svg-to-drawing-converter';
import { TextElement } from '../../models/drawings/text-element';
import { MapDrawing } from '../../models/map/map-drawing';
import { MapDrawingToSvgConverter } from './map-drawing-to-svg-converter';

describe('MapDrawingToSvgConverter text', () => {
  const roundTrip = (textDecoration?: string) => {
    const element = Object.assign(new TextElement(), { text: 'note', text_decoration: textDecoration });
    const svg = new MapDrawingToSvgConverter().convert(Object.assign(new MapDrawing(), { element }));
    return new SvgToDrawingConverter().convert(svg) as TextElement;
  };

  it('keeps & and < in the text through save and reload', () => {
    const element = Object.assign(new TextElement(), { text: 'R1 & R2 if a<b' });
    const svg = new MapDrawingToSvgConverter().convert(Object.assign(new MapDrawing(), { element }));

    expect((new SvgToDrawingConverter().convert(svg) as TextElement).text).toBe('R1 & R2 if a<b');
  });

  it('keeps the text decoration through save and reload', () => {
    expect(roundTrip('underline').text_decoration).toBe('underline');
    expect(roundTrip().text_decoration).toBeUndefined();
  });
});
