# The fish factory

A pipeline that takes a species (or plant, or rock) from an idea to a live, rigged model in the aquarium. It is built
to run in several agent environments (claude.ai chat, Claude Code, GitHub-triggered runs, Managed Agents, your own
loop) with the same behaviour everywhere. That is the point: the environments differ, the factory doesn't.

Three things make that work:

| Piece | Where | What it is |
|---|---|---|
| **Skills** | `skills/` | The judgement: how to write a brief, build in Blender, integrate. Agent Skills format (`SKILL.md` folders), readable by claude.ai, Claude Code and the Claude API / Managed Agents. |
| **Factory CLI** | `factory/` | The deterministic steps and the gates: `python3 -m factory ...`. Agents call it instead of improvising, so results don't depend on the runtime. |
| **Manifests** | `species/<id>/manifest.yaml` | The shared pipeline state. Any agent in any runtime can see where a species is and pick it up. |

## Stages and gates

```
planned ──▶ briefed ──▶ built ──▶ integrated ──▶ reviewed ──▶ shipped
           goal.md     delivery/   assets/models   review.md    ship record
```

Each arrow is a **gate**: deterministic checks that must pass to *enter* the next stage.

| Gate into | Passes when |
|---|---|
| `planned` | the manifest is valid: id, name, scientific name, class, size, school size, asset name |
| `briefed` | `species/<id>/goal.md` exists, names the species, and has the brief's sections, including the tank contract |
| `built` | there is one delivery GLB plus its README in `species/<id>/delivery/`, it passes the class contract in *delivery* mode, and no masters, zips or reference photos are present |
| `integrated` | `assets/models/<asset>.glb` passes the contract in *tank* mode, is listed in `Assets.files`, every `species_ids` entry uses it, the page builds and the tests pass |
| `reviewed` | `review.md` says `verdict: pass` for **this exact model** (a matching `asset_sha`) |
| `shipped` | there is a ship record for this exact model |

`python3 -m factory advance <id>` runs the next gate and only moves the species on if it passes. History is
append-only, and records who acted (`--by`, or `$FACTORY_ACTOR`). `--force --reason "..."` exists for experiments;
a forced advance is recorded as one.

**Waivers** accept a contract finding on purpose, such as the angelfish's triangle count, which predates the hero contract:
`python3 -m factory waive <id> --code budget.tris --reason "..."`. A waived finding no longer blocks the gate, but it
stays visible in every run.

## The contract

`factory/contracts.yaml` is the machine-readable version of the tank contracts in the skills. The per-class checks
cover axes, real size, origin, required bones and clips, loop closure, the hero fin-ray chains and `_FINUV`, un-keyed
bones, material names and explicit PBR factors, allowed glTF extensions, and the triangle, size, bone and texture budgets.

- *Delivery* mode checks the raw Blender export.
- *Tank* mode checks the integrated copy, which may be rescaled or renamed by an adapter.

If you change the contract, change both the YAML and the skill text.

The GLB reader (`factory/glb.py`) handles meshopt-compressed and quantized files. Structure, bounds and image sizes
come from the JSON and the uncompressed image buffers. Keyframe values in compressed buffers can't be read, so loop
closure reports "not checkable" for those files. Size is measured through node transforms, the bind matrix, or (when
the bind matrices are compressed) the skeleton's extent. The report says which.

## Commands

```
python3 -m factory status                         # every species: stage, model, next gate
python3 -m factory new <id> --name ... --scientific ... --class ... --school ... --len-cm ... --asset ... --species-id ...
python3 -m factory check <glb> --id <id>          # contract check (or --class/--school/--len-cm for any GLB)
python3 -m factory gate <id> [--stage S]          # evaluate a gate, change nothing
python3 -m factory advance <id>                   # gate + move on
python3 -m factory integrate <id> [--adapt tools/adapt_x.py] [--patch-materials JSON]
python3 -m factory review <id> --verdict pass|fail --by <who> [--notes ...]
python3 -m factory ship <id> --version <v> --where <host>
python3 -m factory waive <id> --code <code> --reason "..."
python3 -m factory refgen <id> [--view side|top|front|fins|texture] [--provider openai|gemini]
python3 -m factory grade <id> [--provider openai|gemini] [--samples N] [--no-photos] [--dry-run]
python3 -m factory build | test
```

