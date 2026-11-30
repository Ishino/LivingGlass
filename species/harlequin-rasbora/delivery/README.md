# Harlequin rasbora (*Trigonostigma heteromorpha*): Living Glass Aquarium asset

A rigged, animated adult male harlequin rasbora for schools of 20–40 in the three.js r186 tank. It follows `goal-harlequin-rasbora.md` and the fish tank contract.

| | |
|---|---|
| Deliverable | `HarlequinRasbora_Realtime.glb`: **360 KB**, meshopt-compressed |
| Triangles | **4,112** (body and mouth 2,692 · eyes 1,088 · fins 332). three.js draws the 332 fin triangles twice (double-sided blend pass), so it reports 4,444 per fish |
| Vertices | 2,341 (in the GLB) |
| Bones | **20** (≤ 24); identity rest frames |
| Materials | `body`, `fin`, `eye`, `cornea`, `mouth` (5 primitives, so 5 draw calls per fish) |
| Clips | `idle` 3.0 s · `swim` 1.0 s · `burst` 0.5 s; 30 fps, linear, seamless, rotation-only |
| Size | 30 mm standard length (SL), about 39 mm total length; metres, +X forward, +Y up, +Z fish's right, origin at mid-SL |

Rebuild everything with `./make_all.sh` (needs `bpy` 5.0 in `~/bpyenv`, plus Node with `three@0.186.0`, `gltfpack`, `puppeteer-core` and Chrome for the three.js test).

---

## 1. Species identity decisions

These follow goal §2, Tan (2020) and Seriously Fish. Each check names the render that shows it.

| Identifying feature | ✓/✗ | Shown in |
|---|---|---|
| Black wedge reaches the caudal-fin base | ✓ | `compare_side_vs_photos.png`, `closeup_wedge.png` |
| Wedge front edge straight, sharp outline (male) | ✓ | `compare_closeup_wedge.png` |
| Wedge top apex about 1 scale behind the dorsal-fin origin (wedge starts at 56.5 % SL, dorsal origin 53 % SL) | ✓ | `ortho_side_left.png` |
| Wedge lower front corner near the pelvic-fin origin | ✓ | `ortho_side_left.png` |
| Deep, compressed body: depth 37.7 % SL at the dorsal origin (published 32.6–38.2) | ✓ | `ortho_side_left.png`, `ortho_front.png` |
| Steep head-to-nape slope with a slight notch; terminal mouth; no barbels | ✓ | `closeup_head_eye.png` |
| Orange-red body, darker dorsum, pale silvery belly; violet patch on the front flank | ✓ | `compare_side_vs_photos.png` |
| Thin bluish line along the top edge of the wedge | ✓ (subtle) | `closeup_wedge.png` |
| Diffuse black humeral streak behind the gill cover | ✓ | `closeup_head_eye.png` |
| Red-orange dorsal-fin base, reddish-orange forked caudal with clear tips, orange blotch at the caudal base | ✓ | `closeup_caudal_anal.png` |
| Anal fin mostly clear with an anterior black streak | ✓ (small) | `closeup_caudal_anal.png` |
| Orange iris with a black dorsal patch and black ring | ✓ | `closeup_head_eye.png` |
| Large scales (≈ 26 along the body, 7½ high); short lateral line (7 pored scales) | ✓ | `threequarter_front_left.png` |
| Fin rays: dorsal 8, anal 7, pelvic 6 (geometry rays); caudal drawn with 18 → 35 branched rays | ✓ | fin atlas |
| No adipose fin | ✓ | |

Look-alikes avoided: *T. espei* (thin lambchop marking), *T. hengeli* (grey body, orange only on the marking edge), *T. truncata* (wedge stops short of the caudal base, orange anal fin), and the black, purple and gold colour forms.

## 2. References

See `references/CREDITS.md`.

- **The verified set is the four photos you supplied.** Wikimedia Commons and iNaturalist couldn't be reached from the build workspace. The photos' source and licence are unknown, so treat them as private reference and do not redistribute them.
- Photos 1 and 4 (adult males, left side) set all the measurements. Photo 2 looks female, so it was used for colour only, not the wedge outline.
- The ChatGPT top/front image was used only for body width and cross-section, after checking it against the photos.
- No photo pixels were used in any texture.

## 3. Dimensions

From the photos at SL = 575 px (photo 4) and 680 px (photo 1); depth scaled by 0.95 towards the published range.

| | % SL | at 30 mm SL |
|---|---|---|
| Body depth at dorsal origin | 37.7 | 11.3 mm |
| Body depth at anus (s = 0.70) | 29.2 | 8.8 mm |
| Least caudal-peduncle depth | 9.8 (photos 8.7–10.3; Tan 13.8) | 2.9 mm |
| Maximum body width (s ≈ 0.30) | 16.7 (generated top view, front view ratio 0.46) | 5.0 mm |
| Head length (snout to gill-cover edge) | 26.8–28.7 | 8.4 mm |
| Eye diameter | 10.4 (photos 9.6–10; Tan 11.6) | 3.1 mm |
| Predorsal / prepelvic / preanal | 53 / 49 / 69.4 | |
| Caudal lobe tips behind the caudal base | 29 % SL, ±21 % SL vertical | |
| Total length | ≈ 129 % SL | 38.7 mm |

