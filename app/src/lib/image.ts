import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as VideoThumbnails from 'expo-video-thumbnails';

// Photo width and height are made multiples of this many pixels, the tile
// size some vision models read images in.
export const IMAGE_TILE = 28;

// Largest photo kept, in pixels: 4032 x 2268 (16:9, both multiples of 28).
// The long side and the short side are limited separately, so portrait and
// landscape photos are treated the same.
export const MAX_LONG_SIDE = 4032;
export const MAX_SHORT_SIDE = 2268;

export type PreparedImage = { uri: string; base64: string; width: number; height: number; mimeType: 'image/jpeg' };

/**
 * Fit a photo within 4032 x 2268 and make its width and height multiples of
 * IMAGE_TILE, then encode it as JPEG with base64 for /api/observe. A larger
 * photo is scaled down, keeping its shape. Then up to 27 pixels per side are
 * cut evenly from the edges, so the subject stays centered.
 * Throws if the photo is smaller than one tile.
 */
export async function prepareImage(uri: string): Promise<PreparedImage> {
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
  if (width === 0 || height === 0) throw new Error('too_small');

  let context = ImageManipulator.manipulate(image);
  if (scale < 1) context = context.resize({ width: scaledWidth, height: scaledHeight });
  if (width !== scaledWidth || height !== scaledHeight) {
    context = context.crop({
      originX: Math.floor((scaledWidth - width) / 2),
      originY: Math.floor((scaledHeight - height) / 2),
      width,
      height,
    });
  }
  const result = await context.renderAsync();
  const saved = await result.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('encode');
  return { uri: saved.uri, base64: saved.base64, width: saved.width, height: saved.height, mimeType: 'image/jpeg' };
}

/**
 * Take `n` still frames spread evenly through a video, like the website does.
 * Only these stills are used; the video and its audio are never sent.
 */
export async function videoFrames(uri: string, durationMs: number | null | undefined, n: number): Promise<PreparedImage[]> {
  const dur = durationMs && durationMs > 0 ? durationMs : 0;
  const count = dur ? n : 1;
  const out: PreparedImage[] = [];
  for (let i = 0; i < count; i++) {
    const time = dur ? Math.round((dur * (i + 0.5)) / count) : 100;
    const frame = await VideoThumbnails.getThumbnailAsync(uri, { time, quality: 0.85 });
    out.push(await prepareImage(frame.uri));
  }
  return out;
}

// Marketplace photos: at most 1600 px on the long side, JPEG, small enough for a feed.
export async function prepareListingPhoto(uri: string): Promise<PreparedImage> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  let context = ImageManipulator.manipulate(image);
  if (scale < 1) context = context.resize({ width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new Error('encode');
  return { uri: saved.uri, base64: saved.base64, width: saved.width, height: saved.height, mimeType: 'image/jpeg' };
}
