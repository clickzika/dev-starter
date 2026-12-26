#!/usr/bin/env node
/**
 * Copy a staged DevStarter install into <project>/.claude so it can be committed.
 * Cloud sessions only see files that are in the repository.
 *
 * Usage: node devstarter-install-project.js <staged_claude_dir> <project_dir>
 * (run through: bash install.sh --project <dir>)
 *
 * Only files listed in .claude/devstarter-manifest.txt are ever replaced or
 * removed. A file that already exists and is not listed is left alone.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const KEEP_DIRS = ['agents', 'skills', 'sdlc', 'templates'];
const KEEP_FILES = ['devstarter-menu.md', 'VERSION',
  'scripts/install-hooks.js', 'scripts/uninstall-hooks.js', 'scripts/devstarter-ui-check.js'];

function walk(root, rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return [];
  if (!fs.statSync(full).isDirectory()) return [rel];
  return fs.readdirSync(full).flatMap(name => walk(root, `${rel}/${name}`));
}

// Point references at the project copy. Personal files (.env, USER.md,
// settings.json …) keep their home path and are never copied into the repo.
function rewrite(text, runbooks) {
  return text.replace(
    /(?:~|\$HOME|%USERPROFILE%)[\\/]\.claude[\\/](sdlc|agents|skills|templates|scripts|devstarter-[a-z-]+\.md)(?![\w-])/g,
    (match, target) => {
      if (target !== 'devstarter-menu.md' && runbooks.has(target)) return `.claude/sdlc/${target}`;
      return `.claude/${target}`;
    });
}

function inside(base, rel) {
  const full = path.resolve(base, rel);
  return full.startsWith(path.resolve(base) + path.sep) ? full : null;
}

function main() {
  const [,, staged, project] = process.argv;
  if (!staged || !project) throw new Error('usage: <staged_claude_dir> <project_dir>');

  const dest = path.join(path.resolve(project), '.claude');
  const manifestPath = path.join(dest, 'devstarter-manifest.txt');
  const previous = new Set(fs.existsSync(manifestPath)
    ? fs.readFileSync(manifestPath, 'utf8').split(/\r?\n/).filter(Boolean) : []);

  const files = [
    ...KEEP_DIRS.flatMap(d => walk(staged, d)),
    ...walk(staged, 'scripts/hooks'),
    ...KEEP_FILES.filter(f => fs.existsSync(path.join(staged, f))),
  ];
  const runbooks = new Set(walk(staged, 'sdlc').map(f => f.slice('sdlc/'.length)));

  const written = [];
  const skipped = [];
  for (const rel of files) {
    const target = inside(dest, rel);
    if (fs.existsSync(target) && !previous.has(rel)) { skipped.push(rel); continue; }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const source = path.join(staged, rel);
    if (/\.(md|html|yml|yaml|template|sh)$/.test(rel)) fs.writeFileSync(target, rewrite(fs.readFileSync(source, 'utf8'), runbooks));
    else fs.copyFileSync(source, target);
    written.push(rel);
  }

  // Remove files an earlier version installed that no longer exist.
  const current = new Set(files);
  let removed = 0;
  for (const rel of previous) {
    const target = inside(dest, rel);
    if (!current.has(rel) && target && fs.existsSync(target)) { fs.unlinkSync(target); removed++; }
  }

  fs.writeFileSync(manifestPath, written.sort().join('\n') + '\n');
  console.log(`✅ ${written.length} files written to ${dest}` + (removed ? `, ${removed} old files removed` : ''));
  if (skipped.length) {
    console.log(`⚠️  ${skipped.length} existing files were not overwritten (not installed by DevStarter):`);
    skipped.slice(0, 20).forEach(f => console.log(`   .claude/${f}`));
  }
}

try { main(); } catch (error) { console.error(`install-project: ${error.message}`); process.exit(1); }
