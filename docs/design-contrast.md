# Contrast of the interface colors

`npm run contrast` writes this file. Do not edit it by hand.

The check opened 126 states of the demo screens at two widths (1440px and 390px) and read
every color from the computed styles of the page. The figures are the contrast ratios of
WCAG 2.2. Level AA asks for 4.5 to 1 for text, 3 to 1 for large text (24px and larger), and
3 to 1 for the boundary of a control, for a chart mark and for a focus ring.

Rule 05 also requires 4.5 to 1 for large text.
A ratio is rounded down. Token names come from `src/styles/tokens.css`.

## Text

| Text color | Background | Sizes | Ratio | Needed | Result | Found on |
|---|---|---|---|---|---|---|
| accent (#006b5e) | accent-tint (#e6f2ef) | 16px | 5.60 to 1 | 4.5 to 1 | Pass | 07-labeling-error, 66-severity-error |
| accent (#006b5e) | error-tint (#fcedec) | 16px, 16px strong | 5.65 to 1 | 4.5 to 1 | Pass | 04-upload-blocked, 07-labeling-error, 21-review-missing and 11 more |
| accent (#006b5e) | success-tint (#eaf4ec) | 16px | 5.71 to 1 | 4.5 to 1 | Pass | 30-review-completed, 33-export-created |
| text-secondary (#53605a) | accent-tint (#e6f2ef) | 14px | 5.74 to 1 | 4.5 to 1 | Pass | 07-labeling-error, 66-severity-error |
| text-secondary (#53605a) | error-tint (#fcedec) | 16px | 5.79 to 1 | 4.5 to 1 | Pass | 25-chat, 31-chat-writing, 32-chat-stopped |
| accent (#006b5e) | subtle (#f3f4f2) | 16px | 5.83 to 1 | 4.5 to 1 | Pass | 04-upload-blocked, 06-labeling, 07-labeling-error and 18 more |
| text-secondary (#53605a) | success-tint (#eaf4ec) | 14px | 5.84 to 1 | 4.5 to 1 | Pass | 33-export-created |
| text-secondary (#53605a) | subtle (#f3f4f2) | 14px, 16px strong | 5.96 to 1 | 4.5 to 1 | Pass | 03-upload, 06-labeling, 07-labeling-error and 20 more |
| text-secondary (#53605a) | warning-tint (#fff4d6) | 14px | 6.00 to 1 | 4.5 to 1 | Pass | 04-upload-blocked |
| accent (#006b5e) | paper (#fafaf8) | 14px, 16px | 6.15 to 1 | 4.5 to 1 | Pass | 01-login, 01-login-focus, 02-admin-overview and 61 more |
| text-secondary (#53605a) | paper (#fafaf8) | 14px, 14px strong, 16px, 22px, 28px | 6.30 to 1 | 4.5 to 1 | Pass | 01-login, 01-login-focus, 02-admin-overview and 61 more |
| surface or on-accent (#ffffff) | accent (#006b5e) | 16px strong | 6.43 to 1 | 4.5 to 1 | Pass | 01-login, 01-login-focus, 04-upload-blocked and 32 more |
| accent (#006b5e) | surface or on-accent (#ffffff) | 16px | 6.43 to 1 | 4.5 to 1 | Pass | 02-admin-overview, 03-upload, 04-upload-blocked and 58 more |
| error (#a32622) | error-tint (#fcedec) | 14px strong, 16px strong, 18px strong | 6.46 to 1 | 4.5 to 1 | Pass | 05-conversations, 17-review-queue, 18-review-saved and 9 more |
| success (#24613b) | success-tint (#eaf4ec) | 16px strong | 6.54 to 1 | 4.5 to 1 | Pass | 30-review-completed, 33-export-created |
| text-secondary (#53605a) | surface or on-accent (#ffffff) | 14px | 6.58 to 1 | 4.5 to 1 | Pass | 06-labeling, 18-review-saved, 20-review-form and 8 more |
| error (#a32622) | paper (#fafaf8) | 16px, 16px strong | 7.03 to 1 | 4.5 to 1 | Pass | 07-labeling-error, 21-review-missing, 22-review-focus and 7 more |
| text (#202624) | accent-tint (#e6f2ef) | 16px, 16px strong | 13.42 to 1 | 4.5 to 1 | Pass | 02-admin-overview, 03-upload, 04-upload-blocked and 53 more |
| text (#202624) | error-tint (#fcedec) | 16px | 13.53 to 1 | 4.5 to 1 | Pass | 04-upload-blocked, 07-labeling-error, 21-review-missing and 12 more |
| text (#202624) | success-tint (#eaf4ec) | 14px strong, 16px | 13.67 to 1 | 4.5 to 1 | Pass | 30-review-completed, 33-export-created, 45-chat-training and 1 more |
| text (#202624) | subtle (#f3f4f2) | 14px strong, 16px, 16px strong | 13.95 to 1 | 4.5 to 1 | Pass | 04-upload-blocked, 06-labeling, 07-labeling-error and 25 more |
| text (#202624) | warning-tint (#fff4d6) | 16px, 16px strong | 14.04 to 1 | 4.5 to 1 | Pass | 04-upload-blocked |
| text (#202624) | paper (#fafaf8) | 14px, 14px strong, 16px, 16px strong, 18px strong, 22px strong, 28px strong | 14.73 to 1 | 4.5 to 1 | Pass | 01-login, 01-login-focus, 02-admin-overview and 61 more |
| text (#202624) | surface or on-accent (#ffffff) | 14px, 14px strong, 16px, 16px strong | 15.39 to 1 | 4.5 to 1 | Pass | 01-login, 01-login-focus, 02-admin-overview and 61 more |

## Controls, chart marks and the marks of the chosen item

A control or a mark passes when its boundary or its fill has 3 to 1 against the color next
to it. The better of the two figures is the one that counts.

| What | Boundary | Fill | Next to it | Boundary ratio | Fill ratio | Result | Found on |
|---|---|---|---|---|---|---|---|
| button | control (#7a847e) | surface or on-accent (#ffffff) | subtle (#f3f4f2) | 3.50 to 1 | 1.10 to 1 | Pass | 34-taxonomy-confirm, 71-taxonomy-discard |
| select | control (#7a847e) | surface or on-accent (#ffffff) | subtle (#f3f4f2) | 3.50 to 1 | 1.10 to 1 | Pass | 04-upload-blocked, 46-upload-edited, 47-upload-redacted |
| button | control (#7a847e) | surface or on-accent (#ffffff) | warning-tint (#fff4d6) | 3.52 to 1 | 1.09 to 1 | Pass | 04-upload-blocked |
| radio | control (#7a847e) | surface or on-accent (#ffffff) | warning-tint (#fff4d6) | 3.52 to 1 | 1.09 to 1 | Pass | 04-upload-blocked |
| a | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 38-conversations-first-page, 39-conversations-last-page, 57-return-to-list |
| button | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 02-admin-overview, 03-upload, 04-upload-blocked and 58 more |
| button | control (#7a847e) | subtle (#f3f4f2) | paper (#fafaf8) | 3.70 to 1 | 1.05 to 1 | Pass | 03-upload, 13-admin-safety, 23-chat-consent and 6 more |
| chart mark or icon | control (#7a847e) | none | paper (#fafaf8) | 3.70 to 1 |  | Pass | 11-admin-agreement, 48-agreement-context, 56-failure-map |
| checkbox | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 04-upload-blocked, 09-taxonomy-propose, 12-admin-models and 10 more |
| checkbox | control (#7a847e) | subtle (#f3f4f2) | paper (#fafaf8) | 3.70 to 1 | 1.05 to 1 | Pass | 23-chat-consent, 46-chat-withdrawn, 46-upload-edited and 2 more |
| input | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 01-login, 01-login-focus, 04-upload-blocked and 12 more |
| radio | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 01-login, 01-login-focus, 03-upload and 18 more |
| select | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 02-admin-overview, 03-upload, 04-upload-blocked and 57 more |
| textarea | control (#7a847e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 3.70 to 1 | 1.04 to 1 | Pass | 03-upload, 04-upload-blocked, 07-labeling-error and 20 more |
| select | control (#7a847e) | surface or on-accent (#ffffff) | surface or on-accent (#ffffff) | 3.86 to 1 | 1.00 to 1 | Pass | 04-upload-blocked, 46-upload-edited, 47-upload-redacted |
| chart mark or icon | none | plot (#58675f) | paper (#fafaf8) |  | 5.70 to 1 | Pass | 11-admin-agreement, 14-admin-results, 35-results-categories and 2 more |
| button | accent (#006b5e) | accent (#006b5e) | subtle (#f3f4f2) | 5.83 to 1 | 5.83 to 1 | Pass | 34-taxonomy-confirm, 46-upload-edited |
| a | accent (#006b5e) | accent (#006b5e) | paper (#fafaf8) | 6.15 to 1 | 6.15 to 1 | Pass | 17-review-queue, 19-review-queue-new, 58-return-to-queue |
| button | accent (#006b5e) | accent (#006b5e) | paper (#fafaf8) | 6.15 to 1 | 6.15 to 1 | Pass | 01-login, 01-login-focus, 04-upload-blocked and 28 more |
| button | accent (#006b5e) | accent-tint (#e6f2ef) | paper (#fafaf8) | 6.15 to 1 | 1.09 to 1 | Pass | 07-labeling-error, 66-severity-error, 72-label-refused-later |
| checkbox, chosen | accent (#006b5e) | accent (#006b5e) | paper (#fafaf8) | 6.15 to 1 | 6.15 to 1 | Pass | 04-upload-blocked, 15-admin-export, 33-export-created and 3 more |
| mark inside a chosen radio button or checkbox | accent (#006b5e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 6.15 to 1 | 1.04 to 1 | Pass | 01-login, 01-login-focus, 03-upload and 13 more |
| mark inside a chosen radio button or checkbox | accent (#006b5e) | accent (#006b5e) | paper (#fafaf8) | 6.15 to 1 | 6.15 to 1 | Pass | 04-upload-blocked, 15-admin-export, 33-export-created and 3 more |
| mark of the chosen item | accent (#006b5e) | accent-tint (#e6f2ef) | paper (#fafaf8) | 6.15 to 1 | 1.09 to 1 | Pass | 02-admin-overview, 03-upload, 04-upload-blocked and 53 more |
| radio, chosen | accent (#006b5e) | surface or on-accent (#ffffff) | paper (#fafaf8) | 6.15 to 1 | 1.04 to 1 | Pass | 01-login, 01-login-focus, 03-upload and 13 more |
| mark inside a chosen radio button or checkbox | none | accent (#006b5e) | surface or on-accent (#ffffff) |  | 6.43 to 1 | Pass | 01-login, 01-login-focus, 03-upload and 13 more |
| mark inside a chosen radio button or checkbox | surface or on-accent (#ffffff) | none | accent (#006b5e) | 6.43 to 1 |  | Pass | 04-upload-blocked, 15-admin-export, 33-export-created and 3 more |
| input | error (#a32622) | surface or on-accent (#ffffff) | paper (#fafaf8) | 7.03 to 1 | 1.04 to 1 | Pass | 65-login-error, 67-proposal-error, 69-model-error and 1 more |
| textarea | error (#a32622) | surface or on-accent (#ffffff) | paper (#fafaf8) | 7.03 to 1 | 1.04 to 1 | Pass | 37-taxonomy-texts-missing |

## Focus ring

The focus ring has the text color. It is drawn outside the element, after a gap in the
surface color, so it stands on the color behind the element. It must have 3 to 1 against
each of these colors and against the gap.

| Ring | Background | Ratio | Result |
|---|---|---|---|
| text (#202624) | accent-tint (#e6f2ef) | 13.42 to 1 | Pass |
| text (#202624) | success-tint (#eaf4ec) | 13.67 to 1 | Pass |
| text (#202624) | subtle (#f3f4f2) | 13.95 to 1 | Pass |
| text (#202624) | paper (#fafaf8) | 14.73 to 1 | Pass |
| text (#202624) | error-tint (#fcedec) | 13.53 to 1 | Pass |
| text (#202624) | warning-tint (#fff4d6) | 14.04 to 1 | Pass |
| text (#202624) | surface or on-accent (#ffffff) | 15.39 to 1 | Pass |

## Hover colors

The walk does not move a pointer over each element, so these figures come from the token
values. A link and a plain button take the hover color of the accent. A filled button takes
it as its fill. A secondary button, a navigation link and a row of the category list take
the subtle background.

| Text color | Background | Ratio | Needed | Result |
|---|---|---|---|---|
| accent-hover (#005347) | accent-tint (#e6f2ef) | 7.86 to 1 | 4.5 to 1 | Pass |
| accent-hover (#005347) | error-tint (#fcedec) | 7.93 to 1 | 4.5 to 1 | Pass |
| accent-hover (#005347) | success-tint (#eaf4ec) | 8.01 to 1 | 4.5 to 1 | Pass |
| accent-hover (#005347) | subtle (#f3f4f2) | 8.17 to 1 | 4.5 to 1 | Pass |
| accent-hover (#005347) | paper (#fafaf8) | 8.63 to 1 | 4.5 to 1 | Pass |
| accent-hover (#005347) | surface or on-accent (#ffffff) | 9.01 to 1 | 4.5 to 1 | Pass |
| surface or on-accent (#ffffff) | accent-hover (#005347) | 9.01 to 1 | 4.5 to 1 | Pass |
| text (#202624) | subtle (#f3f4f2) | 13.95 to 1 | 4.5 to 1 | Pass |
| text-secondary (#53605a) | subtle (#f3f4f2) | 5.96 to 1 | 4.5 to 1 | Pass |

## Every text color on every background color

These figures come from the token values, so they also cover a pair that no state of the
walk shows. Each cell is the ratio of the text color of its row on the background of its
column. Each one must reach 4.5 to 1.

| Text color | paper | surface | subtle | accent-tint | error-tint | warning-tint | success-tint |
|---|---|---|---|---|---|---|---|
| text | 14.73 | 15.39 | 13.95 | 13.42 | 13.53 | 14.04 | 13.67 |
| text-secondary | 6.30 | 6.58 | 5.96 | 5.74 | 5.79 | 6.00 | 5.84 |
| accent | 6.15 | 6.43 | 5.83 | 5.60 | 5.65 | 5.86 | 5.71 |
| accent-hover | 8.63 | 9.01 | 8.17 | 7.86 | 7.93 | 8.23 | 8.01 |
| error | 7.03 | 7.34 | 6.66 | 6.40 | 6.46 | 6.70 | 6.52 |
| warning | 7.09 | 7.41 | 6.71 | 6.46 | 6.51 | 6.76 | 6.58 |
| success | 7.05 | 7.37 | 6.68 | 6.42 | 6.48 | 6.72 | 6.54 |

## What this check does not cover

- It reads one browser (Chromium). Another browser can draw a native control, such as the
  arrow of a select or a file button, in other colors.
- It does not check a rule between table rows or between sections. Space separates the
  same things.
- It does not check the system setting for forced colors, where the system replaces the
  colors of the page.
