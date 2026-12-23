// Runs inside the image build, before `vite build`.
// The source references its logo files through Lovable-hosted asset pointers
// (src/**/*.asset.json with a /__l5e/... URL) that only resolve on Lovable hosting.
// This copies the bundled originals into public/selfhost-assets/ and points each
// pointer at that path, so the self-hosted app serves the files itself.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const outDir = join(root, "public", "selfhost-assets");
const suffix = ".asset.json";

function pointers(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return pointers(path);
    return entry.name.endsWith(suffix) ? [path] : [];
  });
}

mkdirSync(outDir, { recursive: true });
let count = 0;
for (const pointer of pointers(join(root, "src"))) {
  const name = pointer.slice(pointer.lastIndexOf("/") + 1, -suffix.length);
  const original = join(here, "assets", name);
  if (name === "itroad-consulting-logo.png") {
    const source = readFileSync(join(root, "src", "components", "cv-template", "consulting-logo.ts"), "utf8");
    const encoded = source.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/)?.[1];
    if (!encoded) throw new Error("Missing portable Consulting logo");
    writeFileSync(join(outDir, name), Buffer.from(encoded, "base64"));
  } else if (!existsSync(original)) {
    console.error(`No bundled file for ${relative(root, pointer)}: add ${name} to deploy/selfhost/app/assets/.`);
    process.exit(1);
  }
  if (name !== "itroad-consulting-logo.png") copyFileSync(original, join(outDir, name));
  const meta = JSON.parse(readFileSync(pointer, "utf8"));
  meta.url = `/selfhost-assets/${name}`;
  writeFileSync(pointer, `${JSON.stringify(meta, null, 2)}\n`);
  count += 1;
}
console.log(`Self-hosted assets prepared: ${count}`);
