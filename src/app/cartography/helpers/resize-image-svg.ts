/**
 * Sets a new size on a saved image drawing. The image data is kept as it is, which is why the svg
 * is edited instead of being built again from the element. Gives the same svg as the desktop GUI.
 */
export function resizeImageSvg(svg: string, width: number, height: number): string {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = document.documentElement;
  const currentWidth = root.getAttribute('width');
  const currentHeight = root.getAttribute('height');
  if (currentWidth === `${width}` && currentHeight === `${height}`) {
    return svg;
  }

  if (!root.hasAttribute('viewBox')) {
    root.setAttribute('viewBox', `0 0 ${currentWidth} ${currentHeight}`);
  }
  root.setAttribute('width', `${width}`);
  root.setAttribute('height', `${height}`);
  root.setAttribute('preserveAspectRatio', 'none');

  // The server saves an image that is a direct child of the svg as a picture file, and builds the
  // svg again with the picture's own size. Inside a group the image and the new size are kept.
  Array.from(root.children)
    .filter((child) => child.nodeName === 'image')
    .forEach((image) => {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      root.replaceChild(group, image);
      group.appendChild(image);
    });
  return new XMLSerializer().serializeToString(document);
}
