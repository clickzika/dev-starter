# DevStarter — UX/UI Design Intake

> **Use:** every new web, mobile or desktop UI, before any design work. `@devstarter-uxui` runs it.
> **Output:** `docs/design-brief.md` — the input for the theme, design rules, components and mockups.
> You can also copy this file, fill in the answers, and give it to `/devstarter-new`.

---

## How to Ask (instructions for Claude)

1. **Ask first which mode** with `AskUserQuestion`:
   - **ละเอียด / Full** — every question below
   - **เร็ว / Quick** — only the ⭐ questions; you propose the rest
   - **มีข้อมูลแล้ว / From file or existing code** — read it, fill what you can, ask only what is missing
2. **One question per message.** Never dump the list.
3. **Speak the user's language.** Thai users get Thai, in plain words; keep the technical term in brackets the first time.
4. Each question shows: what it affects, 2–4 options with a short example each, and your recommendation with its reason.
   "อื่น ๆ" (type your own) and "แนะนำให้หน่อย" (you decide) are always allowed.
5. Skip questions that do not apply, and say which you skipped. Never ask what an earlier answer already settled.
6. Show progress, e.g. `หมวด 3/8 · สี`.
7. An answer that breaks a rule in "Check the Answers" → explain the consequence and offer the closest safe option. The user decides.
8. Mark every value you chose yourself as `(เสนอโดย agent)`. Never present it as the user's choice.

---

## Questions

### 1. Product and users
- D1 ⭐ Platform: responsive web · web for desktop only · iOS · Android · cross-platform app · desktop app · dashboard/back office
- D2 ⭐ What the product does, in one sentence, and what makes it different
- D3 ⭐ Main users: role, age range, comfort with technology
- D4 Where and how it is used: office desk · on the move, one hand · outdoors in sunlight · shop floor, gloves · at night
- D5 ⭐ The 3 things users do most, and the screen they stay on longest
- D6 Screens or features in the first release

### 2. Brand and feeling
- D7 ⭐ Existing brand: logo, brand guideline, colours or fonts that must be used
- D8 ⭐ 3 words for how it should feel, and 2–3 it must never feel like
- D9 ⭐ References: apps or sites you like, and what you like about each; ones you dislike
- D10 ⭐ Style: quiet and minimal · editorial, type-led · dense and professional · warm and friendly · bold and expressive · follow platform (iOS / Material) · other
- D11 Imagery: photography · illustration · data and charts · type only
- D12 Voice of the words: formal · friendly · short and direct. Thai: how to address the user (คุณ / ท่าน / no pronoun) and polite particles or not

### 3. Colour
- D13 ⭐ Primary brand colour (code, name, or "no preference")
- D14 Secondary or accent colour; colours to avoid and why (culture, competitor, meaning)
- D15 Neutral greys: cool · neutral · warm · tinted with the brand
- D16 ⭐ Light · dark · both with a switch · follow the system
- D17 Status colours (success, warning, error, info): standard, or does the domain give them other meanings (e.g. red/green in finance)

### 4. Typography
- D18 ⭐ Content languages: Thai · English · both · others
- D19 Thai font style: looped (มีหัว), easier in long text · loopless (ไม่มีหัว), more modern
- D20 ⭐ Fonts for heading and body, or "suggest"; licence limits; self-hosted or web font
- D21 Base text size: compact 14 px · standard 16 px · large 18 px (older users or distance)
- D22 Scale between heading levels: subtle · medium · dramatic

### 5. Size and layout
- D23 Screen widths to support, and the most common device
- D24 ⭐ Density: airy · balanced · dense (many rows on screen)
- D25 Navigation: top bar · side bar · bottom tabs · drawer · command search
- D26 Corners: square · small radius · rounded · pill
- D27 Separating areas: hairline borders · surface shades · shadows
- D28 Icons: outline · filled · duotone; preferred set

### 6. Components and states
- D29 ⭐ UI library: Tailwind only · shadcn/ui · Material / MUI · Angular Material · Ant Design · native platform · existing one in the project
- D30 Heavy components needed: data table · charts · long or multi-step forms · file upload · calendar · map · chat · rich text · payment
- D31 Forms: check while typing or on submit; where errors appear
- D32 Empty, loading and error screens: plain text · with illustration · skeleton loading
- D33 Messages and confirmations: toast · inline · dialog; which actions must be confirmed or undoable

### 7. Motion, accessibility and locale
- D34 Motion: none · subtle, only to explain change · expressive
- D35 ⭐ Accessibility level: WCAG 2.2 AA (default) · AAA for text · any user needs (colour blindness, low vision, screen reader, keyboard only)
- D36 Date and number formats: พ.ศ. or ค.ศ. · currency · 24-hour clock · more languages later (i18n)

### 8. Constraints
- D37 Must have / must not have
- D38 Legal or domain requirements: PDPA consent, medical, finance, government standards
- D39 Also needed: print or PDF layout · email templates · offline use · app icon and splash screen

---

## Check the Answers

| Rule | Check |
|------|-------|
| Contrast (WCAG 2.2 AA) | body text ≥ 4.5:1, large text and control borders/icons ≥ 3:1, in every theme. Calculate it for the chosen colours |
| Colour is not the only signal | status also has an icon or text |
| Touch targets | WCAG minimum 24×24 px; aim for 44 pt (Apple HIG) / 48 dp (Material) |
| Text size | inputs ≥ 16 px on mobile web (smaller makes iOS zoom in); nothing below 12 px |
| Thai type | a font with Thai glyphs, line height about 1.6 or more, no letter spacing, no all-caps reliance |
| Type system | at most 2 families; line length about 45–75 characters |
| Spacing | one 4/8 px scale |
| Usability | Nielsen's 10 heuristics; one primary action per view |
| Platform | iOS follows Human Interface Guidelines; Android follows Material 3 |

Also check the answers against each other (e.g. "dense" + "older users" + 14 px) and against section 4 of `devstarter-design-standard.md`.

---

## ⛔ GATE — Approve the Design Brief

Write `docs/design-brief.md`: every answer by number, what you proposed and why, skipped questions, and
open risks. Show a short summary, then `AskUserQuestion`: "Approve the design brief?" (options: "approve", "revise").

Copy into the Design section of `CLAUDE.md`: Q22 = D10, Q23 = D13, Q24 = D19–D20, Q25 = D16, Q26 = D9.
