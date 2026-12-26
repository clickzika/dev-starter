# devstarter-design-standard.md — UI Design Standard

> **TL;DR** — What every project with a UI must have, which design skills to use, and how to avoid the generic AI look · **Lifecycle** Reference · **Gates** 1 (Art Direction)

## Model: Sonnet (`claude-sonnet-4-6`)

Applies to every web, mobile or desktop UI: new project, existing project and new feature.
Projects with no UI (API, library, pipeline) skip this file.

---

## 1. Required Deliverables — Always

No frontend code is written until all four exist.

| # | Deliverable | File | Contains |
|---|-------------|------|----------|
| 1 | Theme | `docs/design-tokens.css` | CSS custom properties for colour (light, and dark if required), type, spacing, radius, shadow, motion. The only place raw values are written |
| 2 | Design rules | `docs/uxui.html` | Art direction, colour roles with contrast ratios, type scale, spacing and layout rules, component do/don't, microcopy voice, accessibility |
| 3 | Component design | `docs/prototype/components.html` | Every component used by the screens, rendered, with all states (see `devstarter-uxui.md`) |
| 4 | Mockup screens | `docs/prototype/index.html` + one file per screen | Every screen in the feature list, at mobile and desktop width, including empty, loading and error states |

Prototypes and frontend code use the tokens. A colour, font or spacing value that is not in `design-tokens.css` is a defect.

A new feature updates these files before it is coded.

---

## 2. Design Skills

Before designing, check which of these skills are available and use them.

| Skill | Use it for | If missing, tell the user to run |
|-------|-----------|----------------------------------|
| `ui-ux-pro-max` | Candidate styles, palettes, font pairings and UX guidelines for the product type (needs Python 3) | `/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill` then `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill` |
| `frontend-design` | Art direction and polish when writing the prototype and frontend code | `/plugin install frontend-design@claude-plugins-official` |

- Never install a plugin yourself. Ask once; if the user declines or the skill is unavailable, continue with this standard and say which skill was not used.
- Skill output is a starting point. Where it conflicts with section 4, the user's brand, or the answers to the design questions, those win.

---

## 3. ⛔ GATE — Art Direction (before the full set of screens)

1. Read `docs/design-brief.md`. If it is missing, run `~/.claude/templates/intake/devstarter-intake-design.md` first. Restate the feeling in 3 adjectives, and 3 things it must not look like.
2. Name 2–3 real products in the same field as references, and say what to take from each. Do not copy their brand, assets or layout one to one.
3. Build the **same key screen** (the one users spend most time on, not a landing hero) in **2 clearly different directions**: layout, type and colour differ, not only the accent colour.
4. Screenshot both if a browser is available, then `AskUserQuestion`: "Which art direction?" (options: "A", "B", "revise").

Only after the choice, write the tokens, component library and remaining screens.

---

## 4. Premium, Not AI-Generated

### Do not ship these defaults

- Purple-to-blue gradients, gradient headline text, glowing blobs, glassmorphism used as decoration
- A centred hero with a badge pill, two buttons, and three identical icon cards below it
- Every block as a rounded card with a drop shadow; cards inside cards
- Emoji as icons; mixed icon sets
- A font chosen only because it is the default
- Filler copy ("Unlock the power of…", "Seamless", "Elevate your workflow"), lorem ipsum, invented statistics or testimonials
- Everything the same size and weight, or everything centred

A user's explicit request or existing brand can override any line above.

### Do

- **Colour:** tinted neutrals carry the interface; one accent, used for action and state. Text contrast meets WCAG AA.
- **Type:** a real scale with clear jumps between levels; at most two families; tabular figures for numbers. Thai text needs a Thai-capable font, line height of about 1.6 or more, and no letter spacing.
- **Space:** a 4/8 px scale; more space between groups than inside them; align to a grid.
- **Depth:** prefer hairline borders and surface shades; shadows only for things that float.
- **Layout:** let the task decide the hierarchy. One primary action per view. Data screens may be dense.
- **Content:** realistic data from the project's domain, including long names, big numbers and empty lists.
- **Motion:** 150–250 ms, only to explain a change; respect `prefers-reduced-motion`.

---

## 5. Self-Review Before Showing the User

Open each screen at 390 px and 1440 px and look at the screenshots (say so if you cannot).

- [ ] All four deliverables exist and agree with each other
- [ ] No raw colour, font or spacing values outside `design-tokens.css`
- [ ] Nothing from "Do not ship these defaults", unless the user asked for it
- [ ] Contrast, focus ring and keyboard order checked
- [ ] No overflow, clipped Thai text or unstyled state
- [ ] Would this screen still be recognisable as this product with the logo removed? If not, revise
