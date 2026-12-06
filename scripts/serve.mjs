"use strict";

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 8765);
const host = process.env.HOST || "127.0.0.1";
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
};

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, `http://${host}:${port}`).pathname);
    const fullPath = path.resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
    if (!fullPath.startsWith(root + path.sep) && fullPath !== root) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
    if (!(await stat(fullPath)).isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    const content = await readFile(fullPath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(fullPath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(content);
  } catch (_) {
    response.writeHead(404);
    response.end("Not found");
  }
}).listen(port, host, () => {
  process.stdout.write(`Shape Forge: http://${host}:${port}\n`);
});
