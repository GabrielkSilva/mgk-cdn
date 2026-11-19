## 3D models (Kenney)

Imported from **Kenney Game Assets All-in-1 3.8.0** by `scripts/import-kenney.mjs`.

- Layout: `assets/models/<Pack>/<model>.glb`, with texture atlases at
  `assets/models/<Pack>/Textures/<atlas>.png` when the model uses external textures.
- Format: glTF 2.0 binary (`.glb`) for almost every pack. `Nature Kit (Classic)` is
  the only pack published as `.gltf` + `.bin`.
- A model may reference `Textures/<file>.png` relative to its own folder. Fetch the
  model and the referenced texture files together; do not rewrite the relative URIs.
- Prefer the modern pack over a `(Classic)` one when both cover the same subject
  (e.g. `Nature Kit` over `Nature Kit (Classic)`).
- `FBX`, `OBJ`, `DAE`, `STL` and `.blend` sources are intentionally not published.
  Animated character packs are FBX-only and therefore absent.
- Model names are local to each pack (`character-a`, `towerDefense_tile001`, ...).
  There is no global naming scheme: start from the pack.
- License: CC0 1.0. Attribution is not required, but Kenney (kenney.nl) appreciates it.
  The original bundle asks not to redistribute the pack as-is; this CDN publishes a
  curated runtime subset, not the purchased bundle.

## Funny Characters (hand-added)

- Layout: `assets/models/Funny_Characters/<Part>/<model>.glb`. Parts: `Body`,
  `Full_Body`, `Hats`, `Hairs`, `Outerwear`, `Pants`, `Shoe`, `Glasses`, `Gloves`,
  `Backpack`, `Mustache`, `Eyebrows`.
- Modular low-poly characters: assemble one from `Full_Body` (or `Body`) plus optional
  parts. Every part is a separate GLB.
- Converted from a Unity FBX package with `scripts/fbx-to-glb.py`. Each GLB is
  self-contained: the shared palette atlas is embedded, so this pack has no external
  `Textures/` folder.
- Y-up, meters (adult characters are ~1.8 units tall). The original armature/skin is
  kept (`Hips`, `Spine`, `Head`, ...) in T-pose.
- No animation clips: the source pack ships them as Unity `.anim` files, which are not
  part of the FBX payload.
- License: not specified in the source package (unlike the Kenney packs).

## Audio (Kenney)

- Layout: `assets/audio/<Pack>/<name>.ogg`. Subfolders are preserved
  (e.g. `Music Jingles/Audio (Hit)/jingles-hit_00.ogg`).
- All files are OGG Vorbis. `Preview*.ogg` are pack demos, not game sounds.
- License: CC0 1.0 (Kenney).

## Fonts (Kenney)

- Layout: `assets/fonts/<name>.ttf` (flat group, no categories).
- License: CC0 1.0 (Kenney) unless a font carries its own notice.
