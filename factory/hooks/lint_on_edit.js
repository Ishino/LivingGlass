// PostToolUse on Edit/Write: when a file in src/ changed, check it for code hidden behind a // comment.
// The edit already happened, so exit 2 only tells Claude what to fix.
const { readInput, runPy, project, path } = require('./common');
const input = readInput();
const file = (input.tool_input && (input.tool_input.file_path || input.tool_input.path)) || '';
const rel = path.relative(project, path.resolve(project, file)).split(path.sep).join('/');
if (!rel.startsWith('src/')) process.exit(0);
const lint = runPy([path.join('..', 'tools', 'lint_comments.py')], { cwd: path.join(project, 'src') });
if (!lint.ok && lint.code !== -1) {
  process.stderr.write('lint_comments: code after a // comment never runs. Move the comment to its own line or the end:\n' + lint.out + '\n');
  process.exit(2);
}
process.exit(0);
