#!/usr/bin/env node
/**
 * DevStarter UI check — capture screens and collect measurable UI problems.
 *
 *   node devstarter-ui-check.js <url> [<url>…] [--tokens docs/design-tokens.css]
 *        [--dark] [--state .devstarter/ui-state.json] [--channel chrome|msedge]
 *   node devstarter-ui-check.js --login <url> --state .devstarter/ui-state.json
 *   node devstarter-ui-check.js --android [--package com.example.app]
 *   node devstarter-ui-check.js --ios                      (macOS, booted simulator)
 *
 * Writes screenshots and report.json to --out (default .devstarter/ui-check/<time>/).
 * Read-only: it loads pages and reads the screen; it does not click or type.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'desktop', width: 1440, height: 900 },
];
const MAX_PER_RULE = 25;

function parseArgs(argv) {
  const opts = { urls: [] };
  const valued = ['--tokens', '--state', '--channel', '--out', '--package', '--login'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (valued.includes(a)) {
      if (!argv[i + 1]) throw new Error(`${a} needs a value`);
      opts[a.slice(2)] = argv[++i];
    } else if (['--dark', '--android', '--ios'].includes(a)) opts[a.slice(2)] = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.urls.push(a);
  }
  return opts;
}

function loadPlaywright() {
  for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
    try { return require(require.resolve(name, { paths: [process.cwd(), __dirname] })); } catch {}
  }
  try { return require('playwright'); } catch {}
  throw new Error('Playwright not found. In the project run: npm i -D playwright && npx playwright install chromium\n' +
    '(or add --channel chrome / msedge to use an installed browser and skip the download)');
}

function tokenColors(file) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return css.match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\([^)]*\)/g) || [];
}

/** Runs inside the page. */
function audit({ tokens, maxPerRule, isMobile }) {
  const findings = [];
  const counts = {};
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = color => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const hex = c => '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('');
  const label = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') +
    (el.innerText ? ` "${el.innerText.trim().replace(/\s+/g, ' ').slice(0, 40)}"` : '');
  const add = (severity, rule, el, detail) => {
    counts[rule] = (counts[rule] || 0) + 1;
    if (counts[rule] <= maxPerRule) findings.push({ severity, rule, element: el ? label(el) : null, detail });
  };

  const allowed = tokens.map(rgba);
  const onToken = c => allowed.some(t => Math.abs(t.r - c.r) + Math.abs(t.g - c.g) + Math.abs(t.b - c.b) <= 3);
  const offToken = {};
  const useColor = c => { if (allowed.length && c.a > 0 && !onToken(c)) offToken[hex(c)] = (offToken[hex(c)] || 0) + 1; };

  const luminance = c => [c.r, c.g, c.b].map(v => v / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const blend = (top, under) => ({
    r: Math.round(top.r * top.a + under.r * (1 - top.a)),
    g: Math.round(top.g * top.a + under.g * (1 - top.a)),
    b: Math.round(top.b * top.a + under.b * (1 - top.a)), a: 1,
  });
  // Solid background behind an element, or null when an image/gradient makes it unknowable.
  const background = el => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.backgroundImage !== 'none') return null;
      const c = rgba(s.backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 0.99) break;
    }
    const dark = getComputedStyle(document.documentElement).colorScheme.startsWith('dark');
    let result = dark ? { r: 18, g: 18, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) result = blend(layer, result);
    return result;
  };

  const fonts = {};
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) {
    add('error', 'horizontal-overflow', null, `page is ${document.documentElement.scrollWidth}px wide, viewport is ${vw}px`);
  }

  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || box.width === 0 || box.height === 0) continue;

    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    const bgOwn = rgba(s.backgroundColor);
    useColor(bgOwn);
    if (parseFloat(s.borderTopWidth) > 0) useColor(rgba(s.borderTopColor));

    if (text) {
      const size = parseFloat(s.fontSize);
      const family = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      fonts[family] = (fonts[family] || 0) + 1;
      const fg = rgba(s.color);
      useColor(fg);
      const bg = background(el);
      const disabled = el.closest(':disabled,[aria-disabled="true"]');
      if (bg && !disabled) {
        const [a, b] = [luminance(blend(fg, bg)), luminance(bg)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const need = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
        if (ratio < need) add('error', 'contrast', el, `${ratio.toFixed(2)}:1, needs ${need}:1 (${hex(fg)} on ${hex(bg)})`);
      }
      if (size < 12) add('warn', 'tiny-text', el, `${size}px`);
      if (/[\u0E00-\u0E7F]/.test(text) && s.lineHeight !== 'normal' && parseFloat(s.lineHeight) / size < 1.4) {
        add('warn', 'thai-line-height', el, `${(parseFloat(s.lineHeight) / size).toFixed(2)}, Thai marks may collide`);
      }
      if (s.overflow !== 'visible' && s.textOverflow !== 'ellipsis' &&
          (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) &&
          !/auto|scroll/.test(s.overflow)) add('warn', 'clipped-text', el, 'content is larger than its box');
    }

    if (el.matches('button,a[href],input:not([type=hidden]),select,textarea,[role=button]')) {
      const inline = el.tagName === 'A' && s.display === 'inline';
      if (isMobile && !inline && (box.width < 24 || box.height < 24)) {
        add('error', 'tap-target', el, `${Math.round(box.width)}×${Math.round(box.height)}px, minimum 24, aim for 44`);
      } else if (isMobile && !inline && (box.width < 44 || box.height < 44)) {
        add('warn', 'tap-target', el, `${Math.round(box.width)}×${Math.round(box.height)}px, aim for 44`);
      }
      const named = el.innerText.trim() || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') ||
        el.getAttribute('title') || (el.labels && el.labels.length) || el.querySelector('img[alt]:not([alt=""]),svg title') ||
        (/^(submit|button|reset)$/.test(el.type) && el.value);
      if (!named) add('error', 'no-accessible-name', el, el.getAttribute('placeholder') ? 'placeholder is not a label' : 'control has no name');
    }
    if (el.tagName === 'IMG') {
      if (!el.hasAttribute('alt')) add('error', 'img-alt', el, el.currentSrc.slice(0, 120));
      if (el.complete && el.naturalWidth === 0) add('error', 'broken-image', el, el.currentSrc.slice(0, 120));
    }
  }

  for (const [color, uses] of Object.entries(offToken).sort((a, b) => b[1] - a[1]).slice(0, maxPerRule)) {
    add('warn', 'off-token-color', null, `${color} used ${uses}×`);
  }
  return { findings, counts, fonts };
}

