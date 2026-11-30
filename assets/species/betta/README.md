# Black crowntail betta — hero-tier asset for the Living Glass Aquarium

*Betta splendens* Regan, 1910, adult male, **double-ray crowntail**, **black (melano-type) with steel-blue scale sheen**.
Built procedurally in Blender 5.0.1 (`bpy`) from `goal-black-crowntail-betta.md`, then iterated (v5) against the follow-up modelling brief: editable parts, rig controls, saved poses, swim demo, material controls, and validation views under two lighting setups. **v6 (hero tier, no size budget):** roughly 2.3× the geometry, 4K body and 2K fin maps, and body skin projected from Dries's generated side view. Validated in Cycles and in three.js r186 with the hero-fish fin physics running.

Two deliverables:
- **`BlackCrowntailBetta_Master.blend`:** the editable Blender asset, with textures packed.
- **`BlackCrowntailBetta_Realtime.glb`:** the tank asset at full resolution, built from the same master.
- **`BlackCrowntailBetta_Realtime_2K.glb`:** the same asset with half-size maps, for weaker devices.

Deliver to the tank: **`BlackCrowntailBetta_Realtime.glb`** (7.7 MB), or the 2K variant (4.0 MB) for weaker devices.

**Why it isn't bigger:** file size follows texture content.
- **Textures:** almost all of the fish is near-black, so its 4K JPEG maps compress to about 1–2 MB each, where a brightly patterned fish's maps would not.
- **Geometry:** meshopt compression shrinks it about 5× with no visible loss.
- **Uncompressed geometry:** the same asset without meshopt (Blender's raw export) is 19.5 MB.

## Contract summary

| Item | Value |
|---|---|
| Triangles | **193,856** (body loft 174 rings × 192 columns ≈ 67k; fins ≈ 110k; eyes/cornea ≈ 13k; beard, cavities and linings the rest) |
| Vertices | 103,940 after the export weld |
| Bones | **218** |
| Materials | **6**: `body`, `fin_membrane`, `beard`, `eye`, `cornea`, `mouth` |
| GLB size | full **7.7 MB**, 2K variant **4.0 MB** (`EXT_meshopt_compression` + `KHR_mesh_quantization`) |
| Body maps | **4096 × 2048** JPEG q90 (base colour, metal-rough, iridescence); normal q95. 2K variant: 2048 × 1024 |
| Fin maps | **2048 × 2048** (PNG base colour + alpha; JPEG normal, metal-rough, iridescence). 2K variant: 1024 |
| Eye map | 1024 (2K variant 512) |
| Axes | +X forward, +Y up, +Z the fish's right; metres, real size; origin at mid-SL on the body axis |
| Skin | ≤ 4 influences, normalised unsigned bytes |
| Clips | `idle` `swim` `burst` `flare` `breathe` `rest`, 30 fps, linear, loops closed, no root motion |
| `metallicFactor` / `roughnessFactor` | written explicitly on every material (metallic 0) |
| `extensionsRequired` | only `EXT_meshopt_compression`, `KHR_mesh_quantization` |

## The Blender asset (v5)

### Scale and units
- **Scale:** 1 Blender unit = 1 metre. The scene unit display is set to millimetres.
- **Size:** the fish is real size: SL 45 mm from the snout tip to the caudal-fin base.
- **Axes:** +X forward (snout), +Z up, +Y the fish's left. The glTF export converts this to the tank's +Y up, +Z right.
- **Origin:** at mid-SL on the body axis.

### Scene layout
| Collection | Objects |
|---|---|
| `BCB_Rig` | `BettaRig`: armature with bone collections Body, Head, Fin_Caudal, Fin_Dorsal, Fin_Anal, Fin_Paired, Beard. The rig controls live here. |
| `BCB_Body` | `BCB_Body`, `BCB_Operculum_L/R` (separate gill covers with a dark inner lining), `BCB_Branchiostegal_L/R` (the beard), `BCB_GillCavity`, `BCB_MouthCavity` |
| `BCB_Eyes` | `BCB_Eye_L/R`, `BCB_Cornea_L/R` (separate transparent corneal shells) |
| `BCB_Fins` | `BCB_Fin_Caudal`, `_Dorsal`, `_Anal`, `_Pectoral_L/R`, `_Pelvic_L/R` (membranes); `BCB_FinRays_*` (free spike tips) |

- **Skinning:** every part is skinned to `BettaRig`.
- **Splitting:** the parts are split from one generated mesh. Each vertex stores its original index (`orig_vid`), and `export_glb.py` re-joins and welds them into the single skinned mesh the tank expects; the welded count matches the unsplit mesh exactly.
- **Textures:** all nine are packed into the .blend.

### Rig controls
These are custom properties on `BettaRig` (Object Properties → Custom Properties), each with min/max and a tooltip.
- **How they work:** each one drives an Action constraint (`CTRL_<name>`) on the bones it affects. The constraint layers a control action on top of whatever is playing, and adds nothing at 0.
- **Combining:** controls stack with each other and with the clips.

| Control | Range | Effect |
|---|---|---|
| `body_bend` | −1…1 | gentle body curve, ~24° nose to tail (+1 tail to the fish's right) |
| `tail_swing` | −1…1 | peduncle + tail swing, 16° |
| `caudal_spread` | −1…1 | −1 folded (~80°), 0 bind (160°), +1 full D (~180°) |
| `dorsal_spread` | −1…1 | −1 swept back along the body, +1 fully raised |
| `anal_spread` | −1…1 | −1 folded back, +1 fully fanned |
| `pectoral_L` / `pectoral_R` | −1…1 | +1 swings out/forward, −1 tucks against the flank (35°) |
| `pelvic_L` / `pelvic_R` | −1…1 | −1 folded back, +1 swung forward/spread |
| `operculum_flare` | 0…1 | gill covers open outward (0.42 rad), and the connected beard unfolds with them |
| `mouth_open` | 0…1 | jaw drops 0.35 rad, upper lip lifts slightly |
| `breathing` | 0…1 | subtle gill-cover lift + small jaw drop |

- **How fins fold and fan:** every ray rotates about its base in the membrane plane. Ray lengths never change, and rays keep their order, so folded webbing doesn't cross itself.

### Saved poses (pose assets)
- **`POSE_FullDisplay`:** the gill covers open and the beard unfolded; caudal ~180°, dorsal and anal fully fanned, pelvics swung forward, pectorals out, mouth slightly open.
- **`POSE_RelaxedCruising`:** covers closed and beard folded away inside; caudal ~130°, dorsal swept back low over the body (36 % of its bind angle), anal hanging back naturally (78 %), pelvics angled back (60 %), pectorals relaxed.

Both are actions marked as assets, so they appear in the Pose Library and can be applied from the Asset Browser.

### Swim demo
- **`DEMO_swim`:** 90 frames at 30 fps (two 1.5 s cycles); it is the active action when the file opens.
- **Body:** a restrained body wave of 0.8–6° per joint, with no eel-like wriggle.
- **Pectorals:** alternate paddling at twice the body rate.
- **Fin tips:** segments 2 onwards are keyed with a per-segment phase lag, so tips trail behind their bases.
- **Blender only:** in the tank the live fin physics produces this lag, so the demo is not exported.

### Material controls
Every material shares one node group, **`BettaControls`**. Edit the `SET …` value nodes inside it to change all materials at once.

| Control | Default | Effect |
|---|---|---|
| Base Tint | white | multiplies the base colour (keep near-white; the albedo is already very dark charcoal) |
| Roughness Offset | 0.0 | added to the roughness maps (clamped) |
| Scale Relief | 1.0 | strength of the body normal map (scale and skin relief) |
| Iridescence | 1.0 | scales the steel-blue thin-film sheen |
| Fin Transmission | 0.15 | transmission on the fin membrane, applied only where the webbing is thin (edge band, via `1 − alpha`) |

- **Iridescence is a real material response:** in Blender it is a Principled thin film (IOR 1.3, 130–190 nm) mixed in by a mask, and in the GLB it is `KHR_materials_iridescence`. It responds to light and view angle, and nothing blue is painted into the albedo.
- **Clear coat:** masked to the scaled flank (the R channel of the body roughness map), so the head stays matte and velvety.

## Variety and standards followed

- **Finnage:** Bettas4all show standard 2013, ch. 3I Crowntail.
  - **Caudal:** 12 primary rays, each forking once (double-ray).
  - **Webbing:** reduced to ~45 % of ray length between primaries; branches of one primary stay webbed to ~86 %, then fork into two free tips. The slots between spikes are smooth, round-bottomed U-shapes.
  - **Flared outline:** about 1.2 : 1 (measured 1.20 on photo 2).
- **Dorsal and anal are also double-ray** (9 and 11 primaries). The goal file said "unbranched dorsal" (the show standard), but all four verified photos show forked dorsal and anal spikes, and **photos win**.
- **Colour.** The goal targeted melano with only a faint sheen. The verified photos show:
  - a near-black fish with a **distinct steel-blue sheen on the scales and ray bases**, strongest on the rear flank;
  - a **matte, velvety head**.

  The model follows the photos. There is no copper, gold or green, the albedo is ~0.014 linear (not pure black), and the blue comes only from `KHR_materials_iridescence` (film IOR 1.3, 130–190 nm, the first-order blue band).
- **Crossray:** not modelled (normal double-ray, as the goal asked).

## Dimensions (SL = 45 mm)

Photos measured with a grid overlay; SL px: photo 2 = 722, photo 4 = 557, photo 1 ≈ 685 (tilted).

| Measure (% SL) | Photo 2 | Photo 4 | Photo 1 | **Model** |
|---|---|---|---|---|
| Body depth (max) | 33 | ~37 | — | **34** (v3 back line) |
| Head length (snout → opercle edge) | 31 | — | — | **30** |
| Eye diameter (visible) | 8.0 | — | — | **~8** |
| Caudal length (base → mid tips) | 51 | 70 | 61 | **61** (median) |
| Dorsal height, front / rear ray | 35 / 52 | 28 / 59 | — | **36 / 62** |
| Anal depth, front / mid / rear | 32 / 51 / 57 | — / 57 / 59 | — | **32 / 56 / 62** |
| Pelvic length | 38 | 46 | — | **44** |
| Pectoral length | 17 | ~20 | — | **20** |
| Caudal spread, flared | ~150–170° (dorsal overlaps) | — | — | **160° bind → ~179° in `flare`** |

Total length with fins: **71 mm** (bbox 71 × 59 × 13 mm in the bind pose).

## Geometry

- **Body:** a loft of 174 rings × 192 columns (v6; it was 117 × 96). The density multipliers `KC`, `KR`, `FIN_NA` and `FIN_NC` live in `geom.py`. In v3 the back line follows a trace drawn over photo 2 (registered to the photo, then sampled every 0.05 SL): a long, even rise from the snout to a peak at the dorsal origin (0.183 SL above the axis), a slope down under the dorsal fin, a dip to 0.080 SL just before the tail, then up again to 0.112 SL where the peduncle flares into the caudal fin. Comparison: `renders/compare_backline.png`.
  - **Tail end (v4):**
    - **Belly line:** mirrors the back. It rises toward the peduncle and then takes a small downward nudge into the caudal base.
    - **Thinning:** the peduncle thins smoothly past the caudal base, from u = 0.90 to the end of the fleshy base, down to about 0.2 mm thick, so it merges into the fin.
    - **End shape:** the fleshy base ends in a convex curve, reaching furthest back at mid-height (u 1.14) and least at the top and bottom edges (u 1.03).
    - **Surface:** over that taper the scales fade out and the caudal rays continue under the skin as radial streaks (normal, colour, roughness and iridescence), so skin turns into fin gradually instead of ending in a blunt plate.
  - **Cross-section profiles:** from photo 2.
  - **Snout:** domed, with thick lips. Since v6 the upper and lower lips close onto a horizontal seam across the front (a slit seen head-on), not onto a point.
  - **Mouth:** a **real slit** from the lip tip to the mouth corners. Lower-lip vertices are duplicated, so the `jaw` opens a gap onto a dark mouth interior.
  - **Gill covers (v5):** separate objects with a real seam along the free edge (flap edge raised 0.2 mm) and a dark inner lining 0.07 mm under the skin.
    - **Hinge:** each cover hinges along its front edge, like a door. `operc_*` local X lies along the hinge, and +rotation opens the cover outward.
    - **Behind the cover:** a dark gill cavity.
  - **Lips (v5):** distinct upper and lower lip rolls either side of a real mouth slit, with a darkened mouth line running back to the corners.
  - **Eyes:** separate eyeballs (Ø 4.5 mm) set into sockets with a raised rim, each with its own **cornea** shell.
- **Beard (branchiostegal membrane), v5:** modelled as connected, folded tissue rather than a separate fin.
  - **Curtain:** a pleated curtain joins the inside of the gill cavity (weighted to `head`) to the free edge of each gill cover (weighted to `operc_*`), all the way up the opening and continuous across the throat. When the covers open, it is pulled out and fills the gap with dark folds.
  - **Outer frill:** a ruffled frill on the lower half rides on the four `fin_beard` chains. It is folded forward under the cover at rest and unfolds ~150° outward and back in display.
- **Scales (v5):**
  - **Size:** scale size follows the body's girth (28 rows round, each scale as long as it is tall), so scales diminish toward the caudal attachment instead of stretching.
  - **Relief:** very subtle: soft, shallow margins with faint growth rings (circuli).
  - **Coverage:** they begin behind the gill cover; the head carries only fine skin texture.
- **Fin overlap (v5):** the rear dorsal and anal rays lie slightly to either side of the caudal plane, so the fins overlap instead of intersecting when spread or folded.
- **Fins:**
  - **Membranes:** single double-sided sheets between rays. Since v6 each inter-ray strip is 10–18 columns across (cosine-spaced, so ≥ 3 loops between rays) by 33–45 rows along.
  - **Rays inside the webbing:** drawn by the fin textures (darker glossy stripe, normal-mapped ridge, blue iridescence near the base).
  - **Free spike tips:** flat ribbons in the membrane plane, sharing the membrane material and `_FINUV`. This way the tank's normal-direction ripple and the fin physics move rays and webbing together; closed ray tubes would balloon under a normal-direction ripple.
  - Ray paths curve slightly and alternate a small pleat out of plane, so the flared fins have depth.
  - **Raggedness (v2):** the fins are deliberately irregular, as on a real fish.
    - **Spikes:** lengths vary ±4.5 %, about 1 in 8 primaries is 10–20 % shorter, the two branch tips of each blade differ by up to 12 %, and each ray carries a random bend and a slight waviness.
    - **Slots:** each slot is skewed to one side and has a wavy margin; about 1 in 5 has an extra tear.
    - **Margin:** the last ~10 % of the webbing is cut back irregularly in the alpha map.
    - **Not affected:** the rays themselves, so physics and weights are unchanged.
    - **To change it:** `RAG` in `geom.py` scales all of this; 0 gives the clean v1 fins.

## Skin: projection from the generated side view (v6)

**Source:** `references/generated_v2/gen_side_flared.png`, Dries's own generated left profile, chosen by him for projection.
- **Why not a verified photo:** the four photos came without licence information, so they stay reference-only.
- **Resolution:** 16.8 px/mm on the body (SL 756 px).
- **Sharpness:** each image pixel spreads over about 4.7 texels of the 4K body map, so extreme close-ups are soft.

**Preparation** (`scripts/photo_prep.py`, outputs in `references/projection/`), all in the image's pixel space:
1. **Highlight compression:** above the 88th luminance percentile of the body, 35 % of the excess is kept.
2. **Masks:**
   - the eye and its socket ring;
   - the oversized nostril, a generated-image artefact;
   - the pelvic fin roots;
   - a 6 px band inside the outline, plus everything outside it.

   These are inpainted (OpenCV Telea, 16-bit). The fill is used only to match tones.
3. **Pectoral fin:** the fin lying across the body is replaced with skin copied 165 px further back at the same relative height between the outlines. It is tone-matched with a low-pass ratio against the fill and feathered.
4. **Weight map:** 1 where the image is good, falling to 0 at the masks and the outline.

**Mapping** (`scripts/photo_params.py`). The body geometry is unchanged: it is still measured from verified photo 2 plus your back-line trace. Each pelt texel (u, θ) maps to the image like this:
- **Height:** it takes its height fraction t between the model's own back and belly lines.
- **Along the body:** u is warped piecewise through landmarks: snout, eye centre (u 0.125), gill-cover edge (u 0.30) and caudal base.
- **Vertically:** t is placed between the traced back and belly outlines of the image.
- **Result:** the image's eye, gill-cover margin and caudal base land on the model's.
- **Both flanks:** they share the projection, so they are identical.

**Blending into the 4K maps** (`scripts/textures.py`):
- **Base colour:**
  - **Under the photo:** the projected image, with 0.12 of the procedural high frequency on top.
  - **Elsewhere:** the procedural layer. That means the back and belly ridges the side view can't see, the snout cap, and the tail taper.
  - **Tone match:** the procedural layer is pulled to the image's local tone with a low-pass ratio (about 1 mm, computed at 512 × 256). It is slightly darker toward the ridges.
  - **Contrast match:** it also gets the image's relative contrast between scale centres and margins, so the joins disappear.
- **Normal map:** mostly from the image's own luminance (denoise, mild unsharp, band-pass), with the procedural scale lattice kept at 25 % for close-up crispness.
- **Roughness and iridescence:** placed by the image's scale highlights rather than the lattice. Iridescence is about 40 % lower where the image is used, because the image already contains the blue sheen.

**Switch:** `BETTA_PHOTO=0 python textures.py` rebuilds the v5 fully procedural skin.

**Fin textures (v6):** procedural from the ray field at 2048:
- **Membrane:** fine ray-parallel striations, with faint branch lines splitting toward the edge.
- **Rays:** segment joints about 0.46 mm apart, and a blue-grey sheen at the ray bases fading along the fin.
- **Colour:** a darker membrane, with roughness raised to 0.42 so the fins read less plastic.

## Rig

All bone names follow the contract.

**Standard bones (14):**
- `root` at the origin.
- `head`: from the opercle line to the snout, pointing forward.
- `spine1` → `spine2` → `spine3` → `spine4` → `peduncle` → `tail`: pointing backward. Local Z = model up, local X = fish's left. `spine1` is parented to `root`, so the head and the spine are independent.
- `jaw`, `lip_up`: children of `head`, pointing forward from the mouth corner. Local X = fish's right, so **a negative rotation about local X opens the jaw**.
- `operc_L`, `operc_R`: children of `head`, from the hinge (u = 0.17) back to the edge. **A positive rotation about local X flares either cover outward.**
- `pect_L`, `pect_R`: children of `spine1`.

**Fin-ray chains** `fin_<fin>_<ray>_<seg>` (204 bones):

| Fin | Chains × segs | Bones | Segment-1 parent | `00` is |
|---|---|---|---|---|
| caudal | 12 × 5 (one per primary; both branches follow it) | 60 | `tail` | upper edge |
| dorsal | 9 × 4 (one per primary) | 36 | `spine2`/`spine3`/`spine4` by position | front |
| anal | 11 × 4 (one per primary) | 44 | `spine1`…`peduncle` by position | front |
| pectL, pectR | 4 × 4 each | 32 | `pect_L` / `pect_R` | upper |
| pelvL, pelvR | 2 × 4 each | 16 | `spine1` | leading |
| beard | 4 × 4 (`00`,`01` left; `02`,`03` right) | 16 | `operc_L` / `operc_R` | lower |

- **Orientation:** each segment's local +Y runs along the ray from base to tip, and local Z is the membrane normal (`align_roll`), so local X lies in the membrane. Bending about X is out of the membrane; bending about Z is in it.
- **Weights:**
  - **Membrane vertices** blend the matching segments of **both neighbouring chains** by their position across the fin, and adjacent segments over 30 % of the segment length (≤ 4 influences).
  - **Free spike ribbons** use the same across-fin blend, so **no deviation from the tearing rule was needed**. Spikes between two chains bend as the blend of both.
  - **Body:** smooth partition along the spine. Eyes, cornea and gill cavity are 100 % `head`. The gill flaps ramp from `head` at the hinge to `operc_*` at the edge. The lower lip goes to `jaw`, the upper lip partly to `lip_up`.

## `_FINUV` encoding

A VEC2 vertex attribute, stored as a normalised unsigned short; three.js names it `_finuv`.

- **x:** 0 at the fin base to **1 at the spike tips**, measured along the ray. The webbing edge sits at x ≈ 0.45 in the slots between primaries and 0.86–0.92 along a blade.
- **y:** 0 to 1 across the fin, from the leading or upper ray to the trailing or lower ray. The beard uses 0–1 across each side.
- **Body, eye, cornea, mouth and cavity:** (0, 0).

## Fin physics (for the tank)

The formula is exactly as in the contract and is implemented in `scripts/threejs_test/index.html`:
- sub-stepped at 120 Hz;
- the velocity of each segment's midpoint is taken in the segment's own frame;
- bending about local X is driven by the velocity along local Z, and bending about local Z by the velocity along local X;
- each segment lags behind its own motion.

| Fin | k | c | drag | thetaMax (rad / segment) | fold / fan |
|---|---|---|---|---|---|
| caudal | 22 | 3.0 | 2.6 | 0.45 | both |
| dorsal | 30 | 3.4 | 2.2 | 0.42 | both |
| anal | 28 | 3.4 | 2.4 | 0.42 | both |
| pelvL / pelvR | 40 | 4.0 | 1.8 | 0.40 | fold |
| pectL / pectR | 90 | 6.0 | 1.0 | 0.30 | fan |
| beard | 70 | 5.0 | 1.2 | 0.35 | no |

**thetaMax:** these values are per segment. The goal's 0.6–0.8 rad gave unrealistic curling across 4–5 segments, so I lowered them.

**Settling:** fins settle in about 1–1.5 s after the stop in the scripted test.

**Ripple:** the test shader uses amplitude 0.35 mm × x² and two travelling sines along x, phase-shifted by y. It is applied to `fin_membrane` and `beard`.

## Clips

Only `spine1-4`, `peduncle`, `tail`, `pect_L/R` and **segment 1 of every fin chain** are keyed: 56 rotation tracks per clip, every other channel stripped from the GLB.

`root`, `head`, `jaw`, `lip_up` and `operc_L/R` are left free for the tank. So are fin segments ≥ 2, which the physics owns.

| Clip | Frames / s | Loop | Fins | Body |
|---|---|---|---|---|
| `idle` | 120 / 4.0 | yes | slow breathing fan ±4 %; pectorals scull 2 Hz ±18° | sway ≤ 1.8° |
| `swim` | 36 / 1.2 | yes | caudal 86 % (~138°), dorsal 85 %, anal 90 %, pelvics 80 %; carried, not flapped | body wave 1.5→10°, 0.7 rad lag |
| `burst` | 15 / 0.5 | yes | **folded**: caudal 55 % (~88°), dorsal 50 %, anal 62 %, pelvics 40 %; pectorals tucked 32° | wave 3.5→25° |
| `flare` | 60 / 2.0 | yes | **fanned to max**: caudal 112 % (~179°), dorsal 118 %, anal 112 %, pelvics 130 % (swung forward), pectorals out; **beard frill unfolded ~150°** | constant curve 1.5–3°, 4 Hz tremble |
| `breathe` | 60 / 2.0 | no | fold to ~88 % and back | spine pitches down up to 3.5° (head-up attitude relative to body) |
| `rest` | 120 / 4.0 | yes | **drooping**: caudal 70 % (~112°), dorsal 72 %, anal 84 %, pelvics 60 % | slight curve and sag |

**Tank-side for `flare` and `breathe`:** the head is un-keyed, as the contract requires, so the tank adds the parts that use free bones. In my test:
- `flare`: gill covers +0.38 rad about local X, jaw −0.12 rad.
- `breathe`: root pitched up to ~0.5 rad, jaw opened to −0.35 rad.

## Materials and extensions

| Material | Mode | Notes |
|---|---|---|
| `body` | OPAQUE, double-sided (so the underside of a lifted gill cover and the lips are never culled) | maps: base colour, normal (overlapping cycloid scales, ~34 along the side × 28 rows round; free edges toward the tail; matte velvet head), metal-rough (roughness 0.30–0.38 on scales, 0.58 on the head); **iridescence** (factor map strongest on the rear and upper flank, thickness 130–190 nm, IOR 1.3); clearcoat 0.12 masked to the scaled flank (matte head); IOR 1.45 |
| `fin_membrane` | BLEND, double-sided | alpha 0.975–1.0 on unpaired fins (dense black), 0.82–1.0 on pectorals (sheer). Glossy ray stripes and normal-mapped ridges; blue **iridescence** on the rays near the base. No clearcoat, which avoids white grazing glints. No transmission. |
| `beard` | BLEND, double-sided | near-black, alpha 0.97, roughness 0.62 (matte tissue) |
| `eye` | OPAQUE | black pupil, dark iris, a thin restrained silver-grey ring at the pupil margin (as in the photos) |
| `cornea` | BLEND | black, alpha 0.25; clearcoat 1.0; IOR 1.376 |
| `mouth` | OPAQUE, double-sided | mouth interior, gill cavity and gill-cover lining; near-black, matte (roughness 0.78) |

**Extensions used:**
- **`KHR_materials_iridescence`:** the steel-blue sheen. Without it the fish is plain glossy black, which still reads correctly.
- **`KHR_materials_clearcoat`:** wet gloss on the scaled body (masked by `clearcoatTexture`) and the cornea.
- **`KHR_materials_ior`:** body 1.45, cornea 1.376.
- **`EXT_meshopt_compression` and `KHR_mesh_quantization`:** size. These are the only required extensions.

**Not used:**
- **Transmission/volume:** the alpha-blended fins already match the dense black photos, and it saves GPU cost.
- **KTX2 and Draco:** not allowed.

## Validation

**Cycles, the brief's views (`renders/v*.png`):** #808080 background, Standard view transform, rendered under two neutral setups:
- **lightbox:** soft, even illumination, matching the photos;
- **studio:** a directional key, a weak fill and a white rim, which checks the material doesn't depend on painted highlights or one camera angle.

| # | View | Files |
|---|---|---|
| 1 | Left orthographic, fully flared (`POSE_FullDisplay`) | `v1_left_ortho_flared_lightbox/studio.png` |
| 2 | Left orthographic, relaxed (`POSE_RelaxedCruising`) | `v2_left_ortho_relaxed_lightbox/studio.png` |
| 3 | Dorsal orthographic | `v3_dorsal_ortho.png` |
| 4 | Frontal orthographic | `v4_frontal_ortho.png` |
| 5 | Left three-quarter display | `v5_left_threequarter_display_lightbox/studio.png` |
| 6 | Head macro (gill covers closed) | `v6_head_macro_lightbox/studio.png` |
| 7 | Isolated caudal fin (display spread) | `v7_caudal_isolated.png`, `v7_caudal_isolated_studio.png` |

All twelve views on one page: `validation_contact_sheet.png`. Extras: `extra_underwater_dark.png`, `extra_bind_side.png`, `extra_tail_merge.png`.

**v6 hero-tier checks:**
- **Silhouette IoU:** filled silhouettes, in `compare2.py`:
  - display pose against the projection image: **0.67**;
  - against verified photo 2: **0.68**;
  - relaxed pose against the generated relaxed view: **0.73**;
  - dorsal view: 0.49.

  The body outlines coincide; the gaps are fin posture. The display pose fans every fin to its maximum, while both side references carry the dorsal swept back. From above, the model's fins are edge-on where the generated top view fans them.
- **Mesh checks** (`validate.py` on the master): 0 non-manifold edges, 0 zero-area faces, 0 loose vertices, 0 bad weight sums, at most 4 influences, all UVs in 0–1, all 9 images packed.
  - **Open edges:** 14,500 boundary edges, all on the intended open margins (fin membranes and ribbons, beard frill, gill-cover seam, mouth slit).
- **GLB re-import** (the raw export, which Blender can read without meshopt):
  - **Contents:** one skinned mesh, 193,856 triangles, 218 bones, the 6 clips, 6 materials, maps at full size, and `_FINUV` present.
  - **Compressed GLBs:** checked in three.js.
- **New close-ups:** `extra_scales_macro`, `extra_fin_dark_backlit` and `extra_fin_bright`.

**Matched-scale comparisons:** reference and render are aligned on the snout tip and the caudal-fin base. Each sheet shows the reference, the render, and an overlay with the model outline in red.
- `cmp_v1_flared_vs_photo2.png`: against verified photo 2.
- `cmp_v1_flared_vs_projection_ref.png`: against the projected generated side view.
- `cmp_v2_relaxed_vs_generated.png`: against the generated relaxed view (supporting only).
- `cmp_v3_dorsal_vs_generated.png`: against the generated dorsal view (supporting only).

**What I checked and corrected while iterating:**
- **Gill covers:** they used to flare as flat "ears" with square corners (vertical hinge). They now hinge along the front edge.
- **Beard:** it used to show as a stray spike under the throat. It is now connected curtain plus frill.
- **Gill opening:** a bright sliver along the open cover came from the glossy underside and the clear coat. Fixed with the inner lining and a matte head.
- **Scales:** they used to read like fingerprints in the macro view. The circuli and relief are now reduced.
- **Light leaks:** two showed the bright background through the head, and both are now closed.
  - **Gill opening:** a slit between the body-side rim of the opening and the gill cavity read as a white crescent behind the open cover. A dark rim wall now closes it.
  - **Mouth:** with the jaw dropped, a gap at the front of the open mouth showed through to the other side. The mouth interior now reaches right up behind the lips.
- **Relaxed pose:** the dorsal stood too upright against the generated relaxed view, so it is now swept back further (36 % of its bind angle), with the anal at 78 %.
- **Beard:** I tried several unfold directions for display (including folding it more downward); the ~150° outward and backward unfold reads best in the frontal and three-quarter views.

**Measured against the references:**
- **Body width:** about 0.19 SL from above, against about 0.185 SL in the generated dorsal view.
- **Width to depth:** about 0.63 head-on, against about 0.68 in the generated front view.
- **Fins:** thin edges from above and head-on.

**three.js r186 (`renders/threejs/`)** ran headless (SwiftShader) with GLTFLoader + MeshoptDecoder + SkeletonUtils, `ColorManagement.enabled = false` and ACES filmic tone mapping:
- **Stills:** every clip on dark and bright backgrounds, plus side, front, top and close-up views of `idle` and `flare`.
- **`motion_dark.mp4` (14.5 s, scripted):** slow cruise → hard left turn → burst with a hard right turn → sudden stop → `flare` → `breathe` → `rest`.
- **Checks:**
  - fins trail and fold through the turns and settle after the stop;
  - no membrane tearing (the shared-weight rule holds);
  - the beard emerges in `flare`;
  - the caudal sorts correctly behind dorsal and anal (single blended primitive, double-sided);
  - the fish stays readable against the dark background through its blue sheen and rim highlights.
- **Export check:** the joined and welded export has 46,237 vertices. That is exactly the number of vertices the unsplit mesh uses; it generates 46,307, but 70 are unused rows in the beard frill where it fades out, and the split drops them. The compressed GLB loads in three.js with 82,954 tris, 218 bones, 156 physics segments, 6 clips × 56 tracks and `_finuv` x ∈ [0, 1]. None of the Blender-only actions (`CTRL_*`, `POSE_*`, `DEMO_swim`) are exported.

## Rebuild

`scripts/make_all.sh` rebuilds everything in order: projection prep → textures → master .blend → raw GLB → real-time GLB (extensions, channel strip, meshopt) → 2K variant → validation. `scripts/render_all.sh` re-renders the Cycles set. `scripts/threejs_test/run_test.mjs` runs the three.js validation.

You can also open `scripts/threejs_test/index.html` from a local web server with the GLB two folders up. It loads three r186 from unpkg.

**Query parameters:**
- `?bg=dark|bright`
- `&clip=…`
- `&scenario=1` for the scripted path
- `&phys=0` / `&ripple=0` to toggle physics and ripple

| Script | Purpose |
|---|---|
| `geom.py` | all geometry, weights, `_FINUV` and bone layout (numpy, no bpy) |
| `photo_params.py` | traced outlines, landmarks and masks on the projection image (its pixel space) |
| `photo_prep.py` | prepares the projection image: highlight compression, masks, fill, pectoral replacement, weight |
| `textures.py` | 4K body / 2K fin / 1K eye maps: projection blended with procedural layers (`BETTA_PHOTO=0` for fully procedural) |
| `make_variant_2k.py` | half-size texture set for the 2K GLB variant |
| `validate.py` | mesh checks on the master (non-manifold, zero-area, loose, weights, UVs, packed images) and GLB re-import |
| `materials.py`, `clips.py`, `controls.py`, `build_blend.py` | Blender scene, parts and collections, materials and the `BettaControls` group, armature, tank clips, rig controls, pose assets, swim demo |
| `export_glb.py`, `post_gltf.mjs` | export and post-process |
| `render.py`, `compare.py`, `compare2.py`, `render_all.sh` | validation renders (`--light lightbox|studio`, `--only` to isolate parts) and matched-scale comparison sheets |

## Verified features and estimates

| Feature | Basis |
|---|---|
| SL 45 mm; body depth 1/3 SL; head 30 % SL; eye ~8 % SL; back and belly line; fin spans | **measured** on photos 1, 2 and 4 (back line from your trace) |
| Double-ray crowntail: 12 caudal primaries forking once; webbing ~45 % between primaries, ~86 % within; forked dorsal and anal spikes | **photos**, consistent with the Bettas4all standard |
| Colour: near-black, steel-blue sheen strongest on the rear flank and ray bases, matte head, black eye with a thin grey ring | **photos** |
| Body width (~0.19 SL) and frontal cross-section | **estimate**, cross-checked against the generated top and front views (supporting only) |
| Mouth cavity depth, gill-cavity depth, gill-cover hinge line | **estimate** from general betta and fish anatomy |
| Beard extent and fold pattern | **estimate**: the photos show the fish not flaring, so the beard comes from species anatomy plus the generated front view |
| Scale count (~34 along the side × 28 round) | **estimate** from the photos' visible rows |

## Known limitations

- **Head:**
  - **Shape:** simpler than the real fish. The lip rolls are modest compared with the generated head close-up, and the head is a little more tapered than in photo 2.
  - **Nostrils and opercle:** the nostrils are only small bumps, and the opercle edge is a seam with a 0.2 mm step rather than a sculpted rim.
- **Gill-cover opening:**
  - **Fill:** the beard curtain fills the gap, so the opening reads as dark folded tissue up to 0.42 rad. Keep the tank's flare at about 0.3–0.45 rad.
  - **Side view:** seen exactly side-on, the unfolded frill is close to edge-on, so the beard reads best in three-quarter and frontal views.
- **Folding:** fins fold by rotating whole rays in the membrane plane. The webbing compresses but does not pleat out of plane as it would on a real folding fin. The live physics and the ripple add some of that motion in the tank.
- **No reference video:** no openly licensed crowntail swimming video was reachable from the build machine. Physics values were tuned by eye on the scripted test. **Please check `motion_dark.mp4` against a real video** and adjust `k`/`drag` if the fins look too stiff or too floppy.
- **Rays inside the webbing are texture, not geometry:** this keeps the ripple artefact-free, but very close up the rays read as flat glossy stripes rather than raised tubes.
- **Tail join:** the fleshy caudal base now tapers into the fin. A soft curved boundary where the scales give way to the rays is still visible close up, as on the real fish.
- **Dark-tank readability:** on a near-black background the body and crown read through the blue sheen and rim highlights, but in three-quarter views the dense black fins are faint (see `renders/threejs/dark_*_threeq.png`). A rim or back light in the tank brings them out; I did not lighten the fins, since that would make them look like black lace.
- **Performance:** not measured on a real GPU; only SwiftShader was available. One fish with 194k triangles, 218 bones and two blended primitives should still be fine on a laptop GPU, and the 2K variant halves texture memory.
- **Projected skin:**
  - **Source:** it comes from a generated image, not a photograph, so its scale pattern is plausible rather than this individual's.
  - **Sharpness:** at 16.8 px/mm, macro views are soft.
  - **Baked lighting:** some of the image's soft shading and blue sheen is baked into the albedo, even after highlight compression.
  - **Flanks:** both are identical.
  - **Ridges:** the back and belly ridges, which the side view can't see, use the tone-matched procedural scales, and a change in scale size is visible there close up.
- **Mouth tip:** close up, the front of the lips still shows small creases where the lip rings converge.
- **Fins:** still single double-sided sheets, not closed two-sided shells, because a closed shell would double the alpha-sorting work for the dense black fins.
- **References:** the four photos were supplied without source or licence information. They are kept for reference only and must not be redistributed.
