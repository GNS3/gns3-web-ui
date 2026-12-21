import { describe, expect, it } from 'vitest';
import { resizeImageSvg } from './resize-image-svg';

describe('resizeImageSvg', () => {
  it('changes the size and keeps the image data', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="10" height="20">' +
      '<image width="10" height="20" xlink:href="data:image/png;base64,AAAA"/></svg>';
    const result = resizeImageSvg(svg, 30, 40);
    expect(result.match(/width="30"/g)).toHaveLength(2);
    expect(result.match(/height="40"/g)).toHaveLength(2);
    expect(result).toContain('data:image/png;base64,AAAA');
  });
});
