import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/*
 * Serves the static demo (the `out/` folder that `npm run build:demo` writes)
 * on a free local port, under the same path as on GitHub Pages. The scripts
 * that walk through the demo use it. It reads files only.
 */
export async function serveDemo({
  dir = path.resolve("out"),
  basePath = process.env.DEMO_BASE_PATH ?? "/ai4dappl",
} = {}) {
  if (!existsSync(path.join(dir, "index.html"))) {
    throw new Error(`No demo build in ${dir}. Run "npm run build:demo" first.`);
  }
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    let relative = decodeURIComponent(url.pathname);
    if (!relative.startsWith(basePath)) {
      response.writeHead(404).end();
      return;
    }
    relative = relative.slice(basePath.length) || "/";
    let file = path.join(dir, relative);
    if (!file.startsWith(dir)) {
      response.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) {
      file = path.join(file, "index.html");
    }
    let status = 200;
    if (!existsSync(file)) {
      file = path.join(dir, "404.html");
      status = 404;
    }
    response.writeHead(status, {
      "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
    });
    response.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}${basePath}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
