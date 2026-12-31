"""
AEGIS-X — Real Blender VRM 1.0 Export Script
Run inside Blender (4.0+) with the official VRM Add-on for Blender installed:
  blender --background my_doom_rig.blend --python scripts/export_doom_vrm.py -- frontend/public/models/aegis-doom.vrm

Prerequisites (install once on your Windows machine):
  1. Blender: winget install BlenderFoundation.Blender
  2. Official VRM Add-on: https://vrm-addon-for-blender.info/en/
"""
from __future__ import annotations

import sys
from pathlib import Path

try:
    import bpy  # type: ignore
except ImportError as exc:
    raise SystemExit(
        "ERROR: Run this script via Blender, not system Python:\n"
        "  blender --background <your_rigged_doom.blend> --python scripts/export_doom_vrm.py -- frontend/public/models/aegis-doom.vrm"
    ) from exc


def main() -> None:
    argv = sys.argv
    out_path = Path("frontend/public/models/aegis-doom.vrm")
    if "--" in argv:
        idx = argv.index("--")
        if idx + 1 < len(argv):
            out_path = Path(argv[idx + 1])
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # Confirm official VRM Add-on is enabled
    if not hasattr(bpy.ops.export_scene, "vrm"):
        raise RuntimeError(
            "Official VRM Add-on for Blender is not installed/enabled. "
            "Install it from https://vrm-addon-for-blender.info/en/ and enable it in Preferences > Add-ons."
        )

    # Set VRM 1.0 metadata on first armature if present
    armatures = [obj for obj in bpy.data.objects if obj.type == "ARMATURE"]
    if not armatures:
        raise RuntimeError("No rigged Armature found in the .blend file.")
    arm = armatures[0]
    if hasattr(arm.data, "vrm_addon_extension"):
        ext = arm.data.vrm_addon_extension
        ext.spec_version = "1.0"
        if hasattr(ext, "vrm1"):
            if hasattr(ext.vrm1, "meta"):
                ext.vrm1.meta.vrm_name = "AEGIS-DOOM Sovereign AI"
                # VRM Add-on 4.x stores authors as a CollectionProperty of StringPropertyGroup
                ext.vrm1.meta.authors.clear()
                author = ext.vrm1.meta.authors.add()
                author.value = "AEGIS-X"
            # Automatically map VRM 1.0 humanoid bones when running headlessly if unassigned
            humanoid = getattr(ext.vrm1, "humanoid", None)
            if humanoid is not None and hasattr(humanoid, "human_bones"):
                hb = humanoid.human_bones
                if hasattr(hb, "bones_are_correctly_assigned") and not hb.bones_are_correctly_assigned():
                    if hasattr(bpy.ops, "vrm") and hasattr(
                        bpy.ops.vrm, "assign_vrm1_humanoid_human_bones_automatically"
                    ):
                        bpy.ops.vrm.assign_vrm1_humanoid_human_bones_automatically(
                            armature_object_name=arm.name
                        )

    # Export genuine validated VRM 1.0 binary
    result = bpy.ops.export_scene.vrm(
        filepath=str(out_path.resolve()),
        armature_object_name=arm.name,
    )
    if result != {"FINISHED"} or not out_path.exists():
        raise RuntimeError(
            f"VRM export failed: {result}. "
            "Check that all required VRM 1.0 humanoid bones are assigned and the mesh passes the VRM validator."
        )
    print(f"SUCCESS: Exported valid VRM 1.0 file to {out_path.resolve()} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
