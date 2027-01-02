import { describe, expect, it } from 'vitest';
import { resizeImageSvg } from './resize-image-svg';

describe('resizeImageSvg', () => {
  const image = '<image width="10" height="20" xlink:href="data:image/png;base64,AAAA"/>';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="10" height="20">' +
    `${image}</svg>`;

  it('changes the size, also a second time, and keeps the image in one group', () => {
    const result = resizeImageSvg(resizeImageSvg(svg, 30, 40), 50, 60);
    expect(result).toContain('width="50" height="60" viewBox="0 0 10 20" preserveAspectRatio="none"');
    expect(result).toContain(`><g>${image}</g></svg>`);
  });

  it('keeps the svg as it is when the size does not change', () => {
    expect(resizeImageSvg(svg, 10, 20)).toBe(svg);
  });
});
