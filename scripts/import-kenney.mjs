import { readdir, readFile, stat, mkdir, copyFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Imports the runtime-friendly slice of the Kenney All-in-1 bundle into assets/.
// Source is expected outside assets/ (default: .vendor/), so the full 975 MB bundle
// is never published. Run: node scripts/import-kenney.mjs
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.resolve(
  process.env.KENNEY_SRC || path.join(root, ".vendor", "Kenney Game Assets All-in-1 3.8.0"),
);
const ASSETS = path.join(root, "assets");

// Formats that duplicate what GLB/glTF already provides, or are editing-only.
const DROP = new Set([
  "fbx",
  "obj",
  "mtl",
  "dae",
  "stl",
  "blend",
  "blend1",
  "unitypackage",
  "3ds",
  "mat",
  "skp",
  "url",
  "zip",
  "txt",
  "html",
  "pdf",
]);

const toPosix = (p) => p.split(path.sep).join("/");
const ext = (p) => path.posix.extname(p).slice(1).toLowerCase();
const MB = (bytes) => Math.round((bytes / 1048576) * 100) / 100;

async function walk(dir, base = "") {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(abs, rel)));
    else if (entry.isFile()) out.push({ rel, abs, bytes: (await stat(abs)).size });
  }
  return out;
}

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(SRC))) {
  console.error(`Kenney bundle not found at ${SRC}`);
  console.error("Set KENNEY_SRC to the extracted All-in-1 folder and try again.");
  process.exit(1);
}

const source = await walk(SRC);

function groupByPack(files, prefix) {
  const packs = new Map();
  for (const file of files) {
    if (!file.rel.startsWith(prefix)) continue;
    const segments = file.rel.split("/");
    const pack = segments[1];
    if (!pack) continue;
    if (!packs.has(pack)) packs.set(pack, []);
    packs.get(pack).push(file);
  }
  return packs;
}

const copies = new Map(); // dest rel (posix, under assets/) -> abs source

// 3D: prefer .glb; fall back to .gltf for the few packs that only ship glTF.
// Copy the whole export folder (model + .bin + Textures/) so relative uris keep working.
const modelPacks = groupByPack(source, "3D assets/");
for (const [pack, files] of modelPacks) {
  const glbs = files.filter((file) => ext(file.rel) === "glb");
  const gltfs = files.filter((file) => ext(file.rel) === "gltf");
  const models = glbs.length ? glbs : gltfs;
  if (!models.length) {
    console.log(`skip models/${pack}: no glb/gltf (fbx/blend only)`);
    continue;
  }

  const perDir = new Map();
  for (const model of models) {
    const dir = path.posix.dirname(model.rel);
    perDir.set(dir, (perDir.get(dir) || 0) + 1);
  }
  const [dir] = [...perDir].sort((a, b) => b[1] - a[1])[0];

  for (const file of files) {
    if (!file.rel.startsWith(`${dir}/`)) continue;
    if (DROP.has(ext(file.rel))) continue;
    const dest = `models/${pack}/${file.rel.slice(dir.length + 1)}`;
    if (copies.has(dest)) throw new Error(`duplicate destination: ${dest}`);
    copies.set(dest, file.abs);
  }
}

// Audio: keep the per-pack folder, dropping the redundant inner "Audio/" level.
const audioPacks = groupByPack(source, "Audio/");
for (const [pack, files] of audioPacks) {
  for (const file of files) {
    if (ext(file.rel) !== "ogg") continue;
    let rest = file.rel.split("/").slice(2).join("/");
    if (rest.startsWith("Audio/")) rest = rest.slice("Audio/".length);
    const dest = `audio/${pack}/${rest}`;
    if (copies.has(dest)) throw new Error(`duplicate destination: ${dest}`);
    copies.set(dest, file.abs);
  }
}

// Fonts: flat group, no categories.
for (const file of source) {
  if (!file.rel.startsWith("Other/Fonts/")) continue;
  if (ext(file.rel) !== "ttf") continue;
  const dest = `fonts/${path.posix.basename(file.rel)}`;
  if (copies.has(dest)) throw new Error(`duplicate destination: ${dest}`);
  copies.set(dest, file.abs);
}

if (!copies.size) {
  console.error("Nothing selected; is KENNEY_SRC pointing at the All-in-1 folder?");
  process.exit(1);
}

// Every external texture/buffer uri must resolve after the folder flattening.
// Validate the plan before touching assets/ so a bad import cannot leave broken output.
const destSet = new Set(copies.keys());
const missing = [];
let refs = 0;
for (const [dest, abs] of copies) {
  if (!["glb", "gltf"].includes(ext(dest))) continue;
  const buffer = await readFile(abs);
  let json;
  if (ext(dest) === "gltf") {
    json = buffer.toString("utf8");
  } else {
    if (buffer.toString("ascii", 0, 4) !== "glTF") continue;
    json = buffer.toString("utf8", 20, 20 + buffer.readUInt32LE(12));
  }
  for (const match of json.matchAll(/"uri"\s*:\s*"([^"]+)"/g)) {
    const uri = match[1];
    if (/^(data:|https?:)/.test(uri)) continue;
    refs += 1;
    const target = path.posix.normalize(
      path.posix.join(path.posix.dirname(dest), decodeURIComponent(uri)),
    );
    if (!destSet.has(target)) missing.push(`${dest} -> ${uri}`);
  }
}

if (missing.length) {
  console.error(`\n${missing.length} unresolved asset reference(s):`);
  for (const line of missing.slice(0, 20)) console.error(`  ${line}`);
  process.exit(1);
}

// Replace only the pack folders this import owns. Hand-added content under
// assets/models or assets/audio (e.g. Funny_Characters) must survive a re-import.
const owned = new Set();
for (const dest of copies.keys()) {
  const [group, second] = dest.split("/");
  if (group === "fonts") owned.add(`fonts/${second}`);
  else owned.add(`${group}/${second}`);
}
for (const target of owned) {
  await rm(path.join(ASSETS, ...target.split("/")), { recursive: true, force: true });
}

let bytes = 0;
const totals = new Map();
for (const [dest, abs] of copies) {
  const out = path.join(ASSETS, ...dest.split("/"));
  await mkdir(path.dirname(out), { recursive: true });
  await copyFile(abs, out);
  const size = (await stat(out)).size;
  bytes += size;
  const group = dest.split("/")[0];
  const current = totals.get(group) || { files: 0, bytes: 0 };
  current.files += 1;
  current.bytes += size;
  totals.set(group, current);
}

for (const [group, total] of [...totals].sort()) {
  console.log(`${group}: ${total.files} files, ${MB(total.bytes)} MB`);
}
console.log(`total: ${copies.size} files, ${MB(bytes)} MB, ${refs} resolved asset refs`);
