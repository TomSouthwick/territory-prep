# Design System: Territory Prep

## Copy
Never use em dashes (Unicode U+2014) in UI copy, comments, or design docs. Prefer commas, periods, colons, or parentheses.

## Theme
Dark-first soft charcoal product UI. Light mode is a quieter secondary.

## Color
| Token | Dark | Light | Role |
|-------|------|-------|------|
| background | `#0c0c0e` | `#f4f4f5` | Canvas |
| surface | `#161618` | `#ffffff` | Cards / panels |
| surface-2 | `#1e1e22` | `#ececee` | Nested / inputs |
| border | `#2a2a2e` | `#e4e4e7` | Hairlines |
| foreground | `#fafafa` | `#09090b` | Titles |
| muted | `#a1a1aa` | `#52525b` | Body |
| muted-2 | `#71717a` | `#a1a1aa` | Meta |
| accent | `#e879a8` | `#db2777` | Sparse badges / primary CTA |
| accent-dim | `#3b1f2e` | `#fce7f3` | Soft tint |
| good | `#4ade80` | `#16a34a` | Tier 1 |
| warn | `#fbbf24` | `#a16207` | Thin / caution |
| bad | `#f87171` | `#dc2626` | Errors |

Accent is rose/magenta used sparingly, not as a full-bleed brand wash.

## Typography
- UI: Geist Sans
- Data / ICP scores: Geist Mono (tabular)
- Wordmark: SF Pro Display stack (`font-display`)
- No uppercase tracked eyebrows on every section

## Radius & spacing
- Cards / panels: `rounded-2xl` to `rounded-3xl`
- Buttons: `rounded-full` (pills)
- Section rhythm: generous `space-y-8` to `space-y-10`
- Card padding: `p-5` to `p-6`

## Components
- Soft elevated cards (`bg-surface`, subtle border), no left accent stripes
- Tier as soft pill; ICP as mono numeric hero
- Detail card: centered overlay (`rounded-3xl`), bold section titles + muted body
- Primary CTA: filled accent pill; secondary: soft surface pill

## Motion
- Detail card: scale + opacity (~0.96 → 1), ~200ms ease-out
- Button `:active` scale ~0.97
- Card appear: short fade/slide once (not on every hover)
- Respect `prefers-reduced-motion`
