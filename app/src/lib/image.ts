import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Photo width and height are made multiples of this many pixels, the tile
// size some vision models read images in.
export const IMAGE_TILE = 28;

// Largest photo kept, in pixels: 4032 x 2268 (16:9, both multiples of 28).
// The long side and the short side are limited separately, so portrait and
// landscape photos are treated the same.
export const MAX_LONG_SIDE = 4032;
export const MAX_SHORT_SIDE = 2268;

export type TrimmedImage = { uri: string; width: number; height: number; mimeType: string };

/**
 * Fit a photo within 4032 x 2268 and make its width and height multiples of
 * IMAGE_TILE. A larger photo is scaled down, keeping its shape. Then up to 27
 * pixels per side are cut evenly from the edges, so the subject stays centered.
 * Throws if the photo is smaller than one tile.
 */
export async function trimToTile(uri: string, mimeType?: string): Promise<TrimmedImage> {
  // Measure the decoded image rather than trusting the picker, so a rotated
  // photo is measured the way it is shown.
  const image = await ImageManipulator.manipulate(uri).renderAsync();

  const long = Math.max(image.width, image.height);
  const short = Math.min(image.width, image.height);
  const scale = Math.min(1, MAX_LONG_SIDE / long, MAX_SHORT_SIDE / short);
  const scaledWidth = Math.round(image.width * scale);
  const scaledHeight = Math.round(image.height * scale);

  const width = Math.floor(scaledWidth / IMAGE_TILE) * IMAGE_TILE;
  const height = Math.floor(scaledHeight / IMAGE_TILE) * IMAGE_TILE;

  if (width === 0 || height === 0) {
    throw new Error(`Photo is too small. It must be at least ${IMAGE_TILE} pixels on each side.`);
  }
  if (width === image.width && height === image.height) {
    return { uri, width, height, mimeType: mimeType ?? 'image/jpeg' };
  }

  let context = ImageManipulator.manipulate(image);
  if (scale < 1) {
    context = context.resize({ width: scaledWidth, height: scaledHeight });
  }
  const result = await context
    .crop({
      originX: Math.floor((scaledWidth - width) / 2),
      originY: Math.floor((scaledHeight - height) / 2),
      width,
      height,
    })
    .renderAsync();
  const saved = await result.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, width: saved.width, height: saved.height, mimeType: 'image/jpeg' };
}