The goal estimated total length at 1.43 × SL. The photos show 1.29 × SL, and the photos win.

Bounding box (m): X −0.0237 … +0.0150, Y −0.0090 … +0.0113, Z ±0.0043.

## 4. Geometry and materials

- **Body:** a loft of 48 rings × 28 around, generated from the photo silhouette (`scripts/fishshape.py`). Its cross-section is a superellipse, fuller below the midline, and the UV seam runs along the belly.
  - The snout is split into an upper lip and a lower jaw, with a small dark mouth pocket that shows when the jaw opens.
  - The body tapers into the caudal-fin base.
- **Eyes:** a flattened eyeball set into a shallow socket.
  - The pupil is an opening filled by a glossy dark lens.
  - A thin cornea dome (alpha 0.10) sits on top, flush with the head; the eye bulges 0.07 mm.
- **Fins:** thin double-sided sheets, one row per ray, sharing one 512 atlas whose UVs run in "ray space".
  - The median fins (dorsal, anal, caudal) are built in the mid-plane.
  - The pelvic and pectoral fins are splayed out from the body.
- **Textures** are all procedural (`scripts/make_textures.py`), with no lighting baked in:

| File | Size | Content |
|---|---|---|
| `body_basecolor.jpg` | 1024×512 | colour, wedge, scales with darker rear margins, humeral streak, gill-cover edge, lateral-line pores |
| `body_normal.jpg` | 1024×512 | overlapping-scale relief and gill-cover ridge (OpenGL/glTF convention) |
| `body_orm.jpg` | 1024×512 | R occlusion · G roughness (0.44 skin, 0.70 velvety wedge) · B metallic (0.1 on the silvery belly) |
| `body_irid_spec.png` | 512×256 | R iridescence factor · G thin-film thickness · B Blender thin film · **A specular strength** (0.62 skin, 0.12 wedge) |
| `fin_basecolor.png` | 512×512 RGBA | fin atlas: rays, red-orange leading rays, white tips, clear membrane (alpha 0.06–0.09) |
| `eye_basecolor.jpg` | 256×256 | iris, black ring and dorsal patch, pupil |

**Extensions used** (all degrade gracefully; only compression is in `extensionsRequired`):

- `KHR_materials_iridescence` on `body`: a faint violet sheen on the front flank and the wedge's top-edge line (factor ≤ 0.45, thickness 250–450 nm, IOR 1.6). `threejs_closeup_iridescence_on/off.png` look almost the same, which is intended.
- `KHR_materials_specular` on `body` (specular texture from the alpha channel above): keeps the wedge velvety black. Without it the wedge picks up a little more grey reflection; on `fin`: factor 0.8.
- `KHR_materials_clearcoat`: `body` 0.06 (wet skin), `eye` 1.0.
- `EXT_meshopt_compression` + `KHR_mesh_quantization` (required): from gltfpack.
- `KHR_texture_transform`: added by gltfpack to dequantise UVs.

No transmission or volume (schooling fish). No KTX2 or Draco.

## 5. Rig

Twenty bones from the contract list. **In the GLB every joint's rest rotation is identity, so each bone's local axes are the model axes: +X forward, +Y up, +Z the fish's right.** In Blender the bones therefore point straight up (+Z) with roll 0; that's what the glTF exporter turns into identity frames.

| Bone | Parent | Drives |
|---|---|---|
| `root` | – | mid-body (s 0.26–0.36) and the pectoral roots |
| `head` | root | snout, eyes, mouth (pivot at s 0.26) |
| `jaw`, `lip_up` | head | lower jaw / upper lip; **jaw opens with a negative rotation about local Z** |
| `operc_L`, `operc_R` | head | gill covers (skin bulge, no slit); flare with `rotation.y` −/+ |
| `spine1…spine4`, `peduncle`, `tail` | chain from root | body bend; joints at s 0.36, 0.50, 0.62, 0.74, 0.86, 1.00 |
| `dorsal1`, `dorsal2` | spine2 | dorsal fin, front and rear halves |
| `anal1`, `anal2` | spine3, spine4 | anal fin |
| `pect_L`, `pect_R` | root | pectorals; flare with `rotation.y` −/+, tuck with +/− |
| `pelv_L1`, `pelv_R1` | spine1 | pelvics (`pelv_*2–3` not needed) |

