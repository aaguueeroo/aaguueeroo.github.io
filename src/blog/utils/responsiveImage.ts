import { ResponsiveImage } from '../types';

/**
 * The <img> attributes that let the browser download the lightest copy of a blog image that is sharp
 * at `sizes`, the width it is shown at. An image without copies, such as an external URL, keeps its URL.
 */
export function responsiveImageProps(original: string, image: ResponsiveImage | undefined, sizes: string) {
  if (!image) return { src: original };
  return { src: image.src, srcSet: image.srcSet, sizes, width: image.width, height: image.height };
}
