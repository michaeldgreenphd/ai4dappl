# Design system

This file describes the design system of the frontend: the tokens, the shared classes and components, what each color means, and how the rules are checked. The rules that an agent or a person must follow are in `AGENTS.md`, section 8. The values are in `src/styles/tokens.css`.

The system comes from `docs/design-research.md`, a research document with 38 rules, a set of starting tokens and a checklist of 18 points. That document is reference material and is kept as it was received. Where this file and the research document differ, this file and `AGENTS.md` apply. "Rule 16" below means rule 16 of the research document.

The look: clear and plain in the manner of Edward Tufte's work, welcoming to clinicians, and unlike a default AI product. Marks that carry no evidence and no reading structure are removed. Units, counts, method notes and limits stay.

## Tokens

All tokens are CSS variables in one file, `src/styles/tokens.css`. No other file holds a raw color, type size, font, weight, line height, radius, shadow or duration, and spacing comes from the scale.

| Group | Tokens | Notes |
|---|---|---|
| Color | `paper`, `surface`, `subtle`, `text`, `text-secondary`, `divider`, `control`, `accent`, `accent-hover`, `accent-tint`, `on-accent`, `error`, `warning`, `success` and their tints, `plot` | meanings below |
| Type | five pairs of size and line height: 14/20 `secondary`, 16/24 `body`, 18/26 `subheading`, 22/28 `section`, 28/34 `page` | two weights, 400 and 600 |
| Space | 4, 8, 12, 16, 24, 32 and 48px (`--space-1` to `--space-12`), and 2px (`--space-hair`) for the focus ring and small corrections | |
| Sizes | control height 44px, smallest target 24px, table row 48px, compact table row 40px | least heights, never fixed heights |
| Shape | 1px rules; radii 0, 2, 4 and 6px, and a round radius for radio buttons; one shadow, for overlays only | no shadow is in use on a page |
| Widths | reading column 68ch, sidebar, content, rubric, form, table | |
| Motion | 0ms, and 120ms for an optional fade | no page uses a transition or an animation |

## Font

Source Sans 3 sets all interface text. Codes and ids (`A10`, `B1`) use the monospace font of the system. The `--figures-aligned` token applies to tables and figures, including captions and dates (rule 04).

Reason: the research document proposes Source Sans 3, and its type scale and its checked colors assume it. It is a plain humanist sans serif that reads well at 16px. The earlier choice, Atkinson Hyperlegible Next, was replaced so that the tokens, the scale and the font come from one source. The research document itself says that a font change is optional and that hierarchy, size and line length matter more (section 2, "Where sources disagree", point 1).

The font files come from the npm package `@fontsource-variable/source-sans-3` and are bundled with the app, so a page makes no request to a font service. Adobe publishes the font under the SIL Open Font License 1.1. `public/licenses/source-sans-3-OFL.txt` is the license file of the npm package, unchanged. Limit: its first line names Google and it carries no copyright line of Adobe. Before a public release, replace it with the license file from Adobe's source repository.

## What each color means

| Color | Meaning | Never |
|---|---|---|
| Accent (green-blue) | a link, the primary action, the chosen item | decoration |
| Error (red) | a failed or refused action; the emergency guidance and a red-flag hit | a form field that is merely empty |
| Warning (amber) | a finding that needs a decision before the next step, such as a PHI finding | general emphasis |
| Success (green) | an operation that was completed and confirmed by the backend | a clinical judgment such as "safe" |
| Plot (gray) | chart marks that carry no status | |

A color never carries a meaning alone. Every status has words. The chosen item has a bar in the accent color and the strong weight. Safety grades appear as counts under their own column headings. A PHI finding has a tint, a line under the text and a hidden label for a screen reader.

## Contrast

`docs/design-contrast.md` lists every pair of text color and background color that the pages show, with its ratio. `npm run contrast` writes that file from the computed styles of the demo pages and fails when a pair is below WCAG 2.2 level AA.

See [the generated contrast report](design-contrast.md) for the measured pairs. Rule 05 requires 4.5 to 1 even for the largest heading.

The radio buttons and checkboxes are drawn by the stylesheet and not by the browser, so that their boundary has the same known contrast in every browser.

## Shared classes and components