- **Turns:** add a rotation about **local Y** to `spine1…peduncle`. A positive value swings the tail towards +Z (the fish's right), which is the curve of a left turn. The `pose_turn30_*` renders show a bend of 0.1 rad per joint (about 30° total) with no tearing or wedge smearing.
- **Weights:** up to 4 influences per vertex, normalised and stored as unsigned bytes. The body blends across each joint over ±3.5 % SL. Fins blend from the body at their base to their own bone by mid-fin. Eyes are rigid to `head`.

## 6. Clips

All three are rotation-only, keyed every frame at 30 fps, with the last frame identical to the first (quaternion gap 0). There is no root motion.

`root`, `head`, `jaw`, `lip_up` and the gill covers are deliberately left un-keyed so the tank can drive them without the mixer overwriting it. As a result the head stays steady in every clip.

| Clip | Length | Body wave | Fins |
|---|---|---|---|
| `idle` | 3.0 s (90 f) | slow sway, 1 + 2 cycles, tail ≤ 0.06 rad | pectoral sculling at 1 Hz (±0.28 rad swing + flap), gentle dorsal/anal undulation, pelvics at 1 Hz |
| `swim` | 1.0 s (30 f) | travelling wave, 0.62 rad lag per joint; yaw amplitudes 0.015 → 0.17 rad from spine1 to tail | dorsal/anal trail the wave; pectorals partly tucked |
| `burst` | 0.5 s (15 f) | as swim × 1.7 (tail 0.29 rad) | dorsal and anal folded back (−0.30/−0.38 and +0.28/+0.34 rad), pectorals and pelvics tucked |

All three clips share one rest pose, so the tank can blend them by speed. `clips_contact_sheet_top.png` shows the frames.

## 7. Validation

- `scripts/validate_glb.py`: **ALL PASS**. Size, allowed and required extensions, bone names and count, identity joint frames, material names, 8-bit normalised weights, image sizes, triangles, snout at +0.015 m, symmetry about Z, weights summing to 1, clip names and lengths, loop closure, rotation-only tracks, and tank-driven bones left free.
- **three.js r186** (`scripts/test_threejs.html`, run headless by `run_threejs_test.mjs`): GLTFLoader with the meshopt decoder, SkeletonUtils clones, `ColorManagement.enabled = false`, ACES filmic tone mapping.
  - Loaded with no errors.
  - 40 fish, each with its own mixer blending idle/swim/burst: 240 draw calls, 177,760 triangles.
  - Screenshots: dark and bright backgrounds, close-up with iridescence on and off, side view, turn with jaw and gill flare, top view of the turn.
  - Bone check: `pect_R` sits at +Z (the fish's right), as the contract requires.
  - The run used SwiftShader (software WebGL), so its 25 ms/frame says nothing about GPU performance.
- **Blender re-import:** Blender 5.0 can't import meshopt GLBs, so the uncompressed twin (`work/post.glb`) was re-imported instead: 4,112 triangles (plus Blender's 80-triangle bone-shape icosphere), 20 bones, 5 materials, 3 actions. The compressed file was decoded and rendered by three.js.
- **Renders** (`renders/`):
  - orthographic left, right, top and front on 18 % grey with a 10 mm bar
  - a three-quarter view
  - close-ups of the head, wedge and fins
  - schools of 20 on dark and bright backgrounds
  - turn poses
  - the clip contact sheet
  - comparison sheets against the photos (`compare_*.png`)

## 8. Known limitations

- **One adult male only.** There's no female variant (rounder belly, rounded wedge corner) and no colour-form variants.
- **Colour was matched in Blender with the Standard view transform.** Under the tank's ACES tone mapping and bright lighting the body reads a little lighter and more peach. If it looks pale in the tank, lower the exposure or deepen `flank` in `make_textures.py`.
- The front-flank violet patch is softer than in photo 4, and the bluish speckling there isn't modelled.
- The **gill covers have no slit**: flaring bulges the skin. The mouth opens as a simple slit with a dark pocket.
- **Five materials mean five draw calls per fish** (240 for 40 fish), and each SkeletonUtils clone gets its own bone texture per primitive. If draw calls become the bottleneck, `eye`, `cornea` and `mouth` could be merged into `body` with an alpha-cut cornea.
- The lens catches reflections from bright backgrounds and can read grey rather than black in very bright scenes.

## 9. Files

```
references/                  photos (user-supplied), generated gap-filler, CREDITS.md
HarlequinRasbora_Master.blend  mesh, materials (Cycles: thin film, specular map), rig, actions idle/swim/burst
HarlequinRasbora_Realtime.glb  the tank asset
textures/                    procedural maps (as embedded in the GLB)
renders/                     validation renders, comparison sheets, three.js screenshots and report
scripts/                     fishshape.py (measurements), make_textures.py, build_model.py, rig_anim.py,
                             export_glb.py, validate_glb.py, reimport_check.py, render_*.py,
                             compare_sheets.py, silhouette_check.py, test_threejs.html, run_threejs_test.mjs
make_all.sh                  rebuild from scratch
```
