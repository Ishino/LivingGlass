---
name: add-species
description: Run the Living Glass fish factory for one species, from where it stands to shipped, delegating each stage to its subagent and passing each gate. Claude Code orchestration; use when the user asks to add, continue or finish a species.
argument-hint: "<species id, or a common/scientific name for a new one>"
disable-model-invocation: true
---

# Add a species (fish factory orchestrator)

Target: **$ARGUMENTS**

You are the orchestrator. You don't do the stage work yourself: each stage has a subagent with its own context and
skill. You decide what runs next, pass the right context, check every gate, and keep the user informed at each stage
boundary. Read `FACTORY.md` if you haven't this session.

## 0. Where does it stand?

Run `python3 -m factory status --json`.
- **The target matches an existing species folder:** continue from its stage.
- **It's new:** work out the id (kebab-case common name), scientific name, class, school size, standard length, asset
  name, and the tank species id (`src/40-data.js`: search the scientific name, since the procedural species may already
  exist), plus its habitats. Confirm these with the user in one message, then
  `python3 -m factory new <id> --name ... --scientific ... --class ... --school ... --len-cm ... --asset ... --species-id ... --habitat ...`.

Then loop. Each step below enters one stage, and you always finish with `python3 -m factory advance <id>`. Never use
`--force` unless the user asks for it and gives the reason. If a gate fails, send the failing checks back to the same
subagent once. If it fails again, stop and ask the user.

## 1. → briefed

Delegate to the **species-researcher** subagent: "Write the brief for species/<id>. The manifest is decided; the tank
definition is in src/40-data.js." Then advance. Show the user the researcher's three key decisions and any open
questions, and ask whether to go on to the build. A wrong brief is the most expensive mistake in the pipeline.

## 2. → built

Delegate to the **blender-builder** subagent.
- **Blender on this machine:** it builds, exports to `delivery/` and checks. Then advance.
- **No Blender:** it writes `species/<id>/HANDOFF.md` and stops. Tell the user to take `goal.md` and the references to
  their Blender chat, and to drop the delivery (GLB + README) into `species/<id>/delivery/`. Then stop. On the next
  `/add-species <id>`, you resume at the built gate.

## 3. → integrated

Delegate to the **integrator** subagent. Then advance. If it proposes a waiver, put the proposal and its reason to the
user; only `python3 -m factory waive` after they agree.

## 4. → reviewed

Delegate to the **reviewer** subagent with fresh context. Pass any screenshots of the live tank you have. Without
visual evidence it will fail the model on purpose, so ask the user for screenshots first. Locally,
`python3 build.py` makes `dist/index.html`; serve `dist/` (for example `python3 -m http.server -d dist 8000`) and open
it in a browser.
The reviewer runs the outside grader (`python3 -m factory grade`) when an OpenAI or Gemini key is set. Tell the user
if neither key exists, since the grade is optional unless `grading.required` is set in `factory/contracts.yaml`.
- **Pass:** advance.
- **Fail:** relay its notes. Depending on what failed, go back to the integrator (packaging, tank code) or the builder (model).

## 5. → shipped

Publishing depends on where the page lives:
- **The claude.ai artifact:** publish from a chat that has the artifact tools.
- **A static host:** deploy `dist/`.

Ask the user where it was published, then `python3 -m factory ship <id> --version <version> --where <host>` and advance.

## Finish

1. Run `python3 tests/factory_test.py`.
2. Commit the species folder, `assets/models/<asset>.glb` and the source changes. Never stage `references/`, `work/`,
   `.blend` or zip files; the commit-guard hook blocks them anyway.
3. Push if the user wants.
4. Summarise for the user:
   - the stages passed
   - the gate results
   - the subagents used
   - anything waived or handed off
   - roughly how long each stage took
