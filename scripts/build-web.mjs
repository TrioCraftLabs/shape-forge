"use strict";
import { cp, mkdir, rm, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "www");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const folder of ["src", "styles"]) {
  await cp(path.join(root, folder), path.join(output, folder), { recursive: true });
}
await mkdir(path.join(output, "assets", "images"), { recursive: true });
await cp(path.join(root, "assets", "audio"), path.join(output, "assets", "audio"), { recursive: true });
await copyFile(path.join(root, "assets", "images", "shape-forge-logo.webp"), path.join(output, "assets", "images", "shape-forge-logo.webp"));
await copyFile(path.join(root, "index.html"), path.join(output, "index.html"));
await copyFile(path.join(root, "privacy.html"), path.join(output, "privacy.html"));
console.log("Offline web assets copied to www/ for Capacitor.");
