# /devstarter-overnight — Unattended Bug-Fix Loop

Works through a list of bugs while you are away: reproduce → fix → test → open PR.
It never merges. You review the PRs and a report in the morning.

## Inline args

```
/devstarter-overnight                      → issues labelled `overnight`
/devstarter-overnight 12 15 18             → these issue numbers
/devstarter-overnight memory/bugs.md       → bugs listed in a file
```

Read `~/.claude/sdlc/devstarter-overnight.md` and run the workflow.

---

## 🌐 Universal Prompt — Works with Any AI

> **Claude Code users:** Use `/devstarter-overnight` above.
> **Codex / Gemini / Copilot / ChatGPT:** Copy the prompt below into your AI.

```
DevStarter — Fix a list of bugs unattended and open one pull request per bug

DevStarter install path: ~/.claude/ (Mac/Linux) or %USERPROFILE%\.claude (Windows)
Full workflow / agent spec: read `sdlc/devstarter-overnight.md` from your DevStarter install.

Stop at every ⛔ GATE marker and wait for my approval before continuing.
Start: type 'start' or describe your request
```

> Not set up for your AI? See `docs/multi-ai-guide.md` for non-Claude setup.
