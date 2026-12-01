// SessionStart: put the factory's state in Claude's context, so a new session knows which species are where.
const { runPy } = require('./common');
const r = runPy(['-m', 'factory', 'status']);
if (r.ok) {
  process.stdout.write('Living Glass fish factory — species and stages (python3 -m factory status):\n' + r.out +
    '\nUse /living-glass-factory:add-species <id or name> to run or continue the pipeline.\n');
}
process.exit(0);
