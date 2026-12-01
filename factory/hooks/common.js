// Shared helpers for the factory's Claude Code hooks (Node, so they run the same on Windows, macOS and Linux).
const { spawnSync } = require('child_process');
const path = require('path');

const project = process.env.CLAUDE_PROJECT_DIR || process.cwd();

function readInput() {
  try { return JSON.parse(require('fs').readFileSync(0, 'utf8') || '{}'); } catch (e) { return {}; }
}

// python3 on macOS/Linux; on Windows it is often `python` or the `py` launcher
let PY = null;
function python() {
  if (PY) return PY;
  for (const c of [['python3'], ['python'], ['py', '-3']]) {
    const r = spawnSync(c[0], [...c.slice(1), '--version'], { encoding: 'utf8' });
    if (r.status === 0 && /Python 3/.test((r.stdout || '') + (r.stderr || ''))) return (PY = c);
  }
  return null;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, Object.assign({ cwd: project, encoding: 'utf8' }, opts));
  return { ok: r.status === 0, code: r.status, out: ((r.stdout || '') + (r.stderr || '')).trim() };
}

function runPy(args, opts) {
  const py = python();
  if (!py) return { ok: false, code: -1, out: 'Python 3 not found (tried python3, python, py -3)' };
  return run(py[0], [...py.slice(1), ...args], opts);
}

module.exports = { project, readInput, python, run, runPy, path };
