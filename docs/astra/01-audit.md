# Audit | 11 December 2026

The demo disclosed the assistant name on 8 of 8 blind screens. An uploader could save text after changing what they had confirmed. All tests used synthetic text.

The local export at 6dbe63d has the same application code as [Pages run 4](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48777835005) at 48bf976. The [54 role and route pairs](audit/before/routes.csv) matched on status, destination, heading, selected notices and browser errors. Two remote timeouts at 20 seconds matched on retry at 60 seconds. This does not establish pixel or data equality. Chrome had an existing Tester session on Pages. The local and anonymous Pages roots reached login in fresh test contexts.

Screenshot names below are relative to [audit/before/1440](audit/before/1440/), except where a width is given. The [functional record](audit/before/checks.json) gives each assertion. The same 14 of 47 checks failed at 390, 768, 1440 and the zoom proxy.

| ID | Screen | Rule or bug | Severity | Reproduce and observe | Screenshot |
|---|---|---|---|---|---|
| 01 | Labeling, review, queue, list | 33, blind reading | blocks use | Upload a synthetic title and turns that include Adda, or end such a chat. Open both lists and details as a clinician. The name appears 14 times across 8 screens. | blind-upload-label.png, blind-chat-review.png |
| 02 | Upload | 29, 32, stale attestation | blocks use | Preview an example.com address, confirm synthetic text, edit the address, finish editing, save. The first decision still applies. | upload-edited.png |
| 03 | Upload | 32, wrong record | blocks use | Preview text, replace the source and save without a new preview. The previous text is stored. | upload-changed-source.png |
| 04 | Upload | 26, 32, permissions | blocks use | Allow both uses, save, choose Add more and preview a separate upload. Both choices remain checked. | upload-independent.png |
| 05 | Export | 23, 33, provenance | hurts trust | Download research, training and reviewed uploads. All three lack a demo filename marker. The first file contains 25 labels and 15 reviews with zero marked synthetic. Neither NDJSON response documents the line type. | export-research.png |
| 06 | Both consent screens | 33, 34 | hurts trust | Enter Chat as a new Tester and inspect Change consent. Neither screen distinguishes the scripted answers from the study description. | 23-chat-consent.png, 36-chat-consent-change.png |
| 07 | Chat | 10, 38, care exit | hurts trust | Start the chat without a matched phrase. The notice gives a number as text. No direct care action is available. | 24-chat-empty.png |
| 08 | Tables and figures | 04 | polish | Inspect computed numeric styles. Cells opt in, but 34 table or chart roots across the captured states lack tabular figures. The same table may appear in multiple states. | 14-admin-results.png |
| 09 | All screens | axe region | polish | Run axe. The demo notice sits outside any landmark in 41 of 41 states. | 01-login.png |
| 10 | Counts and charts | 23, 33 | hurts trust | Scroll past the top notice. Count sections lack the exact synthetic line. Results lack a period and use a keyed strip for grades. | 14-admin-results.png |
| 11 | Tester role | 31 | hurts trust | Open the conversation and review lists, their detail URLs and the proposal form directly. Two lists suggest retry, two details report missing records and the form waits for submit to explain permission. | 42-tester-detail.png, 43-tester-queue.png, 44-tester-proposal.png |
| 12 | Labeling | 20, 28, 36 | hurts trust | Save two codes for turn 2 and reload. The tags lack an author and put the name in a title attribute. Keyboard script takes 47 presses. | two-labels.png |
| 13 | Agreement | 21 to 24 | hurts trust | Compare a category count and kappa. There are no category panels or interval fields. The results denominator includes singly reviewed conversations. Agreement requires two reviews. | 11-admin-agreement.png |
| 14 | Method | 23, 24, 34 | hurts trust | Look for a single description of selection, labels, pairing and the demo. The route inventory has none. | 02-admin-overview.png |
| 15 | Wide tables | 17 | hurts trust | At 390px scroll down and across agreement. Headings and record labels can leave view. | ../390/11-admin-agreement.png |
| 16 | Form feedback | 29 | hurts trust | Trigger a missing label direction or submit a proposal without both texts. One message appears without a focused summary linked to the error. Login, consent, models, safety and export also lack paired repair text by source inspection. | 07-labeling-error.png, 37-taxonomy-texts-missing.png |
| 17 | Return to work | 20 | polish | Open a record from a list. Return links carry query parameters but do not identify the selected record or restore its position. | 38-conversations-first-page.png |

## Checks and limits

- [Observations](audit/before/measurements.json) include desktop axe rule IDs and incomplete checks, computed color pairs and document overflow. There were 0 critical, 0 serious, 41 moderate and 0 minor violations summed across states. Minimum text contrast was 5.60 to 1. Document overflow was 0 px in all 244 tour captures. No screen reader or intended user took part.
- [Rule IDs](audit/before/rules.csv) are a desk review of captured states and source, grouped by screen. A failure can apply to a shared workflow. A pass applies only to the observed scope. N/A means that the feature is absent, including two-answer comparison, sparklines, autosave and batch selection. Untested includes copy targets, exact line lengths and focus paths that the walk did not verify. The 18 screenshot prompts cover structure, typography, color, context, forms, focus and reflow. Exceptions are in the table. No human reading speed or completeness measure was collected.
- Chromium 156.0.8078.4, Playwright 1.63.0, axe 4.14.0. The installed headless shell was build 1248, not the package default 1243. Chrome confirmed native 200% on the local login and the focus ring on Reset. The saved zoom series uses 720×450 CSS px at scale 2. It approximates reflow. The signed-in Chrome session was left intact. No Chrome password was entered.
- The role walk used isolated synthetic state. The first message took 8 actions, including 6 to reach the composer. The keyboard task median was 236.33 ms for 3 completed trials. The harness excluded setup attempts that rejected local HEAD requests. The 3 cold loads each used 183.123 KB of gzipped scripts and CLS 0.00043195. Pages Lighthouse medians were 100 accessibility and 77 performance. Performance ranged from 59 to 84.
- Unresolved identifiers blocked saving, redaction passed 6 checks, and the saved target labels persisted. Missing review grades triggered errors, a complete review saved, an interrupted scripted response stopped, and the history listed prompt versions 1 and 2. The prompt was left unchanged. The demo cannot exercise server outages, human agreement or medical outcomes.
