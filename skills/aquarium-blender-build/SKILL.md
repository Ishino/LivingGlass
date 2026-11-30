---
name: "aquarium-blender-build"
description: "Build a Living Glass Aquarium asset in Blender from a goal file: research photos, model, texture, rig, render, compare, fix, and export a contract-compliant real-time GLB."
---

> **In the factory repo:** the delivery goes to `species/<id>/delivery/` (the real-time `.glb` and `README.md`; never the `.blend`, renders or reference photos). `python3 -m factory check species/<id>/delivery/<file>.glb --id <id>` runs the same contract checks the *built* gate uses, so run it before handing over.

# Aquarium Blender build

Use with a `goal-<slug>.md` file written by the aquarium-asset-brief skill. The goal's tank contract section is binding.

## Setup
- Use Blender as a Python module: check `import bpy`. If missing: `uv python install 3.11`, `uv venv -p 3.11 ~/bpyenv`, `uv pip install --python ~/bpyenv/bin/python bpy` (check PyPI for the Python the current wheel needs). Fallback: the Blender Linux tarball with `blender --background --python script.py`.
- Render headless with Cycles on CPU. Use low samples while iterating, higher for the final validation renders.
- Keep every step as a script in `scripts/` so `make_all.sh` rebuilds the master and the real-time GLB from scratch.

## Process
1. **References.** Follow the goal's photo rules: openly licensed sources, verify every photo against the identifying features, reject look-alikes, write `references/CREDITS.md`. If no usable top/front view exists, tell the user and give them the goal's appendix prompt rather than guessing.
2. **Measurements.** Derive proportions from the photos (and published descriptions), and record them in the README.
3. **Build** in this order: base form (grey, no textures) → silhouette check against photos → detail (eyes, mouth, fins or appendages, leaves, surface) → UVs → procedural or painted textures (never projected from the photos) → materials → rig → clips.
4. **Render and compare** after each major stage: the goal's orthographic views on neutral grey next to the verified photos. Fix anything that disagrees and re-render. A script that runs without errors is not success.
5. **Real-time export** to the contract: names, axes, origin, clips, materials, budget. Use glTF PBR plus the extensions allowed below where they genuinely improve the look. Every extension must degrade gracefully: the asset must still look right if a material extension were ignored.

   **Allowed glTF extensions (the tank runs three.js r186):**
   - **Materials:** `KHR_materials_iridescence` (guanine silver, iridescent scales or cuticle), `KHR_materials_sheen` (soft velvety tissue), `KHR_materials_clearcoat` (wet mucus or cuticle gloss), `KHR_materials_specular`, `KHR_materials_ior`, `KHR_materials_emissive_strength`, `KHR_texture_transform`.
   - **Transmission:** `KHR_materials_transmission` and `KHR_materials_volume` only for solitary or few animals (e.g. invertebrates up to about 10, not schools), and always with an alpha-blended fallback that still looks right without it. Note the extra GPU cost in the README; the tank may switch it off.
   - **Compression:** `EXT_meshopt_compression` (required when used; the tank has the decoder) and `KHR_mesh_quantization`. Use gltfpack or meshoptimizer; check the compressed file still passes every check.
   - **Not allowed yet:** `KHR_texture_basisu` / KTX2 (no transcoder in the tank), Draco, and anything not listed. Ask before using one.
   - List every extension used, and why, in the README. Only compression may appear in `extensionsRequired`.
6. **Validate the GLB in three.js r186** (headless Chrome is fine): load it with GLTFLoader (with `setMeshoptDecoder` if compressed) + SkeletonUtils, using ES modules via an import map, with `ColorManagement.enabled = false` and ACES filmic tone mapping as in the tank. Play every clip, show the realistic instance count on dark and bright backgrounds, and screenshot. Check:
   - no missing parts or sorting artefacts
   - loops close
   - feet don't slide (invertebrates)
   - the head stays steady (fish)
   - plant sway weights present
   - colliders present (hardscape)
7. **Re-import** the GLB into a fresh Blender scene and confirm the counts.
8. **Deliver** the goal's folder as a zip, with a README covering decisions, dimensions, counts, rig and bones, clips with timing data, materials, and known limitations. Flag any contract point you couldn't meet, such as an axis conflict, rather than silently deviating.

## Lessons from earlier assets
- Check face winding: inverted bodies look hollow when turning.
- Eyes need a real lens and cornea set into a socket; spheres look googly.
- Keep lighting out of albedo maps.
- Don't let generated reference images override photos; generators drift to the commonest look-alike.
- Keep translucent layers few (an opaque inside plus one blended shell).
- r186 blends transparency in linear light, so faint transparent layers look much milkier than their opacity suggests. Check thin membranes and shells against dark backgrounds, and lower their opacity if they glow.