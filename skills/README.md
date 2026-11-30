# Aquarium skills

Four skills in the [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) format:
one folder per skill, each with a `SKILL.md` that starts with YAML front matter (`name`, `description`).

| Skill | Stage | Use |
|---|---|---|
| `aquarium-asset-brief` | brief | write `species/<id>/goal.md` for a fish, hero fish, invertebrate, plant or rock |
| `aquarium-blender-build` | build | build the asset in Blender from the goal file and export the real-time GLB |
| `aquarium-hero-fish-build` | build | the high-fidelity variant for solitary close-up fish (fin physics, photo-projected skin) |
| `aquarium-integrate` | integrate → ship | take a delivery through the factory into the tank |

This folder is the source of truth. How each environment picks them up:

- **Claude Code:** copy or symlink into `.claude/skills/`, or package them in a plugin (step 2 of the factory plan).
- **claude.ai:** upload them as skills. The user's account copies may lag behind this folder; update them from here.
- **Claude API / Managed Agents:** upload through the Skills API and attach them to the agent definition.

The skills tell agents to use `python3 -m factory` for every deterministic step. Keep that split: judgement in
skills, mechanics in the factory.
