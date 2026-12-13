# Screenshot evidence

GitHub returned HTTP 408 for the full PNG set and again for a 4 MB batch. The review includes WebP previews of the upper part of each screen and a SHA-256 inventory of each local PNG. Contact sheets read from left to right in filename order. The baseline overview sheets cover tour states 01 through 39. The local full-page captures retain their original resolution, including the 200% reflow proxy. See the task handoff for the full set.

The application code in each measured local commit and its review counterpart is identical. Documentation and image packaging differ. The CSV uses the review commit for the corresponding source.

## Local evidence

The original frontend clone contains the PNGs at the paths listed in each captures.csv. The same filenames are used under 390, 768, 1440 and zoom-200-proxy. Screens that require a narrow layout appear only at applicable widths. The original tour also has 320 and 1024. In the workspace, `combined/var/screenshots` has the 248-image 320, 390, 1024 and 1440 retest. The composite tour also captured the four target layouts. The before inventory includes four additional A8 captures from the token control, as specified in metrics.csv.

| View | Local files inside after/combined at each width |
|---|---|
| Turn notes | `49-annotated-conversation.png` and `50-annotated-review.png` |
| Category frequencies and kappa | `56-failure-map.png` |
| Method diagram | `55-method.png` |
| Consent and a reply | `23-chat-consent.png` and `25-chat.png` |
| Upload check | `47-upload-redacted.png` |
| Export | `15-admin-export.png` and `33-export-created.png` |

[Before observations](before/measurements.json) · [After observations](after/combined/measurements.json) · [Keyboard trials](after/combined/trials.json) · [Route walk](after/combined/routes.csv) · [Screen comparison](../screen-comparison.csv)

The local workspace retains the original test scripts in the sibling tooling directory. The baseline tour, labeling, flow, role and final keyboard scripts are measure.mjs, tasks.mjs, flows.mjs, routes.mjs and annotated-tasks.mjs. Measurements used Node 22.23.4, axe-core 4.14.0, Playwright 1.63.0 and the installed Chromium headless shell 156.0.8078.4. Independent branches overlap. Filenames alone do not identify commits. See [commits.csv](../commits.csv) and the measurements file in each folder. Run the project tour in an isolated checkout. The scripts overwrite their named output directories.

Observation scope differs across branches. A delayed local navigation required a second contrast run on provenance. A timed-out screen capture on tables was repeated. The tables-only narrow scroll state has no independent desktop axe result. It is covered at 768 in the composite. Early branch runs retained in the log may point to the current version of a screen file. Earlier observations in affected folders are archived by revision. The display threshold for agreement is a proposal awaiting research review.
