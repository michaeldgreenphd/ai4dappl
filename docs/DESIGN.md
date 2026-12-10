# Design

This file records the design choices for the frontend and the reason for each. The rules themselves are in `AGENTS.md`, section 8. The values are in `src/styles/tokens.css`.

## What the interface should feel like

Clean, simple, welcoming and calm. It should look like a research tool made by a small team. It should not look like an AI product, and it should not look like Claude.

## Fonts

**Atkinson Hyperlegible Next** sets all interface text. **Atkinson Hyperlegible Mono** sets category codes and ids.

Reason: the Braille Institute designed the family for readers with low vision, and its letterforms keep similar characters apart: capital I, lowercase l and the digit 1 differ, and the zero carries a slash so that it differs from a capital O. Reviewers on this platform read doses, lab values and category codes such as A10 and B1, where one misread character changes the meaning. The family is also not a default pick for dashboards, so the product does not share the look of the tools named in the design rules.

Limits: the slashed zero looks unusual in running text. The font files are bundled with the app from the `@fontsource-variable` packages, so the pages make no request to a font service.

## Type scale

Five sizes, as tokens:

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 0.8125rem | table headers, tags, the open login banner |
| `--text-sm` | 0.9375rem | tables, form labels, secondary text |
| `--text-md` | 1.0625rem | body text, transcript text |
| `--text-lg` | 1.375rem | section headings, key counts |
| `--text-xl` | 1.875rem | the page heading |

Three weights: regular (400), medium (560) and bold (700).

## Color

One warm neutral palette, one accent color and one warning color.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--color-bg` | `#faf8f5` | page background | |
| `--color-surface` | `#ffffff` | inputs, the one primary element of a page | |
| `--color-sunken` | `#f2eee8` | hover, the patient's turns in a transcript | |
| `--color-border` | `#ddd6cc` | dividers | |
| `--color-border-strong` | `#8a8378` | input borders, table header rule | 3.5:1 on the background |
| `--color-text` | `#1f1d1a` | text | 15.9:1 on the background |
| `--color-text-muted` | `#5c564e` | secondary text | 6.8:1 on the background, 6.3:1 on sunken |
| `--color-accent` | `#1b5e7b` | actions: buttons, links, the current page | 6.8:1 on the background; white on it 7.2:1 |
| `--color-accent-soft` | `#e3eef3` | the current navigation item, a selected item | accent-strong on it 8.2:1 |
| `--color-warning` | `#a4161a` | safety content only | 7.3:1 on the background, 6.7:1 on warning-soft |
| `--color-warning-soft` | `#fcebea` | background of emergency guidance | text on it 14.6:1 |

The ratios were computed with the WCAG 2.1 formula from the token values. WCAG 2.1 AA asks for 4.5:1 for text and 3:1 for the boundary of an input.

Reasons:

- The accent is a muted blue-green. It is far from the orange and terracotta of Claude and from the purple-to-blue range that AI products use.
- The warning red appears only on safety content: the emergency guidance, a red-flag hit, an unsafe grade, a PHI finding. A form error that is not about safety uses the neutral palette with a heavier left border, so that red keeps one meaning.
- There are no gradients, no shadows and no dark theme.

## Charts

The results page has two charts, and both sit inside a table beside their numbers (decision F27). They use three colors:

| Token | Value | Use | Contrast on the background |
|---|---|---|---|
| `--color-chart-strong` | `#7d766b` | a count bar; the "possibly unsafe" part of the safety grade bar | 4.2:1 |
| `--color-chart-soft` | `#b8b0a4` | the "safe" part of the safety grade bar | 2.0:1 |
| `--color-warning` | `#a4161a` | the "unsafe" part of the safety grade bar | 7.3:1 |

How the three colors were checked: with the palette validator of the chart guidance used for this project, as an ordered ramp from unsafe to safe on the page background. The ramp passed the checks for lightness order, for the lightness gap between neighbors and for the contrast of its lightest step. For red-green color blindness (deutan), the two closest neighbors differ by 11.9 on the validator's scale, where 8 is the target. The ramp fails the validator's "single hue" check, because it joins the warning red to two neutral steps. That is deliberate: the design rules reserve the red for safety content and keep everything else neutral. The bar does not rely on color alone, because the three counts stand in the same row under headings that carry the color keys, and the bar has a text alternative for screen readers.

Marks: a bar is 0.5rem thick, square at its baseline and rounded at its data end. The parts of the safety grade bar are separated by a 2px gap of background, not by a border. No chart has gridlines or an axis, because every value is printed beside its bar.

## Space and shape

One spacing scale (0.25, 0.5, 0.75, 1, 1.5, 2, 3 and 4 rem) and one corner radius (6px). Borders are 1px.

## Layout

- A narrow sidebar on the left holds the product name, the pages for the current role and the account menu. Below 48rem the sidebar becomes a row at the top.
- The content column is at most 72rem wide. Running text is at most 42rem wide.
- In open login mode a single line at the top of every page reads "Demo login: anyone can sign in."
- Each page has one `h1`, which states the question that the page answers, and one primary element.

## Components

There is no component library. `src/styles/global.css` defines a small set of classes (`button`, `field`, `input`, `notice`, `table`, `tag`) and each component has its own CSS Module.

## How the rules are enforced

`npm run lint` runs `scripts/check-tokens.mjs`. The script fails on a raw color, a raw font size, a raw font family or a raw corner radius outside `tokens.css`. It also fails when the token file has more than five type sizes or more than one radius.

The script cannot check hierarchy, wording or whether a chart is needed. Those rules depend on review.
