---
name: "aquarium-asset-brief"
description: "Write the instruction set (goal file) for a new Living Glass Aquarium asset: a fish, invertebrate, plant, or rock/wood, ready to hand to a Blender build chat."
---

> **In the factory repo:** the species folder is `species/<id>/`. Start it with `python3 -m factory new <id> ...`, write the brief to `species/<id>/goal.md`, then `python3 -m factory advance <id>` runs the *briefed* gate. In chat, also send the file to the user.

# Aquarium asset brief

Produces `goal-<slug>.md`: one self-contained file the user attaches in their Blender chat (too long for `/goal`, which caps at 4,000 characters). It follows the pattern that worked for the angelfish, dwarf gourami, Amano shrimp and rummy-nose tetra.

## Steps

1. **Identify the asset and its class**: fish, hero fish (shown alone and close up), invertebrate, plant, or hardscape (rock/wood). Use the accepted scientific name and note old synonyms.
2. **Research before writing** (web search; FishBase, Seriously Fish, species descriptions, Tropica/ADA for plants, supplier/geology sources for stone):
   - Real-world size and proportions (fish: standard length in mm; plants: leaf size and growth form; stone: typical piece sizes).
   - **Look-alikes sold under the same name**, and the exact features that separate them (as with *P. rhodostoma* vs *P. bleheri* / *P. georgiae*). Put these in a "Get the right species" section. Never invent distinguishing features: cite what the sources support.
   - Colour, markings, surface (scales, cuticle, leaf venation, stone texture), behaviour or growth habit relevant to animation.
