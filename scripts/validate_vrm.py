"""
AEGIS-X — Genuine VRM 1.0 Binary Validator
Reads a .vrm file's glTF 2.0 header and JSON chunk directly to verify it is a
real VRM 1.0 asset (NOT a renamed .glb/.gltf file!).

Usage:
  python scripts/validate_vrm.py frontend/public/models/aegis-doom.vrm
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

REQUIRED_HUMANOID_BONES = [
    "hips",
    "spine",
    "head",
    "leftUpperArm",
    "rightUpperArm",
    "leftUpperLeg",
    "rightUpperLeg",
]


def validate_vrm(path: Path) -> int:
    if not path.exists():
        print(f"MISSING: {path} does not exist.")
        return 1

    data = path.read_bytes()
    if len(data) < 20:
        print(f"INVALID: File too small ({len(data)} bytes) to be a glTF/VRM binary.")
        return 2

    magic, version, total_len = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2:
        print(f"INVALID: Not a glTF 2.0 binary container (magic={magic!r}, version={version}).")
        return 2

    json_len, json_type = struct.unpack_from("<I4s", data, 12)
    if json_type != b"JSON" or 20 + json_len > len(data):
        print("INVALID: Missing or truncated glTF JSON chunk.")
        return 2

    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    exts = gltf.get("extensions", {})
    exts_used = gltf.get("extensionsUsed", [])

    if "VRMC_vrm" in exts:
        vrm_spec = "1.0"
        vrm_meta = exts["VRMC_vrm"].get("meta", {})
        bones = exts["VRMC_vrm"].get("humanoid", {}).get("humanBones", {})
        missing_bones = [b for b in REQUIRED_HUMANOID_BONES if b not in bones]
        print(f"VALID VRM {vrm_spec}: {path.name} ({len(data):,} bytes)")
        print(f"  Name:          {vrm_meta.get('name', '(unnamed)')}")
        print(f"  Spec version:  {exts['VRMC_vrm'].get('specVersion', 'unknown')}")
        print(f"  Meshes:        {len(gltf.get('meshes', []))}")
        print(f"  Materials:     {len(gltf.get('materials', []))}")
        print(f"  Mapped bones:  {len(bones)}")
        print(f"  Extensions:    {', '.join(exts_used)}")
        if missing_bones:
            print(f"  WARNING: Missing core humanoid bones: {', '.join(missing_bones)}")
            return 3
        return 0

    if "VRM" in exts:
        print(f"VALID VRM 0.x (not 1.0): {path.name} ({len(data):,} bytes) — re-export as VRM 1.0 recommended.")
        return 3

    print(f"REJECTED: {path.name} is a plain GLB/glTF file (missing VRMC_vrm 1.0 extension). Do NOT rename .glb to .vrm.")
    return 4


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("frontend/public/models/aegis-doom.vrm")
    raise SystemExit(validate_vrm(target))
