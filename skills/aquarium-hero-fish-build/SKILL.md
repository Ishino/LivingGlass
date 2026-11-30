---
name: "aquarium-hero-fish-build"
description: "Build a photoreal 'hero' fish in Blender for the Living Glass Aquarium (solitary, close-up species): reference-traced lofted body, ray-built fins, photo-projected skin, fin bone chains for live fin physics. No size budget."
---

> **In the factory repo:** same delivery folder and checks as aquarium-blender-build. The *built* gate also checks the hero rig contract: fin-ray chains `fin_<fin>_<ray>_<seg>`, the `_FINUV` attribute, un-keyed segments ≥ 2, and the clip set.

# Aquarium hero fish build

For fish that are shown **one at a time in a small tank**, where the viewer gets close: bettas, a gourami or angelfish centrepiece, a goldfish. **Realism wins over performance, and there is no size budget.**

Use this **instead of the standard schooling budget** in aquarium-blender-build. Everything else in that skill still applies (setup, photo-first references, build/render/compare/fix loop, three.js r186 validation, delivery zip and README), with **one override**: hero fish **project a verified photo onto the body** (section 3) instead of using purely procedural textures.

The benchmark is the wild silver angelfish (*Pterophyllum scalare*), which is the realism level to aim for. It shipped at about 150k triangles, with 4K body maps and 2K fin maps: about 18 MB as a 2K GLB and 44 MB with 4K body maps. A 3 MB hero fish is far too sparse.

The defining feature: **fins that move like fabric in water.** That needs three layers:
1. **Authored clips:** body and fin bases.
2. **Live fin physics in the tank:** spring and drag on fin-ray bone chains.
3. **Membrane ripple:** a per-vertex fin coordinate the tank's shader animates.

The contract in sections 5–8 is what lets the tank drive layers 2 and 3. Follow it exactly.

## 1. Realism targets

- **Silhouette and proportions from verified photos.** For long-finned forms, measure fin spans in % SL from several photos, because fins vary a lot between individuals.
- **Fins are the hero:**
  - Membranes are thin, with modelled rays (tapered, branching towards the edge, segmented).
  - Edges are irregular where the variety demands. A crowntail's rays extend past a webbing that is cut back; a halfmoon's caudal spreads to 180°.
  - Membrane density varies: thicker and more opaque near the rays and base, sheer between rays and at the edge.
  - Fins should be able to fold (rays converge) and fan (rays spread).
