# Living Glass Aquarium

A photoreal aquarium in the browser, built on three.js r186 (WebGLRenderer, ES modules from jsDelivr).
Eight tank setups (community, Amano-style nature tank, blackwater betta nano, shrimp nano and more), each with its
own water, light, planting and stock. Hero and school fish are rigged GLB models made in Blender; the rest are
procedural.

## Layout

```
src/                app source: modules inlined in order into index.tpl.html
  00-core.js        shared uniforms, material shader patches (water medium, caustics, fins), asset loading, rigged bodies
  10-bodies.js      procedural fish/invertebrate bodies
  20-behaviours.js  swimming, schooling, feeding, hero behaviours (flare, air gulp, rest)
  30-aquarium.js    the tank: lamp + caustic cookie, glass, water surface, light shafts, decor kit
  40-data.js        species and habitats (tank setups)
  45-sound.js       ambient sound
  50-app.js         renderer, HDR post chain (AO, bloom, tone curves, DOF, grade), UI
assets/models/      tank-ready GLBs, one per model (file name = asset name used in 40-data.js)
assets/species/     delivery notes from the Blender builds (contract, clips, bones, physics values)
tools/              GLB helpers: validate, slim/compress, adapt a Blender export, patch material factors, lint
tests/              Node checks against a stubbed three.js: smoke (every tank loads), collisions, hero behaviour
build.py            builds dist/
```

## Build and test

```
python3 build.py          # -> dist/index.html, dist/models/*, dist/bundle.js
node tests/smoke.js       # lint + every habitat loads and steps; water uniforms set
node tests/coltest.js     # collision avoidance
node tests/herosim.js     # betta behaviour over 15 simulated minutes
```

Serve `dist/` from any static host (models are fetched from `dist/models/`). The page needs no build tools at runtime.

Keys: `P` lens effects on/off, `T` tone curve (ACES filmic / AgX / PBR Neutral), `#safe` in the URL for the light path.

## Adding a species

1. Write a goal file (asset brief), build in Blender to the asset contract, export a real-time GLB plus README.
2. Check and convert with `tools/validate_glb.py`, `tools/adapt_blender_glb.py`, `tools/slim_glb.py` (skip slimming for meshopt files).
3. Put the result in `assets/models/<name>.glb`, register it in `src/40-data.js` (`asset`, `assetScale = 100 / len`), add it to habitats.
4. `python3 build.py` and run the tests.

Python tools need `numpy` and `Pillow`.