async function checkWeb(opts, out) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch(opts.channel ? { channel: opts.channel } : {});
  const tokens = opts.tokens ? tokenColors(opts.tokens) : [];
  const pages = [];
  try {
    for (const [index, url] of opts.urls.entries()) {
      for (const { name, width, height, ...device } of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width, height }, ...device,
          colorScheme: opts.dark ? 'dark' : 'light',
          storageState: opts.state || undefined,
        });
        const page = await context.newPage();
        const runtime = [];
        const note = (rule, detail) => { if (runtime.length < 50) runtime.push({ severity: 'error', rule, detail: detail.slice(0, 300) }); };
        page.on('console', m => { if (m.type() === 'error') note('console-error', m.text()); });
        page.on('pageerror', e => note('page-error', e.message));
        page.on('requestfailed', r => note('request-failed', `${r.method()} ${r.url()} ${r.failure()?.errorText || ''}`));
        page.on('response', r => { if (r.status() >= 400) note('http-error', `${r.status()} ${r.url()}`); });

        const result = { url, viewport: name, size: `${width}x${height}` };
        try {
          await page.goto(url, { waitUntil: 'load', timeout: 30000 });
          await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
          await page.evaluate(() => document.fonts.ready);
          result.finalUrl = page.url();
          result.screenshot = path.join(out, `${index + 1}-${name}.png`);
          await page.screenshot({ path: result.screenshot, fullPage: true });
          const data = await page.evaluate(audit, { tokens, maxPerRule: MAX_PER_RULE, isMobile: name === 'mobile' });
          Object.assign(result, data, { findings: [...runtime, ...data.findings] });
        } catch (error) {
          result.findings = [...runtime, { severity: 'error', rule: 'load-failed', detail: error.message.split('\n')[0] }];
        }
        pages.push(result);
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  return { platform: 'web', tokens: opts.tokens || null, pages };
}