- **Body:**
  - Real scale rows with per-scale pigment and relief.
  - Gill covers that flare, with the branchiostegal membrane (the betta's "beard") as geometry when the species flares.
  - Lips and jaw, a deep eye socket, and an eye with a separate cornea.
- **Colour:**
  - The body's colour comes from the projected photo (section 3).
  - Fins have ray-aligned colour streaks and a translucent edge band.
  - Iridescence only where it doesn't tint the whole body (see the lessons in section 10).
- **Look-alikes and varieties:** name the exact variety (e.g. *black crowntail*, *steel-blue halfmoon*) and model *that*, matching its finnage and colour standards.

## 2. Build techniques (proven on the angelfish)

Build everything procedurally from scripts. Every measurement lives in **one parameters module** (e.g. `fish_params.py`) expressed in the **pixel space of the true side-on reference**, with a single px → metre conversion (standard length in px ÷ SL in m). Shape changes are then made in one place, and every texture and render can be checked pixel-for-pixel against the reference.

### 2.1 Measure from the side reference
- Trace the dorsal outline, the ventral outline and the **widest-level line** (the level where each cross-section is widest, which is not the body axis) as point lists. Interpolate them with PCHIP so the curves never overshoot.
- Take the half-width at each station from the top view, as a separate curve.
- Trace the eye centre and radius, the operculum margin, preopercle, nostril, mouth corner, pectoral base, pelvic origin and the pigment-bar centrelines (with per-point half-widths), all in the same pixel space.
- **Overlay check before building:** draw every traced curve, fin ray and outline over the reference at 2× and look at it. Fix tracing errors here, because they are cheap now and expensive later.
- Reference sheets are often inconsistent with each other: the front view may be fatter than the side and top imply, or a texture sheet may show a different bar count. The **side photo is the authority**. Record every deviation in the README.

### 2.2 Body: one closed lofted mesh
- **Stations** along the length: dense at the lips and head (sub-pixel steps at the snout), regular along the trunk, closing at the peduncle.
- **Cross-sections** as superellipse-style curves around the widest-level line. Use separate exponents above and below it, blended along the body: rounded at the head, lenticular (sharp-ridged) on the trunk, rounder again at the peduncle. This gives a deep, laterally compressed body with real volume, not an extruded silhouette.
- **Local sculpting** as lateral displacement, in reference pixels, faded out towards the dorsal and ventral ridges:
  - eye socket (sunken disc with a soft rim)
  - operculum step (raised plate with a groove behind its margin, faded at its ends)
  - preopercle ridge
  - lip swelling
  - pectoral base lobe
- **Mouth:** add a few shrinking rings inside the lip rim to form a cavity, then cap it. Cap the peduncle end too. The body must be manifold.
- Quads throughout, with a Subdivision modifier (viewport 0, render 1). About 180 stations × 160 ring vertices is the right density.

### 2.3 Eyes
- An **eyeball cap** oriented along the head-surface normal at the eye centre (relaxed towards lateral), standing a few px proud of the head. The iris is flat and slightly concave, with a sunken pupil.
- A **separate cornea dome** covering only the iris and pupil, lifted ~0.4 px and feathering into the eyeball just outside the limbus. In Cycles it is glass (IOR 1.376, roughness 0.03, shadows off). In the GLB, swap it for a thin alpha shell (about 12 % alpha), because many real-time viewers don't support transmission.
- The iris texture is procedural: radial fibres from polar noise, a limbal ring, a gold pupil margin and species-specific flush colours. Continue any eye bar through the iris at reduced strength.

### 2.4 Fins: built from rays
- **Each ray is a quadratic Bezier** (base → control → tip) traced on the reference. Bases sit slightly inside the body outline; tips follow the fin edge. Mark rays as `spine`, `soft` or `simple`.
- The membrane is interpolated between rays (PCHIP over the ray index), subdivided across (≥ 4 per gap) and along (≈ 40 steps). Scallop the membrane edge between ray tips (deeper between spines).
- Make each fin a **two-sided thin shell**:
  - **Thickness:** a thin membrane, ridged over the rays (thicker over spines), with a **root flare** buried inside the body so there's no visible seam. Scale the flare down on short rays, or it pokes out.
  - **Shape:** a gentle sinusoidal **camber** across the fin, growing towards the edge, so nothing looks like a flat plate.
  - **Closure:** close the root edge; the margins stay single-edge.
- **Fin UVs:** U = ray index, V = distance along the ray. Rays are then straight vertical lines in texture space, and `_FINUV` comes for free (section 6).
- **Pectorals:** build the fin in its own flat frame, then place it on the flank (e.g. 34° out, 14° tilted down).
- **Filaments** (pelvic, or long trailing rays): tapered tubes along a cubic Bezier with a flattened, asymmetric cross-section (rounder at the leading edge), with ≥ 80 segments along their length for smooth bending.

### 2.5 Body UVs: the flank pelt
- **U** = arc length along the widest-level line (snout → tail). **V** = signed arc length round the cross-section from that line (+ dorsal). Use a constant texel density, e.g. 45 px/mm at 4096².
- **Both flanks share the same UVs**, so markings are identical on both sides and there is no visible seam. If the species is asymmetric, give the right flank its own island.
- When generating textures, compute **per texel the reference-pixel position (x, y)** of that pelt point. Anything traced on the reference (bars, operculum, nostril, photo pixels) then lands exactly where it belongs.

## 3. Skin: photo projection blended with procedural layers

This is what made the angelfish read as a real fish. A purely procedural scale lattice looks like tidy roof tiles in close-up.

**Photo requirements:**
- A sharp, evenly lit, true side-on photo of the exact variety, fins spread, at the highest resolution available.
- Resolution is the limit on close-up sharpness. At ~7 px/mm the angelfish head close-up was soft, so aim for ≥ 15 px/mm on the body if any source has it.
- The licence must allow derivative use: CC0, CC-BY (credit it) or the user's own photo. CC-BY-SA makes the textures share-alike, so ask the user first. Never use NC or ND photos. Record it in `references/CREDITS.md`.

**Photo preparation**, all in reference pixel space:
1. **Compress the baked highlights:** above the 88th luminance percentile of the body, keep only 35 % of the excess.
2. **Mask out everything that isn't skin:** a band around the outline (background bleed), the eye, fin roots that overlap the body, and any fin lying across the body. Inpaint the mask (OpenCV Telea); this smooth fill is used **only for tone matching**.
3. **Replace fins lying across the body with real skin** copied from a nearby clean area where the markings run parallel (e.g. 100 px higher on the flank when the bars are near-vertical). Tone-match the copy with a low-pass ratio against the inpainted fill, and feather the edges.
   - The source area must lie inside the body. A copy from below the angelfish's pectoral landed outside the body and pulled in grey background.
   - Any sideways shift must taper monotonically over a wide band, or it mirrors and smears.
4. **Weight map:** 1 where the photo is good, fading to 0 at masked areas and the outline.

**Blend into the body textures:**
- **Base colour:**
  - Sample the prepared photo into the pelt through the per-texel reference coordinates, with cubic filtering.
  - Where the weight is low, use procedural colour **pulled to the photo's local tone**: multiply it by low-pass(photo) ÷ low-pass(procedural), computed at 512² with a blur of ~1 mm. The joins then disappear.
  - On top of the photo, add only a faint procedural high-frequency layer (≈ 0.12 of its local contrast) plus fine grain from a scale photo tile. Stronger procedural scale outlines create a doubled scale pattern.
- **Normal map:**
  - Take the scale relief mostly **from the photo's own luminance**: denoise (blur ~1.6 texels), sharpen mildly (≈ 0.6 unsharp), band-pass (minus a ~10-texel blur), × ≈ 0.20 mm.
  - Keep the procedural scale lattice at ~25 % strength for close-up crispness.
  - Over-sharpening the photo turns the forehead into hammered metal.
- **Metallic and roughness:** derive the bar positions from the photo's luminance so the maps stay aligned with its pigment. Lower metallic by ~35 % where the photo is used, because the photo already contains the silver sheen.
- Keep a switch (e.g. `FISH_PHOTO=0`) that regenerates the fully procedural version.
- Albedo from a studio photo keeps some soft photographic shading even after highlight compression. Accept it, and note it in the README.

**Procedural fallback layers** (still needed under the mask, at the outline and for the normal map):
- **Scale lattice:** staggered elliptical cells in pelt space. Rows follow the body outline, and the row pitch shrinks towards the head and peduncle (smoothed). Per-scale hash values drive brightness, tint, blotch and tilt.
- **Pigment:** quantise each bar per scale (each scale is either pigmented or not, with jittered edges), with melanin concentrated in the scale centre and darker scale margins inside the bars.
- **Naked-skin details:** lips, mouth line, nostril, orbital ring, gill-cover margin and slit, pectoral base.
- **Supplied "seamless" tiles:**
  - Measure the seam ratio (wrap difference ÷ mean neighbour difference) and repair the tile if it is above 1.35 (half-offset blend). The angelfish's tile was 1.9–2.1.
  - Use only its high-pass (grain) and low-pass (mottling) components, mapped in lattice coordinates so they follow the body curve.
- **Supplied albedo sheets:** usually unusable as a texture (wrong layout, painted-in fins or gill covers, conflicting markings). Use them as colour reference only.

## 4. Fin and eye materials

- **Fin textures are procedural from a ray field:**
  - **Rays:** a distance field to the nearest ray, branching into two or four towards the edge, with segment joints every ~0.46 mm.
  - **Membrane:** fine ray-parallel striations, plus a scaly sheath at the root coloured like the adjoining body.
  - **Colour:** sample the palette (cream base, blue-grey membrane, pigment) from a reference fin photo. Dark pigment comes in bands of dashes that hug the rays. Continue the body bars into the fins.
- **Build alpha from scratch:** sheer membrane towards the edge, opaque rays, pigment and sheath. Never use a black photo background as transparency; extract a proper alpha mask from such references.
- **Material settings** (Principled BSDF):
  - Body: clear coat ~0.35 (roughness ~0.08) for the mucus film.
  - Fins: subsurface ~0.3 with a radius of ~0.5 mm. Higher values glow.
  - Thin pectoral fins: alpha ~0.11 between the rays, or they turn milky.
  - Closed two-sided fin shells use back-face culling, so each side draws once.
- Always set `metallicFactor` and `roughnessFactor` explicitly. Leaving them out makes glTF treat a material as fully metallic, which made the first betta's fins look like chrome.

## 5. Size and export (no budget)

- **No triangle, bone, material, texture-size or file-size limits.** Spend geometry and texture resolution wherever it improves realism: dense membranes subdivided along and across the rays, 4K body maps, 2K fin maps.
- Deliver the **full-resolution GLB**. Optionally also deliver a **2K variant** (body 2048, fins 1024) for weaker devices. Report triangle count, bones, materials, map sizes and both file sizes in the README.
- Use JPEG (quality ~90) for opaque maps and PNG for alpha maps. `EXT_meshopt_compression` is welcome where it doesn't visibly hurt quality.
- **Allowed extensions:** everything in aquarium-blender-build. `KHR_materials_transmission` + `KHR_materials_volume` are welcome on fins (single animal), **with** an alpha-blended fallback that still looks right without them.
- Export from an in-memory copy of the master (cornea swap, per-category texture downscaling for the variant), so the `.blend` stays untouched.

## 6. Rig contract

Axes, units and origin are as in the fish contract: **+X forward, +Y up, +Z the fish's right**, metres, origin at mid-SL.

**Standard bones** (the tank's turn bending, mouth and gill motion): `root, head, spine1-4, peduncle, tail, jaw, lip_up, operc_L, operc_R, pect_L, pect_R`.

**Fin-ray chains** (the tank's fin physics):
- Name each bone `fin_<fin>_<ray>_<seg>`:
  - `<fin>` is one of `caudal`, `dorsal`, `anal`, `pelvL`, `pelvR`, `pectL`, `pectR` (plus `beard` for a betta's branchiostegal membrane).
  - `<ray>` is a two-digit index, `00` at the leading or upper edge.
  - `<seg>` is `1` at the fin base up to `N` at the tip.
- **Size:** 4–7 segments per ray. Use enough rays for the fin to billow: big betta fins 8–16 rays, pelvics 2–3, pectorals 4–6.
- **Parenting:** segment 1 of each ray is parented to the body bone the fin grows from (`peduncle`/`tail` for caudal, `spine2-4` for dorsal/anal, and so on). Each further segment is parented to the previous one.
- **Orientation:** each segment's local +Y points along the ray, from base to tip, and its local X lies in the membrane plane, so the tank can bend it in and out of the membrane. Document any deviation.
- **Weights:** compute them analytically from the fin's (ray index, along-ray) coordinates, which section 2.4 provides directly:
  - Membrane vertices between two rays blend the matching segments of **both** neighbouring rays, by their distance across.
  - Along a ray, blend adjacent segments over about 30 % of the segment length (smoothstep).
  - No vertex may be weighted to a single distal segment of only one ray, or the membrane tears when neighbouring rays move apart.
  - Up to 4 influences per vertex, normalised, unsigned bytes.
  - Body weights: smoothstep blends between spine joints along the body.

## 7. Membrane ripple attribute

- Export a custom vertex attribute **`_FINUV`** (VEC2, float, or normalised unsigned short):
  - **x:** 0 at the fin base to 1 at the edge, measured along the ray.
  - **y:** 0 to 1 across the fin, from the leading or upper ray to the trailing or lower ray.
  - Body, eye and mouth vertices get (0, 0).
- With the ray-based fin construction this is simply the fin's (V, normalised ray index).
- The tank displaces fin vertices along their normal by a small travelling wave scaled by x², so add **enough loops across each membrane** (at least 3 between neighbouring rays) for the ripple to show.

## 8. Fin physics (implemented by the tank)

State this in the README with per-fin numbers so the tank can match your intent:

```
for each fin-ray segment s >= 2, every frame (sub-stepped at 120 Hz):
  theta   = 2D bend offset of s from its clip pose (about local X: out of membrane, about local Z: in membrane)
  v_perp  = world velocity of s's midpoint, perpendicular to the ray, in s's frame
  theta'' = -k * theta - c * theta' - drag * v_perp / segLength
  |theta| <= thetaMax (per segment)
```

Suggested starting values are about k 60, c 4, drag 1.5, thetaMax 0.6 rad. Long, soft fins (betta caudal) want lower k and higher drag; short fins (pectorals) stiffer.

- **Per-fin values** in a README table: `k`, `c`, `drag`, `thetaMax`, and whether the fin may also fold or fan.
- **Your three.js test** should implement this formula: spin the fish through hard turns, a sudden stop and a burst, and check:
  - no tearing or interpenetration with the body
  - fins trail and billow believably
  - motion settles in about 1–2 s

## 9. Clips

All clips are 30 fps, linear, seamless, with no root motion, and a steady head except in `breathe`.

- **Key only the standard bones and segment 1 of each fin ray** (fin base: fold, fan, flare). Leave segments ≥ 2 **un-keyed**, so the physics owns them.
- **Leave un-keyed:** `root`, `head`, `jaw`, `lip_up`, `operc_L/R`, so the tank can drive them.
- Motion should be restrained and elegant; whole-body oscillation should be small.

| Clip | Loop | Content |
|---|---|---|
| `idle` | yes | hovering, pectoral sculling, slight fin breathing (fan/fold), 3–5 s |
| `swim` | yes | slow cruise, gentle body wave; long fins are *carried*, not flapped (physics adds the flow) |
| `burst` | yes | quick dart, fins folded |
| `flare` | yes | display: gill covers and beard out, all fins fanned to the maximum, body slightly curved (betta) |
| `breathe` | no | rise and surface gulp for labyrinth fish (head tilts up, mouth opens); 1.5–2.5 s |
| `rest` | yes | resting on a leaf or the bottom, fins relaxed and drooping, slow gill movement |

In the README, document each clip's duration and where the fins are fanned or folded.

## 10. Validation (in addition to aquarium-blender-build)

- **Pixel-matched orthographic renders:**
  - Frame the left-profile camera so the orthographic scale equals the reference width × the px → m factor, with the same image size and centre. The render then overlays the reference 1:1.
  - Match the background grey to the reference.
  - Compute a **filled-silhouette IoU** (close small gaps, fill the outer contour) and save a sheet: reference | render | reference with the render outline in red. The angelfish reached 0.85; remaining gaps were fin posture.
  - For top and front views, compare width ÷ length ratios against the reference.
- **Close-up renders** (Cycles):
  - head and eye
  - scales
  - a fin membrane against a dark background with a back light (shows translucency) and against a bright one
  - the full fish flaring
  - an underwater three-quarter beauty render (AgX, dark teal gradient, top light plus a rim light behind the fins)
  - Compare each with the verified photos.
- **Lighting calibration:** check exposure on the first textured render. The angelfish's first renders were washed out until the light energies were scaled down ~12×.
- **Mesh checks:** non-manifold edges (only intended open margins), zero-area faces, loose vertices, weight sums = 1, max influences ≤ 4, UVs in 0–1, and no missing image files.
- **Re-import the GLB** into a fresh scene and confirm objects, vertices, skin, clips and materials.
- **Motion previews** (MP4) from the three.js test with the physics running: a slow cruise, two hard turns, a stop, `flare` and `breathe`. Judge them against a real reference video of the species: do the fins trail, billow and settle like fabric in water?
- **Transparency:**
  - check overlapping fins (caudal behind anal and dorsal) for sorting errors
  - check the fins against dark backgrounds for milkiness (r186 blends in linear light)
  - with transmission, check the fins still look right with it disabled
- **Performance:** measure one fish at 60 fps on an ordinary laptop GPU if you can, and report the result; it is not a hard limit. SwiftShader timings don't count.

## 11. Practical lessons

- `pip install bpy` gives Blender as a module (5.x). Render with Cycles on CPU, with OpenImageDenoise.
- **4K texture generation is memory-hungry.** Keep arrays float32 end to end (including the smoothstep and distance helpers), process the scale lattice in row chunks, and free large arrays once a map is saved.
- Full six-view renders take 10+ minutes on CPU. Run them in the background, chained, and iterate at 0.6–0.7 scale with ~32–40 samples.
- Thin-film iridescence on the whole body turned it pink, so leave it off or restrict it to small regions.
- High fin subsurface and strong back lights make fins glow. Tune both against a dark background.
- Keep every step as a script (`fish_params.py`, `make_textures.py`, `build_fish.py`, `render_views.py`, `compare_refs.py`, `export_glb.py`, `validate.py`) so the whole asset rebuilds from scratch.

## 12. README additions

- variety and standards followed
- fin spans in % SL
- the photo used for projection, with its licence, the masks and fills applied, and the fallback switch
- triangle, bone, material and map counts, plus file sizes of each GLB variant
- the bone list per fin
- the physics parameter table
- the clip table
- extensions and why each is used
- the `_FINUV` encoding
- deviations from inconsistent references
- known limitations