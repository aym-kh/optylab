#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const rootDir = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const positionalArgs = args.filter((arg) => !arg.startsWith('--'));
const bump = positionalArgs[0] ?? 'patch';

const fail = (message) => {
  console.error(`\n  ✖ ${message}\n`);
  process.exit(1);
};

const run = (command) => {
  console.log(`  ▸ ${command}`);
  if (!dryRun) {
    execSync(command, { cwd: rootDir, stdio: 'inherit' });
  }
};

const probe = (command) => execSync(command, { cwd: rootDir, encoding: 'utf8' }).trim();

if (
  positionalArgs.length > 1 ||
  args.some((arg) => !['--dry-run'].includes(arg) && arg.startsWith('--'))
) {
  fail('Usage: npm run release -- patch|minor|major [--dry-run]');
}

if (!['patch', 'minor', 'major'].includes(bump)) {
  fail(`Unknown bump type "${bump}". Use: patch, minor or major.`);
}

const dirty = probe('git status --porcelain').length > 0;
if (dirty && !dryRun) {
  fail('Working tree is not clean. Commit or stash your changes before releasing.');
}
if (dirty) {
  console.log('  ⚠ working tree is dirty — continuing in dry-run mode only\n');
}

const branch = probe('git branch --show-current');
if (!branch) {
  fail('Releases must be created from a branch, not a detached HEAD.');
}

const packagePath = path.join(rootDir, 'package.json');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
const currentVersion = packageJson.version;
if (!/^\d+\.\d+\.\d+$/.test(currentVersion)) {
  fail(`Expected package.json to contain a stable x.y.z version, got "${currentVersion}".`);
}

const [major, minor, patch] = currentVersion.split('.').map(Number);
const nextVersion =
  bump === 'major'
    ? `${major + 1}.0.0`
    : bump === 'minor'
      ? `${major}.${minor + 1}.0`
      : `${major}.${minor}.${patch + 1}`;
const tagName = `v${nextVersion}`;

if (probe(`git tag --list ${tagName}`)) {
  fail(`${tagName} already exists.`);
}

const changelogPath = path.join(rootDir, 'CHANGELOG.md');
const changelogLines = readFileSync(changelogPath, 'utf8').split(/\r?\n/);
const unreleasedIndex = changelogLines.findIndex((line) => line.trim() === '## [Unreleased]');
if (unreleasedIndex === -1) {
  fail('CHANGELOG.md has no "## [Unreleased]" section to fold.');
}

const nextSectionIndex = changelogLines.findIndex(
  (line, index) => index > unreleasedIndex && /^## \[/.test(line),
);
const sectionEnd = nextSectionIndex === -1 ? changelogLines.length : nextSectionIndex;
const unreleasedLines = changelogLines.slice(unreleasedIndex + 1, sectionEnd);
const unreleasedContent = unreleasedLines.join('\n').trim();
if (
  !unreleasedContent ||
  !unreleasedLines.some((line) => line.trim() && !/^###\s/.test(line.trim()))
) {
  fail('Add at least one changelog entry under "## [Unreleased]" before releasing.');
}

const today = new Date().toISOString().slice(0, 10);
const before = changelogLines
  .slice(0, unreleasedIndex + 1)
  .join('\n')
  .trimEnd();
const after = changelogLines.slice(sectionEnd).join('\n').trimStart();
const updatedChangelog = [
  before,
  '',
  `## [${nextVersion}] - ${today}`,
  '',
  unreleasedContent,
  ...(after ? ['', after] : []),
  '',
].join('\n');

console.log(`\n  Preparing ${bump} release${dryRun ? ' (dry-run)' : ''}`);
console.log(`  Version: ${currentVersion} -> ${nextVersion}`);
console.log(`  Tag: ${tagName}`);
console.log(`  Branch: ${branch}\n`);

if (dryRun) {
  console.log('  ▸ npm test -- --watch=false (skipped in dry-run)');
} else {
  console.log('  • Running tests');
  run('npm test -- --watch=false');
  console.log('  ✔ tests passed\n');
}

run(`npm version ${nextVersion} --no-git-tag-version`);
if (dryRun) {
  console.log(`  ▸ CHANGELOG.md: would fold [Unreleased] into [${nextVersion}] - ${today}`);
} else {
  writeFileSync(changelogPath, updatedChangelog);
  console.log(`  ▸ CHANGELOG.md: folded [Unreleased] into [${nextVersion}] - ${today}`);
}

run('git add package.json package-lock.json CHANGELOG.md');
run(
  `git commit -m "chore(release): ${nextVersion}" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"`,
);
run(`git tag -a ${tagName} -m "Release ${nextVersion}"`);
run('git push --follow-tags origin HEAD');

console.log(
  `\n  ✔ Release ${dryRun ? 'preview' : 'pipeline'} complete: ${currentVersion} -> ${nextVersion}\n`,
);
