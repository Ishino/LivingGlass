// PreToolUse on `git commit`: block commits that would publish private or bulky working files, or code hidden
// behind a // comment (see tools/lint_comments.py). Exit 2 blocks the command and shows stderr to Claude.
const { readInput, run, runPy, path } = require('./common');
readInput();
const staged = run('git', ['diff', '--cached', '--name-only']).out.split('\n').filter(Boolean);
const bad = staged.filter(f => /\.(blend\d?|zip)$/i.test(f) || /(^|\/)(references|renders|work)\//.test(f));
const problems = [];
if (bad.length) problems.push('Staged files that must not be committed (reference photos are private; masters, renders and zips stay out of git):\n  ' + bad.join('\n  ') + '\nUnstage them with: git restore --staged <file>');
if (staged.some(f => f.startsWith('src/'))) {
  const lint = runPy([path.join('..', 'tools', 'lint_comments.py')], { cwd: path.join(require('./common').project, 'src') });
  if (!lint.ok && lint.code !== -1) problems.push('Code hidden behind a // comment in src/ (it would never run):\n' + lint.out);
}
if (problems.length) {
  process.stderr.write('Commit blocked by the fish factory guard.\n\n' + problems.join('\n\n') + '\n');
  process.exit(2);
}
process.exit(0);
