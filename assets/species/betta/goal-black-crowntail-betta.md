# Goal: Black crowntail betta (*Betta splendens*, melano black, crowntail finnage), hero tier

## 1. Primary objective

Build a photorealistic, rigged, animated **male melano-black crowntail betta** for the Living Glass Aquarium, a real-time three.js (r186) web app. This is a **hero fish**: shown alone, in a small tank, often close up. Realism beats performance, within the hero budget in section 10.

Work in Blender through `bpy`. **Execute, render, inspect, fix, repeat.** Don't stop at a plan or a script: the job is finished when the GLB passes the three.js test and the validation renders match the verified photos side by side.

Use the **aquarium-hero-fish-build** skill (and through it aquarium-blender-build) for workflow, fin physics contract and validation. This file says *what* to build; those skills say *how*.

The defining feature is the **crown**: thick rays that run well past a webbing that has been cut back, so every unpaired fin ends in a fringe of free spikes. Those spikes, and fins that move like fabric in water, are what the viewer will judge.

## 2. Get the right species and variety

**Species:** *Betta splendens* Regan, 1910 (Siamese fighting fish). Old synonyms: *Micracanthus marchei* Sauvage, 1879; *B. splendens* var. *abbreviata* Pellegrin, 1925. Ornamental strains are line-bred and partly hybridised with *B. imbellis*, *B. smaragdina* and *B. mahachaiensis*; model an ornamental male, not a wild fish.

### Finnage: crowntail (CT), double-ray

From the Bettas4all show standard (Chapter 3I, Crowntail):
- **Qualifies as crowntail:** at least **33 % webbing reduction** between the primary rays in **all three unpaired fins** (caudal, dorsal, anal).
- **Caudal:** **12–13 primary rays** from the peduncle. Ideal is **double-ray**: each primary ray forks once, with **~50 % webbing reduction between primaries** and **~25 % between the two branches** of one primary. Rays straight and evenly branched. Overall shape a capital **"D"**, symmetrical about the horizontal midline; ideal spread **180°** when flared (more than 180° is a fault). Webbing smooth, no folds or overlaps.
- **Dorsal:** **9–14 thick, straight, unbranched rays**, ~50 % reduction. Fan-shaped (modified scalene trapezoid); base about two-thirds the width of the anal fin's base. Rear rays as long as the caudal rays, front rays slightly shorter and pointing slightly forward. Rear overlaps the upper caudal; it should not lie over the body.
- **Anal:** starts at the body's deepest point and runs roughly parallel to the body; ~50 % reduction between primaries; rear rays as long as the caudal rays, front shorter and directed forward; rear overlaps the lower caudal.
- **Ventrals (pelvics):** full, clearly jagged, length from base to tip about **5/6 of the anal-fin width**.
- **Pectorals:** D-shaped, two-ray branching, clearly jagged.
- **Flared outline:** fits an oval about **1.2× as long as tall**; upper and lower halves nearly mirror each other; the anal does not hang below the caudal's lower edge and the dorsal does not rise above its upper edge. The caudal's outer-ray attachment splits total length about **60 / 40** (body / caudal).

