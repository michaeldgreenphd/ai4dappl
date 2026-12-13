# Real Answer AI · 11 December 2026

**Synthetic demo data.** The combined local build passed 47/47 functional checks at each of four layouts, up from 33/47. The two-label script used 29 keys, down from 47. No patients or clinicians took part. No PR was merged and Pages remains at [48bf976](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48777835005).

[Audit](docs/astra/01-audit.md) · [Plan](docs/astra/02-plan.md) · [Measurements](docs/astra/metrics.csv) · [Commit map](docs/astra/commits.csv) · [Protocol](docs/astra/metrics-plan.md) · [Screens](docs/astra/audit/README.md)

## Matched comparison

Before `6dbe63d` has the application source of `48bf976`. After `afe986a` is a local rehearsal of all frontend changes in the sibling checkout `combined`. The 41 original states are the comparison set. The [63-state run](docs/astra/audit/after/combined/measurements.json) includes 22 new states.

| Measure | Before | After |
|---|---:|---:|
| axe rule violations, critical / serious / moderate / minor | 0 / 0 / 41 / 0 | 0 / 0 / 0 / 0 |
| Minimum text contrast | 5.60∶1 | 5.60∶1 |
| Rule judgments, pass / fail / N/A / untested | 674 / 141 / 641 / 102 | 780 / 35 / 639 / 104 |
| Document overflow, max px / roots missing tabular digits | 0 / 34 | 0 / 0 |
| Count workflows without the exact synthetic line in main | 30/30 | 1/30 |
| First-load JS, KB gzip / CLS | 183.123 / 0.00043195 | 184.748 / 0.00043195 |
| Two labels, keys / median scripted ms | 47 / 236.33 | 29 / 197.73 |
| Actions to composer / through first reply | 6 / 8 | 6 / 8 |
| Failed upload / blind / export checks | 3 / 8 / 3 | 0 / 0 / 0 |
| Failed redaction / Safety / end-chat checks | 0 / 0 / 0 | 0 / 0 / 0 |
| Visible assistant names in blind views / ambiguous refusals | 14 / 5 | 0 / 0 |
| Scripted disclosures / attributed notes | 0 / 0 | 2 / 2 |
| Category panels / Method pages | 0 / 0 | 20 / 1 |
| Local route-role checks | 54 | 57 |

The JS increase of 1.625 KB includes masking, navigation and validation. CLS was unchanged. Scripted times include automation overhead. The annotations draft alone took 149.51 ms at `63b4077`. Each timing used three successful runs. The one missing marker is the empty upload form before a count exists. The new reset state also has no count. The screen check cannot establish the placement of every disclosure.

## Other measurements

| Measure | Before | After |
|---|---|---|
| Pages Lighthouse accessibility / performance | `48bf976` 100 / 77 | No deployment |
| Local and Pages route matches | `6dbe63d` 54/54 | No updated deployment |
| Method words, staff / Tester | No page | `db00068` 429 / 387 |
| Agreement bounds / documented download routes | `be17105` 0 / 0 | `3a085ff` 2 / `95f5567` 2 |
| Per-panel seed filter | `5c4e3c2` 0/20 | `5e631a6` 20/20 |
| Validated lines across overlapping downloads | Unmeasured | `ede1e19` 36/36 |
| Correct rule-match unit / disclosure on discard | `6dbe63d` 0 / 0 | `47b10a0` 1 / 1 |
| Disclosure beside Save | `6dbe63d` 0 | `98a4434` 1 |
| Focused summaries / field links | `32fb2f0` 0/9 and 0/12 | `f4df99b` 9/9 and 12/12 |
| Return focus, list / saved queue | Unmeasured | `b095a4e` 5/5 and 5/5 |
| Visible headers at 320 / 390 / 768 / zoom proxy | `32fb2f0` 0 / 0 / 2 / 0 | `245ff8c` 2 / 2 / 2 / 2 |
| Scroll to center A8, px in same order | `32fb2f0` 773 / 677 / 393 / 712 | `245ff8c` 1157 / 837 / 393 / 776 |

## Drafts

