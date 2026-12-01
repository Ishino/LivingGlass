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
species/<id>/       one folder per species: manifest.yaml (pipeline state), goal.md, delivery/, review.md
factory/            the fish factory: CLI, stage gates, machine-readable contract, GLB reader  (see FACTORY.md)
skills/             the aquarium skills (Agent Skills format): brief, Blender build, hero fish, integrate
tools/              GLB helpers: validate, slim/compress, adapt a Blender export, patch material factors, lint
tests/              Node checks against a stubbed three.js (smoke, collisions, hero behaviour) + factory self-test
build.py            builds dist/
```

## Build and test

```
python3 build.py          # -> dist/index.html, dist/models/*, dist/bundle.js
node tests/smoke.js       # lint + every habitat loads and steps; water uniforms set
node tests/coltest.js     # collision avoidance
node tests/herosim.js     # betta behaviour over 15 simulated minutes
python3 tests/factory_test.py   # factory: every species passes its gate; a dry run through all stages
```

Serve `dist/` from any static host (models are fetched from `dist/models/`). The page needs no build tools at runtime.

Keys: `P` lens effects on/off, `T` tone curve (ACES filmic / AgX / PBR Neutral), `#safe` in the URL for the light path.

## Claude Code plugin

The repo is also the `living-glass-factory` plugin: stage subagents, an `/add-species` orchestrator, the aquarium
skills and gate hooks. `.claude/settings.json` enables it, but Claude Code doesn't prompt or install it for you: install
it once per machine, from a shell in the repo folder:

```
claude plugin marketplace add Ishino/LivingGlass
claude plugin install living-glass-factory@living-glass --scope project
```

Then `/living-glass-factory:add-species green-chromis`. Details are in [FACTORY.md](FACTORY.md#running-in-claude-code).

Optional outside models: `python3 -m factory refgen` generates reference views, and `python3 -m factory grade` has
a GPT or Gemini model grade a build against the photos. Both need an API key; see
[FACTORY.md](FACTORY.md#outside-models-generated-views-and-a-second-grader).

## Adding a species

Use the fish factory: `python3 -m factory status`, then follow [FACTORY.md](FACTORY.md). In short: `new` → brief
(`goal.md`) → Blender build into `delivery/` → `integrate` → review → publish → `ship`, with `advance` running the gate
between each stage.

Python tools need `numpy`, `Pillow` and `PyYAML`.
