// @vitest-environment node
import fs from "fs";
import os from "os";
import path from "path";
import type { IncomingMessage, ServerResponse } from "http";
import { afterAll, describe, expect, it, vi } from "vitest";
import { folderIndexMiddleware } from "../folderIndexPages";

const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "folder-index-"));
fs.mkdirSync(path.join(publicDir, "chotos"));
fs.writeFileSync(path.join(publicDir, "chotos/index.html"), "<title>Chotos</title>");
fs.writeFileSync(path.join(publicDir, "chotos/landing.css"), "");
afterAll(() => fs.rmSync(publicDir, { recursive: true, force: true }));

const handle = folderIndexMiddleware([publicDir]);

const request = (url: string, method = "GET") => {
  const req = { url, method } as IncomingMessage;
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    setHeader: (name: string, value: string) => {
      headers[name.toLowerCase()] = value;
    },
    end: vi.fn(),
  } as unknown as ServerResponse;
  const next = vi.fn();
  handle(req, res, next);
  return { req, res, headers, next };
};

describe("folderIndexMiddleware", () => {
  it("adds the slash to a folder with an index page, as GitHub Pages does", () => {
    const { res, headers, next } = request("/chotos?ref=qr");
    expect(res.statusCode).toBe(301);
    expect(headers.location).toBe("/chotos/?ref=qr");
    expect(res.end).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("serves the folder's index page for the folder's URL", () => {
    const { req, next } = request("/chotos/?ref=qr");
    expect(req.url).toBe("/chotos/index.html?ref=qr");
    expect(next).toHaveBeenCalled();
  });

  it("leaves files, the app's routes and other methods alone", () => {
    for (const url of ["/chotos/landing.css", "/chotos/privacidad", "/about", "/"]) {
      const { req, next } = request(url);
      expect(req.url).toBe(url);
      expect(next).toHaveBeenCalled();
    }
    const post = request("/chotos", "POST");
    expect(post.req.url).toBe("/chotos");
    expect(post.next).toHaveBeenCalled();
  });
});