All 17 findings have candidate fixes. All 17 remain open on the deployed site. The [rule sheet](docs/astra/audit/after/combined/rules.csv) retains 35 failed judgments on the original states, including incomplete coverage of returns, form errors, service and permission states, final checks and wording. See [limits](docs/design-pass.md#astra-review). Each implementation PR is a draft. GitHub reported #13 and #16 mergeable after refresh on #9. Earlier revisions stay local. The final column counts GitHub discussion and review entries. No Codex findings or disagreements were returned.

| Draft | Rows | Base | Head | CI | Entries |
|---|---|---|---|---|---:|
| [Tokens #6](https://github.com/michaeldgreenphd/ai4dappl/pull/6) | 08, 09 | main | `1e8c0cb` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48899463086) | 0 |
| [Blind demo #7](https://github.com/michaeldgreenphd/ai4dappl/pull/7) | 01, 11 | tokens | `4bdf05a` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48900062321) | 0 |
| [Upload #8](https://github.com/michaeldgreenphd/ai4dappl/pull/8) | 02–04 | tokens | `d833cef` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48903522309) | 0 |
| [Provenance #9](https://github.com/michaeldgreenphd/ai4dappl/pull/9) | 05, 10 | tokens | `15ac8b1` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48903923542) | 0 |
| [Patient chat #10](https://github.com/michaeldgreenphd/ai4dappl/pull/10) | 06, 07 | tokens | `00e7d37` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48901584999) | 0 |
| [Annotations #11](https://github.com/michaeldgreenphd/ai4dappl/pull/11) | 12 | tokens | `f786da4` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48901607678) | 0 |
| [Method #12](https://github.com/michaeldgreenphd/ai4dappl/pull/12) | 14 | tokens | `650dba1` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48901794423) | 0 |
| [Failure map #13](https://github.com/michaeldgreenphd/ai4dappl/pull/13) | 13 | provenance | `c3ad4f2` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48905023069) | 0 |
| [Validation #14](https://github.com/michaeldgreenphd/ai4dappl/pull/14) | 16 | tokens | `9843fce` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48902323359) | 0 |
| [Queue #15](https://github.com/michaeldgreenphd/ai4dappl/pull/15) | 17 | tokens | `6d1efee` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48902571074) | 0 |
| [Export #16](https://github.com/michaeldgreenphd/ai4dappl/pull/16) | 05 | provenance | `8655790` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48904951210) | 0 |
| [Table context #17](https://github.com/michaeldgreenphd/ai4dappl/pull/17) | 15 | tokens | `050dda2` | [passed](https://github.com/michaeldgreenphd/ai4dappl/actions/runs/48903152349) | 0 |
| [Agreement API #5](https://github.com/michaeldgreenphd/ai4dappl-backend/pull/5) | 13 | main | `3a085ff` | [passed](https://github.com/michaeldgreenphd/ai4dappl-backend/actions/runs/48900222142) | 0 |
| [Export API #6](https://github.com/michaeldgreenphd/ai4dappl-backend/pull/6) | 05 | agreement | `95f5567` | [passed](https://github.com/michaeldgreenphd/ai4dappl-backend/actions/runs/48901480809) | 0 |

## Verification and decisions

- The composite passed lint, type check, scan, static demo and test-environment full builds, 246 unit and 7 Playwright integration tests. The backend passed 358 tests. The replays used the mock provider. No model calls, keys, deployment, settings, taxonomy, Adda prompt or guard changes.
- Native Chrome showed the requested primary Gmail account. The Chrome profile settings email was inaccessible. The Chrome connection later dropped. I used GitHub’s connector to inspect CI and review history. No other Chrome profile was used. Native 200% was checked on login only. The saved zoom series uses a 720×450 viewport at 2× scale. No screen reader or human reading time was measured.
- The full 1,220 PNGs are local under `docs/astra/audit`. GitHub timed out on PNG transfers. Drafts carry indexes, checksums and selected previews. Full-page captures can show sticky content at the captured scroll position.
- Rules 07 and 08 preserve separately labeled semantic colors alongside teal. The bundled OFL Source Sans 3 meets the one-face requirement. Blind review shows “You” for the current reviewer only. Reviewers cannot see another person's work. The file marker is lost if a download is renamed.
- **Research decision.** Should the study use pointwise delta-method 95% intervals and withhold them below five uses or non-uses per reviewer position? Six synthetic pairs support no displayed interval under that proposal. Repeated reviewers and multiple comparisons are unadjusted. The assumed 150 words per minute is a planning target.
- **Next.** Reconcile sibling edits against the tested composite, especially the shared tour, forms and CSV. Use the export client generated from both API drafts. Repeat native zoom, keyboard and screen-reader checks, review remaining rule failures and rerun Lighthouse after an authorized deployment. No branch requires more than two open ancestors.
