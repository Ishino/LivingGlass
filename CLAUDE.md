# Living Glass Aquarium

A photoreal three.js r186 aquarium (`src/`, built into `dist/` by `build.py`) plus the **fish factory**: a staged pipeline
that adds species, plants and rock to it. Read `FACTORY.md` before any pipeline work.

## Working here

- **Pipeline work goes through the factory:** `python3 -m factory status | new | check | gate | advance | integrate | review | ship`.
  Don't move a species between stages by editing its manifest: `advance` runs the gate and records who did it.
  `FACTORY_ACTOR` is set to `claude-code` by `.claude/settings.json`; subagents identify themselves with `--by`.
- **To run or continue a species:** `/living-glass-factory:add-species <id or name>`. The stage subagents are
  `species-researcher`, `blender-builder`, `integrator` and `reviewer`. If that command doesn't exist, the plugin isn't
  installed on this machine: run `claude plugin marketplace add Ishino/LivingGlass` and `claude plugin install
  living-glass-factory@living-glass --scope project` in a shell, then `/reload-plugins`. Don't fake the stages without it.
- **Before you call anything done:** run `python3 build.py`, then `node tests/smoke.js`, `node tests/coltest.js` and
  `python3 tests/factory_test.py`.
- **Never commit** reference photos (`species/*/references/`, private), Blender masters, renders, work folders or zips.
  The commit-guard hook blocks them.
- **No code after a `//` comment on the same line,** in JS or in GLSL strings. It silently never runs, and this
  project has shipped that bug twice: a black tank, and a shader that didn't compile. A hook lints `src/` after every edit.
- **Publishing:** the live page is a claude.ai artifact, published from chat. Claude Code can build `dist/`, but can't
  publish there; record a publish with `python3 -m factory ship` once it's done.
- **Windows:** if `python3` isn't found, use `python` or `py -3` in its place. The hooks find it themselves.

## Layout

`src/` app · `assets/models/` tank-ready GLBs · `species/<id>/` pipeline state, brief, delivery, review ·
`factory/` CLI, gates, contract, hooks · `skills/` + `agents/` + `hooks/` the Claude Code plugin (this repo is the
plugin root; `.claude-plugin/` holds its manifest and marketplace) · `tools/` GLB helpers · `tests/`