`--json` on `status`, `check`, `gate` and `advance` gives machine-readable output. The exit code is 0 for pass and 1 for fail.

## Who does what

| Stage | Judgement (agent + skill) | Deterministic (factory) |
|---|---|---|
| brief | research the species and look-alikes, gather photos, write `goal.md` (`aquarium-asset-brief`) | `new`, briefed gate |
| build | model, texture, rig, render, compare, fix, export (`aquarium-blender-build`, `aquarium-hero-fish-build`) | `check` before handing over, built gate |
| integrate | species definition, adapters for odd exports, tank support for new behaviour (`aquarium-integrate`) | `integrate`: copy/compress, register, build, test; integrated gate |
| review | look at it in the tank against the references, with an outside model's grade as a second opinion; decide | `grade` (optional), `review` records it against the model's hash |
| ship | publish wherever the page lives (the claude.ai artifact in chat) | `ship` records it |

The **Blender stage** needs Blender (the binary or `pip install bpy`) where the agent runs. Today that's the separate
Blender chat. In Claude Code on a PC, Blender is local, and Managed Agents can reach it through a self-hosted sandbox.
Every other stage runs anywhere Python 3.11+ and Node 18+ do.

## Outside models: generated views and a second grader

Two optional commands bring in models from other vendors, over their APIs. Keys come from the environment:
`OPENAI_API_KEY` (from platform.openai.com; a ChatGPT subscription doesn't include API access) and/or `GEMINI_API_KEY`
(from aistudio.google.com). Put them in your shell profile or in `.claude/settings.local.json` under `env`, which is
gitignored. Never put them in `.claude/settings.json`. Models default to `gpt-5.6`, `gemini-3.6-flash` and `gpt-image-2`;
change them with `--model` or the variables listed in `factory/llm.py`. `FACTORY_GRADER=gemini` picks the default provider.

**Generated reference views:** `python3 -m factory refgen <id> --view side --view top`. These are clean orthographic,
evenly lit views of the species, made from the manifest and the brief's identification section. They go to
`references/generated/`, each with a JSON sidecar recording the prompt, model and time. Use them for what photos rarely
give: a straight side or top view to block out the silhouette, or flat light for painting a texture. They are not
references. An image model can draw a convincing fish with the wrong fin-ray count or an invented pattern, and a model
built to match it would then pass review against it. So:
- the briefed gate wants real photos, and refuses a species whose only images are generated
- the grader only ever compares against real photos

**Outside grader:** `python3 -m factory grade <id>` asks a vision model from another vendor to grade the renders
(`work/renders/`) and tank screenshots (`work/screens/`) against the real photos and the brief. It's an independent
opinion, so the models that built the fish aren't the only ones grading it. It runs in two passes:
1. **Blind identification:** the grader sees only the renders and names the species. A model that doesn't read as its
   species fails here, before the grader is told what it should be.
2. **Rubric:** the photos (labelled PHOTO n), the renders (RENDER n), the brief's identification and validation
   sections, and six criteria: species identity, proportions, colour and pattern, fins, eye and materials. Each gets a
   1–5 score with cited evidence, then an overall verdict and the three most useful fixes.

Both passes use the provider's structured output, so the answers are JSON that matches a schema. `--samples 3` repeats
the run and takes the median score per criterion and the majority verdict. That's worth doing, because single grades
are noisy. A grade passes when:
- the blind identification is right
- the judged criteria average at least 3.5, with none below 3
- the grader's own verdict is pass

The thresholds are under `grading` in `factory/contracts.yaml`. The grade is saved to `species/<id>/grades/`, tied to
the model's hash. The reviewed gate shows the latest grade of the current model. By default a failing grade is a
warning. Set `grading.required: true` to make a passing grade a requirement.

Before spending anything, `--dry-run` lists exactly which images would be sent. The photos are sent to the provider
unless you pass `--no-photos`, so check their licences (`references/SOURCES.md`) and the provider's data terms first.
The grader never replaces looking. The reviewer agent reads the grade as a second opinion and explains where it disagrees.

## Repository layout

```
species/<id>/            manifest.yaml, goal.md, delivery/ (GLB + README), review.md, grades/ (outside grades)
assets/models/<asset>.glb   tank-ready models (what build.py ships)
skills/                  the four aquarium skills (Agent Skills format)
factory/                 CLI, gates, contract, GLB reader, registry dump
src/, tests/, tools/, build.py   the aquarium itself (see README.md)
```

Delivery GLBs are committed so the built gate can be rerun from a fresh clone, by any runtime. Hero fish at 4K can
reach tens of MB. If the repo grows heavy, move `*.glb` to Git LFS.

## Running in Claude Code

The repo is also a Claude Code **plugin**, `living-glass-factory`. Its manifest and a one-entry marketplace live in
`.claude-plugin/`. `.claude/settings.json` declares that marketplace (from GitHub) and enables the plugin, but enabling
isn't installing: Claude Code shows no prompt, and the plugin stays off until it's installed on that machine. Once per
machine, from a shell in the repo folder:

```
claude plugin marketplace add Ishino/LivingGlass
claude plugin install living-glass-factory@living-glass --scope project
```

Then start `claude` (or run `/reload-plugins` in an open session) and type `/living-glass-factory:` to see the skill.
`claude plugin list` should show it enabled at project scope; if not, the `/plugin` **Errors** tab says why. The
repository settings only count once you've accepted the folder's trust dialog.

The manifest pins no version, so the installed copy follows commits: `claude plugin update
living-glass-factory@living-glass` pulls the latest push, and the marketplace auto-updates in the background.
To work on the plugin itself with your uncommitted edits, start Claude Code with `claude --plugin-dir .`: that copy
replaces the installed one for the session.

| Piece | File | What it does |
|---|---|---|
| Orchestrator | `skills/add-species/SKILL.md` | `/living-glass-factory:add-species <id or name>` runs a species from its current stage, one subagent per stage, advancing through each gate and checking in with you at stage boundaries |
| Subagents | `agents/species-researcher.md` | the brief. Preloads `aquarium-asset-brief`, with web search |
| | `agents/blender-builder.md` | the build. Preloads `aquarium-blender-build`. Finds Blender, or writes a hand-off for a Blender chat |
| | `agents/integrator.md` | integration. Preloads `aquarium-integrate`, and gets the integrated gate to pass |
| | `agents/reviewer.md` | review with fresh context and no edit tools, so it can't fix what it judges. Fails the model without visual evidence |
| Hooks | `hooks/hooks.json` + `factory/hooks/*.js` | at **session start**, the factory status goes into context. **Before `git commit`**, staged reference photos, masters, renders or zips, or code hidden behind a `//` comment in `src/`, block the commit. **After an edit in `src/`**, the comment lint runs |
| Project rules | `CLAUDE.md` | how to work in this repo |
| Settings | `.claude/settings.json` | `FACTORY_ACTOR=claude-code`, the marketplace and plugin, and allowed commands for the factory and tests |

The hooks are written in Node, so they behave the same on Windows, macOS and Linux. They find Python 3 as `python3`,
`python` or `py -3`.

**What to watch when you try it** (the point of the exercise):
- how the orchestrator decides what to delegate
- what each subagent sees: only its prompt, its preloaded skill and `CLAUDE.md`, not your conversation
- where the hooks fire
- how often a gate sends work back
- the history in `species/<id>/manifest.yaml` afterwards, with who acted at each stage
