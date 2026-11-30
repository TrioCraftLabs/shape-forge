"use strict";
import { cp, mkdir, rm, copyFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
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
await cp(path.join(root, "assets", "audio"), path.join(output, "assets", "audio"), {
  recursive: true,
  filter: (src) => path.basename(src) !== ".gitkeep"
});

const imageEntries = await readdir(path.join(root, "assets", "images"));
for (const entry of imageEntries) {
  if (entry === ".gitkeep" || entry === "shape-forge-logo.png") continue;
  await copyFile(
    path.join(root, "assets", "images", entry),
    path.join(output, "assets", "images", entry)
  );
}

const fontsDir = path.join(root, "assets", "fonts");
if (existsSync(fontsDir)) {
  const fontEntries = (await readdir(fontsDir)).filter((f) => f !== ".gitkeep");
  if (fontEntries.length > 0) {
    await mkdir(path.join(output, "assets", "fonts"), { recursive: true });
    for (const entry of fontEntries) {
      await copyFile(path.join(fontsDir, entry), path.join(output, "assets", "fonts", entry));
    }
  }
}

await copyFile(path.join(root, "index.html"), path.join(output, "index.html"));
await copyFile(path.join(root, "privacy.html"), path.join(output, "privacy.html"));
console.log("Offline web assets copied to www/ for Capacitor.");