3. **Write the goal file** with these sections:
   1. Primary objective (real-time three.js aquarium; Blender + `bpy`; execute, render, inspect, fix; don't stop at a plan).
   2. Get the right species/variety (identifying features, look-alikes).
   3. **Reference gathering: real photographs first.** Openly licensed sources (Wikimedia Commons, iNaturalist CC-BY/CC0, FishBase, Tropica). List the views to collect. Verify each photo against the identifying features and reject ambiguous ones. Save to `references/` with `references/CREDITS.md` (URL, author, licence, features shown). Photos are visual reference only, never projected or sampled into textures; textures are procedural or painted. **Exception, hero fish:** the build projects a verified side-on photo onto the body (see aquarium-hero-fish-build). For those, the brief must ask for at least one sharp, evenly lit, true side-on photo at the highest resolution available, under a licence that allows derivative use: CC0, CC-BY (credited) or the user's own. CC-BY-SA only if share-alike textures are acceptable; never NC or ND. Mark it as the projection source in CREDITS.md.
   4. Generated images only to fill gaps (usually a top/front view), checked against the photos; photos win on disagreement. Include ONE standalone ChatGPT prompt in an appendix that asks the user to attach a verified photo as the reference, with explicit guard rails against the common look-alike errors.
   5. Specimen, proportions, real-world units (metres in Blender).
   6. Geometry, surface detail, materials (master: Principled BSDF; export: glTF PBR plus the allowed extensions where they help, e.g. iridescence for silvery fish, clearcoat for wet cuticle).
   7. Rig and clips (class-specific, below).
   8. Validation renders (orthographic side/top/front on neutral grey, three-quarter view, close-ups of the identifying features, underwater scene on dark and bright backgrounds), compared side by side with the verified photos; plus a three.js r186 test with the realistic instance count.
   9. Deliverables folder: `references/`, `<Name>_Master.blend`, `<Name>_Realtime.glb`, `textures/`, `renders/`, `scripts/`, `README.md` (decisions, dimensions, counts, rig, clips, materials, limitations).
   10. **Tank contract** for the class (copy from below).
4. **Deliver** the file with SendUserFile and summarise the species-identity points in a few lines, with sources.

## Tank contracts (three.js r186)

**Extensions:** allowed where they improve the look and degrade gracefully: iridescence, sheen, clearcoat, specular, ior, emissive strength, texture transform; meshopt compression and mesh quantization. Transmission and volume only for solitary or few animals, with an alpha-blended fallback. No KTX2/basisu or Draco yet. Only compression may be required. The aquarium-blender-build skill has the full list.

Common: **+X forward, +Y up (+Z is the animal's right)**, metres at real size, loops seamless (last frame = first), 30 fps, linear, no root motion. Skin weights as normalised unsigned bytes. JPEG for opaque maps, PNG for alpha. The integrator wraps the GLB; deliver only the `.glb`.

### Hero fish (solitary, close-up: bettas, centrepiece fish)
- Use the **aquarium-hero-fish-build** skill's contract instead of the schooling budget. **No triangle, bone, texture-size or file-size limits:** realism wins. The angelfish benchmark is about 150k triangles, 4K body and 2K fin maps, and about 18 MB (2K GLB) to 44 MB (4K GLB).
- Ask for a true side-on orthographic-style reference (the authority for tracing proportions and for the projected skin), plus top and front views.
- Fin-ray bone chains (`fin_<fin>_<ray>_<seg>`) for the tank's live fin physics, plus the `_FINUV` ripple attribute.
- Clips `idle`, `swim`, `burst`, plus `flare`, `breathe` and `rest` where the species does them.
- The brief should name the exact variety (finnage and colour) and ask for reference *videos* of fin motion as well as photos.

### Fish
- Origin at the midpoint of standard length on the body axis.
- Clips `idle` (about 3 s), `swim` (about 1 s cycle), `burst` (about 0.5 s cycle), with a steady head; the tank blends by speed.
- Bones: `root, head, spine1-4, peduncle, tail, jaw, lip_up, operc_L, operc_R, dorsal1, dorsal2, anal1, anal2, pect_L, pect_R, pelv_L1-3, pelv_R1-3` (use the subset that exists; add `adipose` for characins). The tank bends the spine for turns about the model's vertical axis, opens the jaw with a negative rotation about the lateral axis, and flares the gill covers and pectorals.
- Materials: `body` (skin), `fin…` (translucent fins), `eye`, `cornea`, `mouth`; max about 5.
- Budget by schooling count: solitary or pairs ≤ 30k tris, ≤ 8 MB; small groups ≤ 12k tris, ≤ 3 MB; schools of 20–40 ≤ 6k tris, ≤ 24 bones, ≤ 1.5 MB, body maps ≤ 1024 × 512, fin maps ≤ 512.

### Invertebrates (shrimp, snails, crabs)
- Origin on the ground plane under the body; in the rest pose the feet touch y = 0.
- Clips `idle`, `walk`, `graze`, `groom`, `turn_L` (+rotation about +Y), `turn_R`, `swim` (if it swims), `escape` (one-shot).
- README must state: walk cycle length and distance per cycle, turn degrees per cycle, escape travel distance and time.
- Bones: body segments plus per-appendage chains with documented names (Amano: `cephalothorax, abdomen_1-6, telson, uropod_L/R, antenna_L_01…, pereiopod_{1-5}_{L|R}_{segment}, pleopod_{1-5}_{L|R}`).
- Materials: `shell` (BLEND), `internal` (OPAQUE), `appendage`, `antenna`, `eye`, `setae` (MASK); translucency by alpha blending over opaque inner tissue; transmission/volume may be added on top for a glassier shell, provided the alpha-blended version still looks right without it.
- Budget: ≤ 25k tris, ≤ 2 MB, up to 10 at once.

### Plants
- No skeleton. Origin at the base, at substrate level; +Y up.
- Deliver 3–5 **variants** (different sizes and leaf counts) as separate meshes in one GLB, named `<slug>_v1…`, so planted groups don't repeat.
- Leaves as thin geometry or alpha-cut cards (`leaf` material, MASK, double-sided); stems separate (`stem`).
- **Sway weights in vertex colour R** (0 at the base, 1 at the leaf tips) so the tank's shader can move plants in the current. Optional G = per-leaf random phase.
- A low-detail version per variant (`<slug>_v1_lod1`, about 25% of the triangles).
- Budget: ≤ 3k tris per variant (carpets and tufts ≤ 600), one 1024 atlas, total ≤ 1.5 MB; dozens to thousands of copies render at once.

### Hardscape (rock, driftwood)
- No skeleton or clips. Origin at the bottom centre; the resting face down so it sits on the substrate at y = 0.
- 4–6 **variants** of different shapes and sizes in one GLB (`<slug>_v1…`).
- Each variant: unique albedo, normal and roughness (1024), plus a low-poly collision mesh named `<slug>_v1_collider` (≤ 200 tris, convex where possible).
- Budget: ≤ 8k tris per variant, total ≤ 4 MB.