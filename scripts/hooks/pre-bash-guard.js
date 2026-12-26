#!/usr/bin/env node
/**
 * PreToolUse Hook: guard dangerous Bash commands
 *
 * deny — never acceptable unattended (reboot, wiping root/home, force push)
 * ask  — a human must confirm (push to main, production deploy, destroy/drop)
 *
 * This is a safety net against mistakes, NOT a security boundary: a script file,
 * variable expansion or another interpreter can get around it. The real control
 * is to keep production credentials off the machine that runs Claude.
 */

'use strict';

const MAX_STDIN = 256 * 1024;
const PROTECTED = /(^|[:/])(main|master|uat)$/;

/** Split a shell line into commands (arrays of words), respecting quotes. */
function splitCommands(src) {
  // Drop heredoc bodies — they are data, not commands.
  const text = src.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3');
  const commands = [];
  let words = [], word = '', quote = null, started = false;
  const endWord = () => { if (started) words.push(word); word = ''; started = false; };
  const endCommand = () => { endWord(); if (words.length) commands.push(words); words = []; };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"' && i + 1 < text.length) word += text[++i];
      else word += c;
    } else if (c === '"' || c === "'") { quote = c; started = true; }
    else if (c === '\\' && i + 1 < text.length) {
      const next = text[++i];
      if (next !== '\n') { word += next; started = true; }
    }
    else if (c === '#' && !started) { while (i + 1 < text.length && text[i + 1] !== '\n') i++; }
    else if (';|\n()`'.includes(c) || (c === '&' && text[i - 1] !== '>' && text[i + 1] !== '>')) endCommand();
    else if (/\s/.test(c)) endWord();
    else { word += c; started = true; }
  }
  endCommand();
  return commands;
}

/** Strip env assignments and wrappers such as sudo/env/nohup. */
function unwrap(words) {
  let i = 0;
  while (i < words.length &&
         (/^\w+=/.test(words[i]) ||
          /^(sudo|env|nohup|command|exec|time|then|do|else|\{)$/.test(words[i]) ||
          (i > 0 && words[i - 1] === 'sudo' && words[i].startsWith('-')))) i++;
  return words.slice(i);
}

function check(words, depth) {
  const [first, ...args] = unwrap(words);
  if (!first) return null;
  const cmd = first.split('/').pop();
  const line = [cmd, ...args].join(' ');
  const has = re => args.some(a => re.test(a));
  const deny = reason => ({ decision: 'deny', reason });
  const ask = reason => ({ decision: 'ask', reason });

  if (/^(bash|sh|zsh)$/.test(cmd) && depth < 3) {
    const at = args.findIndex(a => /^-\w*c$/.test(a));
    if (at >= 0 && args[at + 1]) return inspect(args[at + 1], depth + 1);
  }

  if (/^(shutdown|reboot|halt|poweroff)$/.test(cmd) ||
      (cmd === 'systemctl' && has(/^(reboot|poweroff|halt)$/))) {
    return deny('reboot/shutdown of the machine');
  }
  if (/^mkfs(\.|$)/.test(cmd) || (cmd === 'dd' && has(/^of=\/dev\/(sd|nvme|hd|disk)/))) {
    return deny('writes over a disk device');
  }
  if (cmd === 'rm' && has(/^(-\w*[rR]\w*|--recursive)$/) &&
      has(/^(\/|\/\*|~\/?|~\/\*|\$\{?HOME\}?\/?\*?|\.|\.\/|\.\.\/?|\*|[A-Za-z]:[\\/]?)$/)) {
    return deny('recursive delete of a root, home or whole working directory');
  }

  if (cmd === 'git') {
    let i = 0;
    while (i < args.length && args[i].startsWith('-')) i += /^-[Cc]$/.test(args[i]) ? 2 : 1;
    if (args[i] === 'push') {
      const rest = args.slice(i + 1);
      const refs = rest.filter(a => !a.startsWith('-')).slice(1);
      if (rest.some(a => a === '--force' || a === '--mirror' || /^-\w*f/.test(a)) ||
          refs.some(r => r.startsWith('+'))) {
        return deny('force push (use --force-with-lease on your own work branch)');
      }
      if (refs.some(r => PROTECTED.test(r))) return ask('push to a protected branch');
    }
    return null;
  }

  if ((cmd === 'terraform' || cmd === 'tofu') && has(/^-?-?destroy$/)) return ask('destroys infrastructure');
  if (cmd === 'kubectl' && args.includes('delete') && has(/^(namespace|ns|--all)$/)) return ask('mass delete in a cluster');
  if (/^(psql|mysql|sqlcmd|sqlite3)$/.test(cmd) && /\b(drop\s+(database|schema|table)|truncate\s+table)\b/i.test(line)) {
    return ask('drops or truncates data');
  }
  if (/^(vercel|netlify|fly|flyctl|firebase|serverless|sls|kubectl|helm|ansible-playbook)$/.test(cmd) &&
      /(--prod(uction)?\b|\b(prod|production)\b)/i.test(line) && /\b(deploy|apply|upgrade|install|rollout)\b|--prod|ansible-playbook/i.test(line)) {
    return ask('production deployment');
  }
  return null;
}

/** Return the strictest finding across all commands in the line. */
function inspect(source, depth = 0) {
  let found = null;
  for (const words of splitCommands(source)) {
    const hit = check(words, depth);
    if (hit && hit.decision === 'deny') return hit;
    if (hit && !found) found = hit;
  }
  return found;
}

function main() {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    if (data.length < MAX_STDIN) data += chunk.substring(0, MAX_STDIN - data.length);
  });
  process.stdin.on('end', () => {
    let command = '';
    try { command = JSON.parse(data).tool_input.command || ''; } catch { process.exit(0); }

    const hit = inspect(command);
    if (hit) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: hit.decision,
          permissionDecisionReason: `DevStarter command guard: ${hit.reason}`,
        },
      }));
    }
    process.exit(0);
  });
}

if (require.main === module) main();
module.exports = { inspect };
