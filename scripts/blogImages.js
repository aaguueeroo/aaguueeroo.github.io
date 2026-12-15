// Light copies of the blog's images. The covers and screenshots come from Notion at full size, and a
// cover is often a 1.5–2.5 MB PNG, though a post's card shows it at 300×200. Each local image gets WebP
// copies at a few widths, and the browser downloads the smallest one that is sharp on its screen.
//
// A copy that exists is kept, as the fetch script keeps a downloaded image: to remake the copies
// (for another quality, say), delete public/blog-images/optimized/ and run `npm run optimize-blog-images`.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const PUBLIC_DIR = path.join(__dirname, '../public');
export const CONTENT_DIR = path.join(__dirname, '../src/blog/content');
const LOCAL_IMAGES = '/blog-images/';
const COPIES_FOLDER = '/blog-images/optimized/';
const STANDARD_WIDTHS = [480, 800, 1200, 1600];
const WEBP_QUALITY = 80;

/** The widths of the copies of an image `width` px wide: never wider than the image or than 1600 px. */
export function copyWidths(width) {
  const widest = Math.min(width, STANDARD_WIDTHS[STANDARD_WIDTHS.length - 1]);
  // A standard width close to the widest one would weigh nearly as much and look the same.
  const narrower = STANDARD_WIDTHS.filter((w) => w < widest * 0.85);
  return [...narrower, widest];
}

/** The image's width and height as it is shown, after its EXIF rotation. */
async function displayedSize(file) {
  const { width, height, orientation } = await sharp(file).metadata();
  return orientation >= 5 ? { width: height, height: width } : { width, height };
}

/**
 * Makes the WebP copies of a local blog image, such as `/blog-images/post-cover.png`, and returns what
 * an <img> needs to use them: `src`, `srcSet`, and the original's `width` and `height`.
 * Returns null for an image that isn't in public/blog-images, such as an external URL.
 */
export async function makeResponsiveImage(imagePath, { publicDir = PUBLIC_DIR } = {}) {
  if (typeof imagePath !== 'string' || !imagePath.startsWith(LOCAL_IMAGES)) return null;
  const source = path.join(publicDir, imagePath);
  if (!fs.existsSync(source)) return null;

  const { width, height } = await displayedSize(source);
  const name = path.basename(imagePath, path.extname(imagePath));
  const copies = [];
  for (const copyWidth of copyWidths(width)) {
    const copyPath = `${COPIES_FOLDER}${name}-${copyWidth}.webp`;
    const copyFile = path.join(publicDir, copyPath);
    if (!fs.existsSync(copyFile)) {
      fs.mkdirSync(path.dirname(copyFile), { recursive: true });
      await sharp(source)
        .rotate()
        .resize({ width: copyWidth, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, effort: 5 })
        .toFile(copyFile);
    }
    copies.push({ path: copyPath, width: copyWidth });
  }

  // Every browser that shows WebP reads srcset too: `src` is only the copy for anything that doesn't.
  const fallback = copies.find((copy) => copy.width >= 800) ?? copies[copies.length - 1];
  return {
    src: fallback.path,
    srcSet: copies.map((copy) => `${copy.path} ${copy.width}w`).join(', '),
    width,
    height,
  };
}

async function withResponsiveBlocks(blocks, options) {
  const result = [];
  for (const block of blocks) {
    let next = block;
    if (block.type === 'image' && block.image) {
      const url = block.image.type === 'external' ? block.image.external?.url : block.image.file?.url;
      const { responsive: _previous, ...image } = block.image;
      const responsive = await makeResponsiveImage(url, options);
      next = { ...block, image: responsive ? { ...image, responsive } : image };
    }
    if (Array.isArray(block.children)) {
      next = { ...next, children: await withResponsiveBlocks(block.children, options) };
    }
    result.push(next);
  }
  return result;
}

/**
 * Returns the post (or a post's entry in the index) with the light copies of its images:
 * `coverImageSet` for its cover, and `image.responsive` on each of its image blocks.
 */
export async function addResponsiveImages(post, options = {}) {
  const { coverImageSet: _previous, ...rest } = post;
  const coverImageSet = await makeResponsiveImage(post.coverImage, options);
  const result = coverImageSet ? { ...rest, coverImageSet } : rest;
  if (Array.isArray(post.content)) {
    result.content = await withResponsiveBlocks(post.content, options);
  }
  return result;
}

/** Adds the light copies of the images to every post's JSON in `contentDir`, and to the index. */
export async function optimizeBlogContent({ contentDir = CONTENT_DIR, publicDir = PUBLIC_DIR } = {}) {
  const files = fs.readdirSync(contentDir).filter((file) => file.endsWith('.json'));
  for (const file of files) {
    const filePath = path.join(contentDir, file);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    let updated;
    if (Array.isArray(data)) {
      updated = [];
      for (const entry of data) updated.push(await addResponsiveImages(entry, { publicDir }));
    } else {
      updated = await addResponsiveImages(data, { publicDir });
    }
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2));
    console.log(`🖼️  Light image copies recorded in ${file}`);
  }
}