async function login(opts) {
  if (!opts.state) throw new Error('--login needs --state <file>');
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: false, ...(opts.channel ? { channel: opts.channel } : {}) });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(opts.login);
  console.log('Log in with a TEST account in the opened window, then close the tab.');
  fs.mkdirSync(path.dirname(path.resolve(opts.state)), { recursive: true });
  const save = () => context.storageState({ path: opts.state }).catch(() => {});
  const timer = setInterval(save, 1000);
  await page.waitForEvent('close', { timeout: 0 });
  clearInterval(timer);
  await save();
  await browser.close();
  console.log(`Saved session to ${opts.state}. It holds login tokens — never commit it.`);
}

const run = (cmd, args) => execFileSync(cmd, args, { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function checkAndroid(opts, out) {
  const adb = args => run(process.env.ADB || 'adb', args);
  const screenshot = path.join(out, 'android.png');
  fs.writeFileSync(screenshot, adb(['exec-out', 'screencap', '-p']));
  adb(['shell', 'uiautomator', 'dump', '/sdcard/devstarter-ui.xml']);
  const xml = adb(['exec-out', 'cat', '/sdcard/devstarter-ui.xml']).toString();
  fs.writeFileSync(path.join(out, 'android-ui.xml'), xml);

  const densities = [...adb(['shell', 'wm', 'density']).toString().matchAll(/density:\s*(\d+)/g)];
  const scale = (densities.length ? +densities[densities.length - 1][1] : 160) / 160;
  const findings = [];
  for (const node of xml.match(/<node [^>]*>/g) || []) {
    const attr = name => (node.match(new RegExp(` ${name}="([^"]*)"`)) || [])[1] || '';
    if (attr('clickable') !== 'true') continue;
    const [x1, y1, x2, y2] = (attr('bounds').match(/\d+/g) || []).map(Number);
    const [w, h] = [Math.round((x2 - x1) / scale), Math.round((y2 - y1) / scale)];
    const element = `${attr('class').split('.').pop()} ${attr('resource-id')} "${attr('text') || attr('content-desc')}"`.trim();
    if (w < 48 || h < 48) findings.push({ severity: 'warn', rule: 'tap-target', element, detail: `${w}×${h}dp, aim for 48` });
    // A container may take its name from child text, so only flag leaf nodes.
    if (!attr('text') && !attr('content-desc') && node.endsWith('/>')) {
      findings.push({ severity: 'error', rule: 'no-accessible-name', element, detail: 'clickable with no text or content description' });
    }
  }

  let logArgs = ['logcat', '-d', '-t', '300', '*:E'];
  if (opts.package) {
    if (!/^[\w.]+$/.test(opts.package)) throw new Error('invalid package name');
    let pid = '';
    try { pid = adb(['shell', 'pidof', opts.package]).toString().trim().split(/\s+/)[0]; } catch {}
    if (pid) logArgs = ['logcat', '-d', '-t', '300', `--pid=${pid}`, '*:E'];
    else findings.push({ severity: 'error', rule: 'app-not-running', detail: `${opts.package} has no process (crashed or not started)` });
  }
  const log = path.join(out, 'android-errors.log');
  fs.writeFileSync(log, adb(logArgs));
  return { platform: 'android', pages: [{ screenshot, hierarchy: path.join(out, 'android-ui.xml'), errorLog: log, findings }] };
}

function checkIos(out) {
  if (process.platform !== 'darwin') throw new Error('iOS Simulator capture needs macOS with Xcode');
  const screenshot = path.join(out, 'ios.png');
  run('xcrun', ['simctl', 'io', 'booted', 'screenshot', screenshot]);
  return { platform: 'ios', pages: [{ screenshot, findings: [] }] };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.login) return login(opts);
  if (!opts.android && !opts.ios && !opts.urls.length) throw new Error('give a URL, or --android, or --ios');

  const out = path.resolve(opts.out || path.join('.devstarter', 'ui-check', new Date().toISOString().replace(/[:.]/g, '-')));
  fs.mkdirSync(out, { recursive: true });
  const report = opts.android ? checkAndroid(opts, out) : opts.ios ? checkIos(out) : await checkWeb(opts, out);
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));

  for (const p of report.pages) {
    const n = severity => p.findings.filter(f => f.severity === severity).length;
    console.log(`${p.url || report.platform} ${p.viewport || ''}: ${n('error')} errors, ${n('warn')} warnings`);
    if (p.screenshot) console.log(`  screenshot: ${p.screenshot}`);
  }
  console.log(`report: ${path.join(out, 'report.json')}`);
}

main().catch(error => { console.error(`ui-check: ${error.message}`); process.exit(1); });