**Choose normal (non-crossed) double-ray** as the baseline. Crossray variants exist (branch tips curve outward and cross the neighbouring primary's tips, or inward in "reverse crossray"); treat crossray as an optional later variant, not this build.

### Colour: melano black

"Black betta" covers several genetically different fish. Model **melano**:
- **Melano black** (target): the deepest, most uniform black over body *and* fins; only a **low grey or dark-blue iridescence**, no bronzing. Fins may show darker melanophore speckling.
- **Black lace** (reject): less dark, with cellophane / translucent fin areas.
- **Black copper / metallic black / black dragon** (reject): black overlaid with copper, steel or gunmetal metallic scales that flash bronze under angled light; dragon types look armoured.
- **Blue-black bicolours** are often mis-sold as melano (reject: blue body under the black).

### Look-alikes sold as "crowntail" (reject as references)
- **Combtail:** webbing reaches more than two-thirds of the way up the rays; soft dips between rays rather than free spikes.
- **Halfmoon or delta with spiky edges** (incl. "halfmoon crowntail" crosses): full webbing with only a ragged margin, or spikes on just one fin.
- **Crowntail plakat:** short-finned show form (dorsal ~40 % reduction); not our long-finned fish.
- **Females:** short fins, no long crown; not our fish.
- **Damaged or fin-rotted fish:** irregular torn edges are not crown. Real crown spikes are evenly spaced, one (or a forked pair) per ray.

## 3. Reference gathering: real photographs and video first

Sources: Wikimedia Commons (Category: *Betta splendens* and sub-categories), iNaturalist (CC-BY / CC0 only), FishBase user photos (CC-BY), Flickr CC-BY. Search "crowntail betta", "melano crowntail", "black crowntail betta".

Collect at least:
- **Side view, flared,** full fish, fins spread (the key view; ideally 3+ different fish).
- **Side view, relaxed** (fins partly folded, as when cruising).
- **Caudal close-up** showing the primary / branch structure and webbing depth.
- **Dorsal and anal close-ups** (ray count, webbing depth, spike spacing).
- **Head close-up** (eye, lips, gill cover, beard visible if flaring).
- **Front or three-quarter view, flaring** (gill covers and branchiostegal "beard" out).
- **Top view** if any exists (rare; see section 4).
- **Reference video** of fin motion: a crowntail (any colour) cruising, turning, stopping, flaring; and any betta taking a surface breath and resting on a leaf. Openly licensed if possible (Commons, CC-BY on YouTube/Vimeo). If you can't fetch video, ask the user to supply a clip or link. Video is the yardstick for the physics, so don't skip it.

**Verify every photo** against section 2: crowntail by the standard (≥ 33 % reduction on all three unpaired fins, free spikes per ray), adult male, and for colour references a true melano (uniform black, no copper / blue body). A non-black crowntail is fine for *finnage*; a black halfmoon is fine for *colour and body surface*. Tag each photo with what it is valid for. Reject anything ambiguous, heavily edited or AI-generated.

Save to `references/` with `references/CREDITS.md`: URL, author, licence, and which features it shows (finnage / colour / head / motion). **Photos are visual reference only:** never project or sample them into textures. All textures are procedural or painted.

## 4. Generated images: only to fill gaps

Real top and front views of a flaring crowntail are scarce. Only for those gaps, the user can generate an image with the prompt in the **Appendix**, attaching one verified side-view photo as the reference. Check every generated image against the photos (ray count, webbing depth, colour); **photos win on any disagreement.** Never use a generated image for colour or fin structure that a photo already shows.

## 5. Specimen, proportions, units

- One adult male, prime condition, symmetrical crown.
- **Standard length (SL): 45 mm** (0.045 m) as the working size. FishBase gives 6.5 cm TL maximum and Seriously Fish lists 70 mm SL; ornamental males are usually smaller in body. Check against a photo with a scale reference and adjust within 40–50 mm if needed; record the final value.
- **Total length with fins:** follow the 60/40 split, so about 75 mm when relaxed. Fins vary a lot between individuals: **measure fin spans in % SL from at least three verified flared photos** and use the median. Record caudal length, dorsal and anal vertical extent, ventral length, and spread angle (flared and relaxed) in the README.
- Measure body depth, head length, eye diameter, snout length and peduncle depth in % SL from photos the same way. The ornamental body is deeper and stockier than wild *Betta* species; don't borrow wild congener morphometrics.
- Metres in Blender, real size. Origin at mid-SL on the body axis.

## 6. Geometry, surface detail, materials

### Geometry
- **Body:** clean quad topology, deep eye socket, separate eyeball and **cornea** shell, upturned mouth with modelled lips and a jaw that opens, operculum edge as a real lip that can lift, **branchiostegal membrane ("beard")** as its own geometry tucked under the gill covers, visible when flaring.
- **Scales:** real rows (about 30 along the side), per-scale normal detail baked into the body normal map.
- **Fins (the hero):**
  - Every anatomical ray modelled as a tapered, segmented tube, thicker at the base. In the caudal, each of the 12–13 primaries forks once near the webbing edge.
  - Membrane is thin geometry between rays, ending **well short of the ray tips**: model the webbing depth from your measurements (around half of ray length lost between primaries, a quarter between the two branches of one primary). The margin between spikes is a smooth concave scallop, not a jagged tear.
  - **Free spikes** beyond the webbing taper to a fine point and may curve slightly; keep their length and spacing even.
  - Subdivide membranes **along and across** the rays, with at least 3 loops between neighbouring rays, so they bend and ripple smoothly.
  - Fins must be able to fold (rays converge) and fan (rays spread to the 180° flared caudal).
- Watch triangle use: fins may take half of the 120k budget; the many free spikes are cheap if tubes are 4–6 sided and taper to a point.

### Materials (≤ 8), master in Principled BSDF, export as glTF PBR

Suggested set: `body`, `fin_membrane`, `fin_ray`, `beard`, `eye`, `cornea`, `mouth`.
- **Always set `metallicFactor` and `roughnessFactor` explicitly** (metallic 0). Omitting them made the first betta's fins render as chrome.
- **Body:** near-black albedo, but **not pure black**: about 0.02–0.04 linear, so shading, sheen and specular can still describe the form. Low roughness on scales (wet), with per-scale roughness variation. A weak `KHR_materials_iridescence` layer giving only a **grey to dark-blue** sheen at grazing angles, strongest on the gill cover and upper flank, weakest on the belly. No copper, gold or green: that would make it a black copper.
- **Fin membrane:** black, dense near the body and along each ray, slightly sheerer between rays and toward the scalloped edge (alpha via a painted density map, alpha-blended, double-sided). Optional faint darker speckling. A very thin, slightly translucent edge band is acceptable; a cellophane or lace edge is not (that's black lace). `KHR_materials_transmission` + `KHR_materials_volume` may be added for a single animal, **with** the alpha-blended version still correct without them.
- **Fin rays:** black, slightly glossier and more opaque than the membrane, so the crown structure reads against light.
- **Beard:** dark, slightly translucent, thin.
- **Eye:** dark iris with a faint metallic ring if the photos show one; glossy `cornea` shell (clearcoat or high specular, IOR ~1.38).
- **Mouth:** dark interior.
- Keep all lighting out of the albedo.

## 7. Rig and clips

Follow the hero-fish rig contract exactly (section 10). Suggested bone allocation (≤ 220):

| Group | Chains × segments | Bones | Parent of segment 1 |
|---|---|---|---|
| Standard: `root, head, spine1-4, peduncle, tail, jaw, lip_up, operc_L, operc_R, pect_L, pect_R` | | 14 | |
| `fin_caudal` | 12 × 5 (one chain per primary ray; both branches follow it) | 60 | `peduncle` / `tail` |
| `fin_dorsal` | 9 × 4 | 36 | `spine2-4` |
| `fin_anal` | 11 × 4 (one chain per ~2 anatomical rays) | 44 | `spine1-4` |
| `fin_pectL`, `fin_pectR` | 2 × 4 × 4 | 32 | `pect_L` / `pect_R` |
| `fin_pelvL`, `fin_pelvR` | 2 × 2 × 4 | 16 | `spine1` |
| `fin_beard` | 4 × 4 (2 per side) | 16 | `operc_L` / `operc_R` |
| **Total** | | **218** | |

Rebalance if the photos call for it, but stay ≤ 220. Modelled rays without their own chain get weights blended from the neighbouring chains.

**Weights:** membrane vertices blend the matching segments of both neighbouring chains by distance across, and adjacent segments over ~30 % of segment length along the ray; ≤ 4 influences, normalised. **Crowntail deviation:** free spike vertices beyond the webbing carry no membrane, so they may follow their own primary ray's chain alone without tearing. Document this in the README.

**`_FINUV`:** x = 0 at the fin base to 1 at the **spike tips** (the webbing edge then sits around x ≈ 0.5–0.75); y = 0 to 1 from leading/upper to trailing/lower ray. Body, eye, mouth = (0, 0).

**Clips** (30 fps, linear, seamless, no root motion; key only standard bones and segment 1 of each fin chain; leave `root, head, jaw, lip_up, operc_L/R` and segments ≥ 2 un-keyed):

| Clip | Loop | Content |
|---|---|---|
| `idle` | yes | hovering, pectoral sculling, slow fin breathing (partial fan/fold), 3–5 s |
| `swim` | yes | slow cruise, gentle body wave; long fins carried, not flapped |
| `burst` | yes | quick dart, unpaired fins folded |
| `flare` | yes | gill covers and beard out, all fins fanned to max (caudal 180° "D"), body slightly curved |
| `breathe` | no | rise and surface gulp: head tilts up, mouth opens; 1.5–2.5 s |
| `rest` | yes | lying on a leaf or the bottom, fins relaxed and drooping, slow gill movement |

**Physics starting values** for the README table (tune against the reference video):

| Fin | k | c | drag | thetaMax (rad) | fold / fan |
|---|---|---|---|---|---|
| caudal | 25 | 3 | 2.5 | 0.8 | both |
| dorsal | 35 | 3.5 | 2.0 | 0.7 | both |
| anal | 30 | 3.5 | 2.2 | 0.7 | both |
| pelvics | 40 | 4 | 1.8 | 0.6 | fold |
| pectorals | 90 | 6 | 1.0 | 0.4 | fan |
| beard | 70 | 5 | 1.2 | 0.4 | no |

## 8. Validation

Everything in aquarium-hero-fish-build §7 and aquarium-blender-build, plus:
- **Orthographic side, top and front** on neutral grey; **three-quarter** view; underwater scene on **dark and bright** backgrounds.
- **Close-ups** (Cycles): caudal crown structure (count primaries and branches against the photos), dorsal and anal spikes, head and eye, scale iridescence, a fin against light and against dark.
- **Side-by-side sheets** with the verified photos for: flared side view, relaxed side view, caudal close-up, head.
- **Black-fish readability:** on the dark tank background the silhouette and crown must still read through sheen, specular and rim light. If the fish turns into a black hole, raise albedo slightly or adjust roughness and iridescence; don't add colour.
- **Colour check:** no copper, gold, green or blue body cast in any render. If it reads as black copper or blue-black, it's wrong.
- **three.js r186 test** with one fish and the physics formula running: slow cruise, two hard turns, a sudden stop, `burst`, `flare`, `breathe`, `rest`. Record MP4s and judge them against the reference video: spikes trail and settle, membranes billow without tearing, no fin passes through the body, motion settles in 1–2 s. Check fin sorting (caudal behind dorsal and anal), and with transmission disabled.
- Performance: one fish at 60 fps on an ordinary laptop GPU if measurable (SwiftShader doesn't count).

## 9. Deliverables

```
BlackCrowntailBetta/
  references/            (photos, video links, CREDITS.md)
  BlackCrowntailBetta_Master.blend
  BlackCrowntailBetta_Realtime.glb
  textures/
  renders/               (validation stills, comparison sheets, MP4s)
  scripts/               (all bpy and test scripts)
  README.md
```

README: variety and standard followed (melano black, double-ray crowntail, Bettas4all), final SL and fin spans in % SL, triangle / bone / material counts, bone list per fin, weighting deviation for free spikes, `_FINUV` encoding, physics table, clip table (durations, where fins fan or fold), materials and extensions with reasons, known limitations.

## 10. Tank contract (three.js r186), hero fish

- **Axes / units:** +X forward, +Y up, +Z the fish's right; metres at real size; origin at mid-SL on the body axis.
- **Clips:** 30 fps, linear, seamless (last frame = first), no root motion, steady head except in `breathe`. `idle`, `swim`, `burst`, `flare`, `breathe`, `rest` as in section 7.
- **Bones:** standard `root, head, spine1-4, peduncle, tail, jaw, lip_up, operc_L, operc_R, pect_L, pect_R`; fin-ray chains `fin_<fin>_<ray>_<seg>` with `<fin>` ∈ `caudal, dorsal, anal, pelvL, pelvR, pectL, pectR, beard`, `<ray>` two digits from `00` at the leading/upper edge, `<seg>` from `1` at the base. 4–7 segments per chain. Segment 1 parented to the body bone the fin grows from, each further segment to the previous. Each segment's local +Y runs along the ray base→tip, local X in the membrane plane.
- **Skin weights:** ≤ 4 influences, normalised, unsigned bytes.
- **`_FINUV`** custom attribute (VEC2) as in section 7.
- **Budget:** ≤ 120,000 triangles, ≤ 220 bones, ≤ 8 materials, body maps ≤ 4096 × 2048, fin maps ≤ 2048, GLB ≤ 15 MB with `EXT_meshopt_compression`.
- **Textures:** JPEG for opaque maps, PNG for maps with alpha.
- **Extensions:** allowed where they help and degrade gracefully: iridescence, sheen, clearcoat, specular, ior, emissive strength, texture transform; meshopt compression and mesh quantization. Transmission and volume allowed on the fins of this single fish, with an alpha-blended fallback. **No KTX2/basisu, no Draco.** Only compression may be marked required.
- `metallicFactor` and `roughnessFactor` set explicitly on every material.
- Deliver only the `.glb`; the integrator wraps it.

---

## Appendix: ChatGPT image prompt (gap-filling only)

Attach **one verified photo** (a flared side view of a true melano or very dark crowntail) and use this prompt as-is:

> Use the attached photograph as the exact reference for this fish. Create a photorealistic **top-down (dorsal) view** and a separate **front view** of the same fish: an adult male *Betta splendens*, **melano black, crowntail finnage**, fully **flaring** (gill covers and beard out, all fins spread), on a plain neutral grey background, even soft lighting, no water effects, no props, no text.
>
> Keep these exactly as in the photo:
> - **Crowntail:** thick straight rays that extend well past the webbing, so every unpaired fin (tail, dorsal, anal) ends in a fringe of evenly spaced free spikes. The webbing between rays is cut back to about half the ray length, with smooth curved scallops between spikes.
> - **Tail:** 12–13 main rays from the base, each forking once into two spikes near the edge; overall a symmetrical "D" spread to about 180°.
> - **Colour:** deep uniform black on body and fins, with only a faint grey or dark-blue sheen on the scales.
>
> Do NOT:
> - give the tail a smooth rounded or ragged-but-full edge (that's a halfmoon or veiltail), or webbing that reaches most of the way up the rays (that's a combtail);
> - add copper, gold, bronze, green or blue metallic scales, or a blue body under the black;
> - make the fin edges clear, white or lacy;
> - add extra rays, crossed tangles, torn or uneven spikes, or change the number of tail rays from the photo;
> - shorten the fins (female or plakat), or change the body shape, eye or mouth from the photo.

---

**Sources consulted for this brief:** Bettas4all Show Standard 2013, Ch. 3I Crowntail and Ch. 3E Crowntail Plakat (issuu.com/stefankruger); FishBase *Betta splendens* summary (fishbase.se/summary/4768); Seriously Fish *Betta splendens*; Aquarium Wiki *Betta splendens* variations; Fishkeeping World (combtail vs crowntail); colour-type descriptions from Tropicflow, PangoVet and Hepper (melano vs black lace vs black copper).
