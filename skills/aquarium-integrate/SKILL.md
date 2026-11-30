---
name: "aquarium-integrate"
description: "Integrate a finished asset GLB into the Living Glass Aquarium: check it against the contract, compress, wrap as a model file, register the species or decor, test, and republish."
---

# Aquarium integration

The aquarium's source is the **LivingGlass repo** (github.com/Ishino/LivingGlass). Its fish factory does the deterministic work; you do the judgement calls: species definitions, tank support for new behaviour, visual review. Read `FACTORY.md` at the repo root once; this skill is the integration part of it.

If the repo isn't available, ask the user for it. Don't rebuild the tank from the published page.

## Steps

1. **Find or start the species folder.**
   - `python3 -m factory status`
   - If the species has no folder: `python3 -m factory new <id> --name ... --scientific ... --class fish|hero-fish|invertebrate|plant|hardscape --school solitary|group|school --len-cm <SL> --asset <name> --species-id <tank id>`
2. **Put the delivery in place:** the real-time `.glb` and the README go in `species/<id>/delivery/`. Never add the `.blend`, the zip, renders or reference photos: the README of each delivery says the photos are private reference only.
3. **Read the delivery README:** dimensions, clips and timing, bones, materials, extensions, axis notes, physics values (hero fish).
4. **Check the contract:** `python3 -m factory check species/<id>/delivery/<file>.glb --id <id>`
   - Errors block the *built* gate. Fix by conversion where the asset is right but the packaging is wrong: rename bones or materials, re-axis or rescale with a wrapper node, close loops, derive missing clips. Write a species adapter `tools/adapt_<asset>.py` (pattern: `tools/adapt_blender_glb.py`) and keep it, so a new export repeats it.
   - A material with no explicit metallic and roughness factors and no metallic-roughness texture renders as chrome. Fix it with `--patch-materials` in step 6, or ask the Blender side to re-export.
   - Some contract points are fine to break on purpose, like the angelfish's triangle count. Then record it: `python3 -m factory waive <id> --code budget.tris --reason "..."`. Waivers are visible to everyone; never use one to hide a real defect.
   - Anything only the Blender side can fix (wrong species features, missing clips, broken rig): write it down and pass it back.
5. **Advance to built:** `python3 -m factory advance <id>`.
6. **Integrate:** `python3 -m factory integrate <id> [--adapt tools/adapt_<asset>.py] [--patch-materials '{"fin": {"metallicFactor": 0, "roughnessFactor": 0.6}}']`
   - It copies the GLB to `assets/models/<asset>.glb`, compressing it unless it is already meshopt-compressed.
   - It adds the model to `Assets.files`, points every `species_ids` entry at it, builds, runs the tests and shows the *integrated* gate.
   - If a species isn't defined in `src/40-data.js` yet, define it first: name, habitats, behaviour, size, and a procedural body as the fallback while the model loads. Add it to suitable habitats' `stock`, and adjust the collision `cap` if the silhouette differs a lot.
   - **Walkers** (shrimp, snails): `assetBody: 'gltf-walker'` plus the stride and turn data from the README.
   - **Plants and hardscape** need decor-kit support for GLB variants: instancing, sway from vertex colour R, colliders. Add it the first time, then reuse it.
   - **Hero fish** use the rigged body's fin physics (`fin_<fin>_<ray>_<seg>`), the `_FINUV` ripple and the flare/breathe/rest hooks. These are all in `src/00-core.js` and `src/20-behaviours.js` already: set `hero: true`, and `labyrinth: true` for air-breathers. Take per-fin `finPhys` values from the README when they differ from the defaults.
7. **Advance to integrated:** `python3 -m factory advance <id>`.
8. **Review:** look at it.
   - For rigged assets, pose the model through its clips and a turn, and check axes, units and bend direction.
   - In the live tank, compare it with the delivery's renders and the species notes. A screenshot from the user, or from a browser you can drive, is the evidence.
   - three.js r186 often isn't available offline, so say plainly what you couldn't check.
   - Record the result: `python3 -m factory review <id> --verdict pass|fail --by <who> --notes "..."`. A review only counts for the exact model it saw: changing the model afterwards invalidates it.
9. **Advance to reviewed, publish, then ship.**
   - In chat, the page is the artifact "Living Glass Aquarium" (slug `59cc2daa-5078-40c4-bd26-6028d55fb3a8`). Run `python3 build.py`, then `get_artifact`. If the live version isn't your last publish, run `list_files` and don't overwrite another chat's work without checking it or asking. Then `publish_files` with `dist/index.html` and the changed `dist/models/<asset>.wasm` and `.js` files.
   - Other environments publish wherever the page is hosted.
   - Record it: `python3 -m factory ship <id> --version <published version> --where <host>`, then `python3 -m factory advance <id>`.
10. **Commit and push** the species folder, `assets/models/<asset>.glb` and the source changes, on a branch or `main` as the user prefers.
11. **Report:**
    - what changed
    - the gates passed, and any waivers
    - what to look for in the live page (the Livestock panel shows "rigged 3D model" or the reason it failed)
    - contract issues to pass back to the Blender side
    - if a model uses transmission, ask for a screenshot and how smoothly it runs

Set `FACTORY_ACTOR` (e.g. `claude-chat`, `claude-code`, `managed-agent:integrator`) so the manifest history shows who acted.
