"""Convert a folder of FBX files to self-contained GLB with Blender.

Usage (Blender 4.x, headless):

    blender --background --factory-startup --python scripts/fbx-to-glb.py -- \
        <src-dir> <out-dir> <atlas.png> [report.json]

Every *.fbx under <src-dir> is imported, its textures remapped to <atlas.png>
(the shared palette atlas these models reference through an absolute path from
the author's machine), and exported to <out-dir> mirroring the source tree.

Models are exported as GLB with the texture atlas embedded, so each file is
self-contained. Armatures/skins are kept; Unity .anim clips are not FBX content
and are therefore not converted.
"""

import bpy
import json
import os
import sys
import tempfile
import time

argv = sys.argv[sys.argv.index("--") + 1 :]
if len(argv) < 3:
    raise SystemExit("usage: fbx-to-glb.py -- <src-dir> <out-dir> <atlas.png> [report.json]")

src_root, out_root, atlas = argv[0], argv[1], argv[2]
report_path = argv[3] if len(argv) > 3 else os.path.join(tempfile.gettempdir(), "fbx-to-glb-report.json")
atlas_base = os.path.basename(atlas).lower()


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def remap_images():
    for image in bpy.data.images:
        filepath = (image.filepath or "").replace("\\", "/")
        if os.path.basename(filepath).lower() == atlas_base:
            image.filepath = atlas
            image.reload()


files = []
for dirpath, dirnames, filenames in os.walk(src_root):
    dirnames.sort()
    for name in sorted(filenames):
        if name.lower().endswith(".fbx"):
            files.append(os.path.join(dirpath, name))

total = len(files)
print(f"CONVERT {total} fbx from {src_root}", flush=True)

results = {"total": total, "ok": 0, "bytes": 0, "failed": [], "skipped": [], "started": time.time()}

for index, src in enumerate(files, 1):
    rel = os.path.relpath(src, src_root)
    dst = os.path.join(out_root, os.path.splitext(rel)[0] + ".glb")
    reset()
    try:
        bpy.ops.import_scene.fbx(filepath=src, use_anim=False)
        if not any(obj.type == "MESH" for obj in bpy.context.scene.objects):
            results["skipped"].append(rel)
            print(f"[{index}/{total}] SKIP no mesh {rel}", flush=True)
            continue
        remap_images()
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=dst,
            export_format="GLB",
            export_apply=True,
            export_animations=False,
            export_yup=True,
        )
        size = os.path.getsize(dst)
        results["ok"] += 1
        results["bytes"] += size
        if index % 25 == 0 or index == total:
            print(f"[{index}/{total}] ok, {results['bytes']} bytes total", flush=True)
    except Exception as exc:  # keep going; report failures at the end
        results["failed"].append({"file": rel, "error": str(exc)})
        print(f"[{index}/{total}] FAIL {rel}: {exc}", flush=True)

results["elapsed_s"] = round(time.time() - results["started"], 1)
with open(report_path, "w", encoding="utf-8") as handle:
    json.dump(results, handle, indent=2)
print("REPORT", report_path, flush=True)
print(
    f"DONE total={total} ok={results['ok']} failed={len(results['failed'])} "
    f"skipped={len(results['skipped'])} bytes={results['bytes']} elapsed={results['elapsed_s']}s",
    flush=True,
)
