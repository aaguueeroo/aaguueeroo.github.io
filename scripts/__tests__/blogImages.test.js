// @vitest-environment node
import fs from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addResponsiveImages, copyWidths, makeResponsiveImage } from "../blogImages.js";

const root = path.resolve(__dirname, "../..");
const heavyCover = path.join(root, "public/blog-images/flatto-learning-in-public-1-cover.png");
const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-images-"));
afterAll(() => fs.rmSync(publicDir, { recursive: true, force: true }));

beforeAll(async () => {
  fs.mkdirSync(path.join(publicDir, "blog-images"));
  fs.copyFileSync(heavyCover, path.join(publicDir, "blog-images/cover.png"));
  await sharp({ create: { width: 184, height: 120, channels: 3, background: "#3366cc" } })
    .png()
    .toFile(path.join(publicDir, "blog-images/small.png"));
});

const copyFile = (copyPath) => path.join(publicDir, copyPath);

describe("copyWidths", () => {
  it("never makes a copy wider than the image or than 1600 px", () => {
    expect(copyWidths(184)).toEqual([184]);
    expect(copyWidths(1532)).toEqual([480, 800, 1200, 1532]);
    expect(copyWidths(3000)).toEqual([480, 800, 1200, 1600]);
  });

  it("skips a standard width too close to the widest copy to be worth it", () => {
    expect(copyWidths(1332)).toEqual([480, 800, 1332]);
  });
});

describe("makeResponsiveImage", () => {
  it("turns a heavy cover into light WebP copies the browser chooses from", async () => {
    const image = await makeResponsiveImage("/blog-images/cover.png", { publicDir });

    expect(image).toEqual({
      src: "/blog-images/optimized/cover-800.webp",
      srcSet: [480, 800, 1200, 1532].map((w) => `/blog-images/optimized/cover-${w}.webp ${w}w`).join(", "),
      width: 1532,
      height: 1024,
    });
    const card = await sharp(copyFile("/blog-images/optimized/cover-480.webp")).metadata();
    expect(card).toMatchObject({ format: "webp", width: 480 });
    // A card's copy is a small fraction of the 2.3 MB original.
    expect(fs.statSync(copyFile("/blog-images/optimized/cover-480.webp")).size).toBeLessThan(60 * 1024);
  });

  it("keeps the copies it has already made", async () => {
    const copy = copyFile("/blog-images/optimized/cover-800.webp");
    fs.writeFileSync(copy, "already made");

    await makeResponsiveImage("/blog-images/cover.png", { publicDir });

    expect(fs.readFileSync(copy, "utf8")).toBe("already made");
    fs.rmSync(copy);
  });

  it("never enlarges a small image", async () => {
    const image = await makeResponsiveImage("/blog-images/small.png", { publicDir });
    expect(image).toMatchObject({ srcSet: "/blog-images/optimized/small-184.webp 184w", width: 184, height: 120 });
  });

  it("leaves external and missing images alone", async () => {
    expect(await makeResponsiveImage("https://images.unsplash.com/photo.jpg", { publicDir })).toBeNull();
    expect(await makeResponsiveImage("/blog-images/missing.png", { publicDir })).toBeNull();
    expect(await makeResponsiveImage(undefined, { publicDir })).toBeNull();
  });
});

describe("addResponsiveImages", () => {
  const imageBlock = (url, type = "file") => ({ type: "image", image: { type, [type]: { url }, caption: [] } });

  it("adds the copies of the cover and of every image block, nested ones too", async () => {
    const post = {
      slug: "post",
      coverImage: "/blog-images/small.png",
      content: [
        imageBlock("/blog-images/small.png"),
        { type: "column_list", children: [{ type: "column", children: [imageBlock("/blog-images/small.png")] }] },
        imageBlock("https://example.com/photo.png", "external"),
      ],
    };

    const result = await addResponsiveImages(post, { publicDir });

    expect(result.coverImageSet.srcSet).toBe("/blog-images/optimized/small-184.webp 184w");
    expect(result.content[0].image.responsive.width).toBe(184);
    expect(result.content[1].children[0].children[0].image.responsive.width).toBe(184);
    expect(result.content[2].image).not.toHaveProperty("responsive");
    expect(result.content[0].image.file.url).toBe("/blog-images/small.png");
  });

  it("drops copies recorded for an image that is no longer local", async () => {
    const stale = { src: "/blog-images/optimized/old-480.webp", srcSet: "", width: 1, height: 1 };
    const result = await addResponsiveImages(
      { coverImage: "https://picsum.photos/seed/post/800/400", coverImageSet: stale },
      { publicDir },
    );
    expect(result).not.toHaveProperty("coverImageSet");
  });
});
