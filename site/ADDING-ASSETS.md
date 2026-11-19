# Adding assets

Everything under `assets/` is published as-is. The build never transforms files - it
only reads them and writes indexes. So the contract is: **if it is in `assets/`, it is
on the CDN.**

## Layout rules

```
assets/<group>/<category>/<file>
assets/<group>/<file>            # ok when a group has no subcategories
```

- `group` is the format family: `icons`, and later `models`, `audio`, `textures`, `fonts`.
  Do not mix formats in one group.
- `category` is the free-form subject folder (`Weapons`, `Town & City`, `UI`, ...).
  New folders are picked up on the next deploy, no config needed.
- Keep filenames human-readable. Spaces and accents are fine - the index emits
  percent-encoded URLs for you.

## Adding a new group (3D, audio, ...)

1. Create `assets/models/<category>/<file>.glb`.
2. Push to `main`.
3. Done. `index.json`, `manifest.json`, `llms.txt` and `AGENTS.md` are regenerated and
   list the new group automatically.

Only step that is not automatic: if the new format needs special guidance for agents
(camera conventions, scale units, animation names), write it in `site/AGENTS.extra.md`.
Its contents are appended verbatim to the generated `AGENTS.md`. Keep that file empty
while there is nothing to add.

## Importing the Kenney All-in-1 bundle

The purchased bundle is ~975 MB / 75k files and does **not** go into `assets/` - a
GitHub Pages site cannot exceed 1 GB. Keep the extracted folder at:

```
.vendor/Kenney Game Assets All-in-1 3.8.0/   # gitignored
```

Then run:

```sh
node scripts/import-kenney.mjs
# or: KENNEY_SRC=/path/to/bundle node scripts/import-kenney.mjs
```

It rebuilds `assets/models`, `assets/audio` and `assets/fonts` with the runtime slice:

- 3D: `.glb` (or `.gltf` + `.bin` for `Nature Kit (Classic)`) plus `Textures/`,
  preserving relative texture URIs. 50 packs, ~132 MB.
- Audio: `.ogg` only, 16 packs, ~27 MB.
- Fonts: `.ttf` only, ~0.4 MB.

It intentionally drops `fbx`, `obj`, `dae`, `stl`, `blend`, `unitypackage`, zips and
the `Archive` / `Early access` / `Other` trees. Re-run it after updating the bundle.
The script replaces only the pack folders and font files it imports; other folders
under `assets/models`, `assets/audio` and `assets/fonts` are left untouched.

The bundle source stays untracked (`.vendor/` is in `.gitignore`). Never move it under
`assets/`: the build publishes everything it finds there.

## Conventions by format

### icons (png)

`<subject> [Flat Black|Flat White|Outline] [64|256].png`

- No variant suffix = base variant.
- `256` is the master, `64` is a downscale. Omitting the number means original size.
- All images have alpha.

### models (glb) - when you add them

Follow `assets/models/<category>/<subject>.glb`, Y-up, meters, no embedded textures
unless the file is self-contained. Document any deviation in `AGENTS.extra.md`.

#### Converting an FBX-only pack

Keep the original Unity/FBX package under `.vendor/` (gitignored), never under
`assets/`. Then convert it with Blender:

```sh
blender --background --factory-startup --python scripts/fbx-to-glb.py -- \
  .vendor/<pack>/Meshes assets/models/<pack> .vendor/<pack>/Textures/<atlas>.png
```

The script mirrors the source folder tree, embeds the shared texture atlas in each
GLB (self-contained output), and keeps armatures/skins. Unity `.anim` clips are not
FBX content and are not converted. Re-running it overwrites the generated GLBs.

### audio (ogg)

`assets/audio/<category>/<name>.ogg`. Subfolders inside a category are preserved.
Use OGG Vorbis; do not mix formats in one group.

### fonts (ttf)

`assets/fonts/<name>.ttf`, flat - fonts have no category level.

## What not to do

- Do not commit build output (`_site/`) - it is generated.
- Do not hand-edit `manifest.json`, `index.json`, `index/`, `llms.txt` or the generated
  part of `AGENTS.md`; the next deploy overwrites them.
- Do not add `.url`, `.log` or OS metadata files.

## Licensing

### Icons

The PNG icons are third-party commercial artwork (RhosGFX) licensed for use inside
products, not for redistribution as standalone files. Treat this repository as an
internal delivery channel: the URLs are unlisted but the files are not open source.

### Kenney assets

Models, audio and fonts imported by `scripts/import-kenney.mjs` are CC0 1.0 (public
domain). The original bundle still asks buyers not to redistribute it as-is, so keep
the curated subset as part of this CDN and do not publish the `.vendor/` tree or
per-pack zips of the unmodified bundle.
