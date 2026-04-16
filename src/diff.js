import { execSync } from 'child_process';
import path from 'path';

/**
 * Returns a list of changed file paths (absolute) relative to baseBranch.
 * Falls back to HEAD~1..HEAD if branch comparison fails (e.g. no upstream).
 */
export function getChangedFiles(projectPath, baseBranch = 'main') {
  const exec = (cmd) => execSync(cmd, { cwd: projectPath }).toString().trim();

  const parse = (output) =>
    output.split('\n').map(f => f.trim()).filter(Boolean)
          .map(f => path.resolve(projectPath, f));

  // Strategy 1: diff vs base branch (ideal for PRs)
  try {
    const out = exec(`git diff --name-only ${baseBranch}...HEAD`);
    if (out) return parse(out);
  } catch {}

  // Strategy 2: diff since last commit (local development)
  try {
    const out = exec('git diff --name-only HEAD~1 HEAD');
    if (out) return parse(out);
  } catch {}

  // Strategy 3: unstaged/staged changes (very early in dev)
  try {
    const staged   = exec('git diff --cached --name-only');
    const unstaged = exec('git diff --name-only');
    const combined = [...new Set([...staged.split('\n'), ...unstaged.split('\n')])]
      .map(f => f.trim()).filter(Boolean);
    if (combined.length) return combined.map(f => path.resolve(projectPath, f));
  } catch {}

  return [];
}

/**
 * Returns the unified diff for a single file.
 */
export function getFileDiff(projectPath, filePath) {
  try {
    return execSync(`git diff HEAD~1 HEAD -- "${filePath}"`, { cwd: projectPath }).toString();
  } catch {
    return '';
  }
}
