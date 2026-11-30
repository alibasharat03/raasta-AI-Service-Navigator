import { mkdir, copyFile, readdir } from "node:fs/promises";
import path from "node:path";
const target = path.resolve("public/ocr");
await mkdir(target, { recursive: true });
await copyFile(
  "node_modules/tesseract.js/dist/worker.min.js",
  path.join(target, "worker.min.js"),
);
for (const filename of await readdir("node_modules/tesseract.js-core"))
  if (filename.endsWith(".wasm") || filename.endsWith(".wasm.js"))
    await copyFile(
      path.join("node_modules/tesseract.js-core", filename),
      path.join(target, filename),
    );
console.log("OCR runtime assets prepared. Images stay in the browser.");
