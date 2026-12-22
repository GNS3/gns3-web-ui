/**
 * Sets a new size on a saved image drawing. The image data is kept as it is, which is why the svg
 * is edited instead of being built again from the element.
 */
export function resizeImageSvg(svg: string, width: number, height: number): string {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = document.documentElement;
  [root, ...Array.from(root.getElementsByTagName('image'))].forEach((element) => {
    element.setAttribute('width', `${width}`);
    element.setAttribute('height', `${height}`);
  });
  return new XMLSerializer().serializeToString(document);
}
