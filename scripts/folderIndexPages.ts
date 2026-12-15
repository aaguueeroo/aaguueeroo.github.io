import fs from "fs";
import path from "path";
import type { Connect, Plugin } from "vite";

// Serves a folder's index.html the way GitHub Pages does: /chotos redirects to /chotos/, and
// /chotos/ serves chotos/index.html. Without it, the dev server answers those URLs with the React
// app, whose router doesn't know them and shows its 404 page.
export const folderIndexPages = (): Plugin => ({
  name: "folder-index-pages",
  configureServer(server) {
    server.middlewares.use(folderIndexMiddleware([server.config.publicDir, server.config.root]));
  },
  configurePreviewServer(server) {
    const outDir = path.resolve(server.config.root, server.config.build.outDir);
    server.middlewares.use(folderIndexMiddleware([outDir]));
  },
});

// Looks for <folder>/index.html in each of `dirs`, in order.
export const folderIndexMiddleware =
  (dirs: string[]): Connect.NextHandleFunction =>
  (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();

    const url = new URL(req.url ?? "/", "http://localhost");
    const { pathname, search } = url;
    if (pathname === "/" || path.extname(pathname)) return next();

    const folder = pathname.replace(/\/$/, "");
    const hasIndex = dirs.some((dir) => isFile(path.join(dir, folder, "index.html")));
    if (!hasIndex) return next();

    if (!pathname.endsWith("/")) {
      res.statusCode = 301;
      res.setHeader("Location", `${pathname}/${search}`);
      res.end();
      return;
    }

    req.url = `${pathname}index.html${search}`;
    next();
  };

const isFile = (file: string) => {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
};