`src/styles/global.css` defines the classes. There is no component library.

| Class or component | Use |
|---|---|
| `button`, `button-secondary`, `button-plain` | one filled button for the primary action of a region; outlined buttons and links for the rest |
| `target` | a link or plain button that stands on its own: a target of 44px |
| `field`, `label`, `hint`, `input`, `select`, `textarea`, `choice` | a label above each field, the hint before the field, no placeholder as a label |
| `notice`, `notice-error`, `notice-warning`, `notice-success`, `notice-title` | a message that says in words what happened and what to do next |
| `table`, `table-medium`, `table-compact`, `num`, `absent` | a real table with a caption; text left, numbers right; rows of 48px; a missing value in words |
| `tag`, `tag-red-flag` | a short status in words |
| `reading`, `stack`, `section`, `row`, `muted`, `small`, `numeric` | reading width, vertical rhythm, emphasis |
| `TableCaption`, `DataSource` | identify synthetic data within the caption or beside a count in the demo. State whether the count reflects the browser or the bundled records at capture (rules 23 and 33) |
| `TableScroll` | keeps a wide table inside its own scroll area, with a hint and keyboard access, so that the page never scrolls sideways |
| `EvidencePane` | keeps the conversation in view next to the rubric on a wide screen |
| `RememberList`, `BackLink` | the link back from a record returns to the list with its filters |
| `NavLinks` | the pages of a role in the sidebar; an admin's pages stand in four named groups (F89) |
| `ShellMenu` | the navigation behind a "Menu" button at 48rem and below |
| `KeyboardFocusInView` | brings a text field into view when the Tab key reaches it |
| `Wordmark` | the product name in the sidebar and as the heading of the login page: the name in the strong weight, its last word in the regular weight and the secondary text color; type only, no logo |
| `useUnsavedWarning` | asks before a person leaves a review with changes that are not saved |

Tables keep column headings in view while the page scrolls. A table that fits uses sticky headings. When the table overflows, `TableScroll` moves the same headings vertically and reserves at most two fifths of the visible width for the record label. A keyboard user can focus the area and use the arrow keys (F83). The standard row is 48px with 16px text. The compact variant (40px, 14px) is used once, for the count of labels by model and category on the results page. It has not been tested with users (rule 16 asks for that test). Conversation text, rubric text and dosing text never use it.

Missing values are written in words: "Not defined", "Not applicable", "Not graded", "No labels", "No review yet, so no grades", "Not published", "No note", "Not available".

## Charts

The Results chart compares how many conversations carry each category. The count bars share one scale from zero. The caption gives the source, period, taxonomy version, conversation count and upper bound. Each bar has a number. The table of safety grades reports counts for each grade directly (rules 21 to 24).

## How the rules are checked

| Check | Command | What it covers |
|---|---|---|
| Token check | `npm run lint` | fails on a raw design value outside the token file, on spacing outside the scale, on a font size without its line height, and on a token that does not exist |
| Contrast check | `npm run contrast` | every color pair that the demo pages show, from computed styles; writes `docs/design-contrast.md` |
| Access check | `npm run access` | names of fields, buttons, tables and headings; target sizes; at every stop of the Tab key, forward and back, that the focus ring shows and that nothing covers the control; the text spacing of WCAG 1.4.12; at 1440px, 720px and 390px |
| Screenshots | `npm run screenshots` | every screen in every state of the walk, at 1440, 1024, 390 and 320px; fails when a page scrolls sideways |

The last three need the demo build (`npm run build:demo`) and a browser, so CI does not run them. Run them after a change to a color, a shared class or a page layout. All three use one walk through the screens, `scripts/lib/demo-tour.mjs`. Add a new screen or state there.

`docs/design-pass.md` holds the screenshots from before and after the design pass and the result of the 18-point checklist for each screen.

## Limits

- No clinician and no tester has used the redesigned screens. The research document asks for task tests with intended users (upload, locate, grade, resume, correct). None has been run.
- No screen reader test has been run. The access check reads names and roles from the page, which is not the same thing.
- The checks ran in Chromium only.
- The checks do not cover the system setting for forced colors.
- The scripts cannot judge hierarchy, wording, or whether a chart is needed. Those depend on review.
