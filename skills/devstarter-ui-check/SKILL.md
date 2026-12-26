# /devstarter-ui-check — Check Web and Mobile Screens

Captures screens on this machine by itself, measures UI problems (contrast, colours, tap targets,
overflow, console and network errors), then reviews the screenshots for UX/UI quality.

## Inline args

```
/devstarter-ui-check http://localhost:3000            → web page(s)
/devstarter-ui-check http://localhost:3000/login dark → dark mode
/devstarter-ui-check android                          → connected Android device or emulator
/devstarter-ui-check ios                              → booted iOS Simulator (macOS only)
```

Read `~/.claude/sdlc/devstarter-ui-check.md` and run the workflow.

---

## 🌐 Universal Prompt — Works with Any AI

> **Claude Code users:** Use `/devstarter-ui-check` above.
> **Codex / Gemini / Copilot / ChatGPT:** Copy the prompt below into your AI.

```
DevStarter — Capture app screens and review them for UI, UX, colour and runtime errors

DevStarter install path: ~/.claude/ (Mac/Linux) or %USERPROFILE%\.claude (Windows)
Full workflow / agent spec: read `sdlc/devstarter-ui-check.md` from your DevStarter install.

Stop at every ⛔ GATE marker and wait for my approval before continuing.
Start: type 'start' or describe your request
```

> Not set up for your AI? See `docs/multi-ai-guide.md` for non-Claude setup.
