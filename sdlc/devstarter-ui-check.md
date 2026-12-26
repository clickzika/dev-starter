# devstarter-ui-check.md — Screen Check (Web and Mobile)

> **TL;DR** — Capture screens, measure problems, review them, report; fix only when asked · **Lifecycle** Quality Gate · **Gates** 1

## Model: Sonnet (`claude-sonnet-4-6`)

Claude Code must be running on the machine that can reach the app (localhost, emulator, USB device).
A cloud session cannot see the user's computer.

---

## Step 1 — What to check

Take the target from the inline arg, or ask once. For web, check each screen the user names; if none,
check the routes of the project (start with the main ones, at most 10).

- Start the dev server if it is not running, and say that you did.
- Use local, dev or test environments. For any other URL, ask first. Never use production accounts.
- Pages behind a login: run `--login` once, let the user sign in with a test account, then pass `--state`.
- Add `.devstarter/` to `.gitignore` before the first run: it holds screenshots and login tokens.

## Step 2 — Capture and measure

```bash
S=~/.claude/scripts/devstarter-ui-check.js      # Windows: %USERPROFILE%\.claude\scripts\…

node $S http://localhost:3000 http://localhost:3000/settings --tokens docs/design-tokens.css
node $S --login http://localhost:3000/login --state .devstarter/ui-state.json
node $S http://localhost:3000/app --state .devstarter/ui-state.json --dark
node $S --android --package com.example.app
node $S --ios
```

| Option | Meaning |
|--------|---------|
| `--tokens` | report colours that are not in the theme |
| `--channel chrome` or `msedge` | use an installed browser, no Playwright download |
| `--out` | where to write screenshots and `report.json` |

If Playwright is missing, show the install command and ask before running it.
Android needs `adb` (Android platform-tools) and an unlocked device or emulator with USB debugging.

| Platform | Measured automatically | Judged from the screenshot only |
|----------|-----------------------|--------------------------------|
| Web | contrast, off-theme colours, overflow, clipped text, tap targets, names and alt text, broken images, console and network errors | layout, hierarchy, copy, look and feel |
| Android | tap targets, unnamed controls, error log | contrast, colours, everything visual |
| iOS Simulator | nothing | everything |

A physical iPhone is not supported: ask for screenshots.

## Step 3 — Review the screenshots

Read `report.json`, then **open every screenshot with the Read tool**. Never report on a screen you did not look at.
As `@devstarter-uxui`, check against:

1. `docs/uxui.html`, `docs/design-tokens.css` and the mockups in `docs/prototype/`, if they exist
2. Sections 4 and 5 of `devstarter-design-standard.md` (generic AI look, self-review)
3. Usability: is the primary action obvious, are states and error messages clear, is Thai text laid out well

Measured findings can be false positives (text over images, decorative elements). Confirm each one
against the screenshot before reporting it. Automated checks do not prove accessibility conformance.

## Step 4 — Report

In the user's language, worst first:

| Severity | Screen | Problem | Evidence | Fix (file:line if found) |
|----------|--------|---------|----------|--------------------------|

- 🔴 broken or unusable · 🟡 hurts use or looks wrong · 🟢 polish
- Say which screens and states were **not** checked.

## ⛔ GATE — Fix?

`AskUserQuestion`: "Fix these?" (options: "fix all", "fix errors only", "report only").
If fixing: work branch, smallest change, then run the same check again and show before and after.
