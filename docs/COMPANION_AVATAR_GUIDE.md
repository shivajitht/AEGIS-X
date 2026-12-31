# AEGIS-X Rigged Anime Avatar Guide (`.GLB` / `.GLTF` / `.VRM`)

AEGIS-X contains **zero primitive geometric humanoid mannequins**. The companion stage (`CompanionStage.tsx` + `AegisCompanion.tsx`) uses Three.js `GLTFLoader` to load **real, professionally modelled & rigged adult anime characters** with:
- Full skeleton auto-discovery (`Head`, `Neck`, `Spine`, `Chest`, `Hips`, `LeftShoulder`, `RightShoulder`, `LeftUpperArm`, `RightUpperArm`)
- Automatic facial blendshape detection for **natural blinking, expressions, and lip-sync speaking** (`blink`, `Fcl_EYE_Close`, `aa`, `Fcl_MTH_A`, `mouthOpen`, `joy`, `happy`, `angry`, `sorrow`)
- Embedded skeletal animation clip playback (`AnimationMixer`, auto-picking `Idle` / `Stand` / `Breath`)
- **True 3D raycasted touch responses** across `head`, `hair`, `left_shoulder`, `right_shoulder`, `left_arm`, `right_arm`, `waist`, `torso`, and `skirt`
- Electric-blue **holographic emissive projection rim + vertical traveling scanline halo + GPU particle vortex (up to 36,000 particles)** while keeping her original face, eyes, hair, and outfit textures crisp

## Option A — Instant Live Drag & Drop (No Restart Needed)
1. Click **Summon Aegis** inside AEGIS-X.
2. Drag and drop any `.glb`, `.gltf`, or `.vrm` file directly onto the holographic stage — or click **Load .GLB / .VRM**.

## Option B — Auto-Load Permanently
1. Place your chosen character file at:
   ```text
   frontend/public/models/aegis-companion.glb
   ```
2. Refresh **http://127.0.0.1:5173/** — AEGIS-X automatically detects and loads her whenever summoned!

## Free Way to Get a High-End Adult Anime Character (5 Minutes)
- **VRoid Studio (Free Official App — Windows/Mac/Steam):** Create a custom clearly-adult female anime character with detailed large eyes, long styled hair with physics, fitted futuristic bodysuit/boots outfit, and export as `.vrm` (VRoid's `.vrm` files are valid glTF 2.0 binaries and load directly in AEGIS-X!).
- **Licensed Free Libraries:** Booth.pm (filter free VRM), VRoid Hub (downloadable CC0/permitted VRM), or Sketchfab (free CC-licensed rigged anime `.glb`).
- *Always respect the creator's license terms when deploying publicly.*
