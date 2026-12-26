#!/usr/bin/env node
/**
 * PreCompact Hook - Log the compaction and say what the summary must keep
 * Cross-platform (Windows, macOS, Linux)
 *
 * Logs compaction event to memory/compaction-log.txt so you can see
 * when context was summarized relative to the session timeline.
 */

'use strict';

const fs = require('fs');
const path = require('path');

function getProjectDir() {
  return process.env.CLAUDE_PROJECT_DIR || process.cwd();
}

function ensureDir(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
}

function appendFile(filePath, content) {
  try { fs.appendFileSync(filePath, content, 'utf8'); } catch {}
}

function getTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function main() {
  const projectDir = getProjectDir();
  const memDir = path.join(projectDir, 'memory');
  ensureDir(memDir);

  const logPath = path.join(memDir, 'compaction-log.txt');
  const timestamp = getTimestamp();
  appendFile(logPath, `[${timestamp}] Context compaction triggered\n`);

  // On exit 0, Claude Code uses this stdout as instructions for the summary.
  process.stdout.write([
    'Keep in the summary: the goal and its success criteria; the current workflow, gate and task;',
    'the git branch and files changed; decisions made and why; approvals the user gave or refused;',
    'what was tried and failed; the next step.',
    'Drop raw file contents, command output and subagent transcripts that can be read again from disk.',
    'After compaction, read memory/progress.json and memory/lessons.md before continuing.',
  ].join('\n') + '\n');
  process.exit(0);
}

main();
