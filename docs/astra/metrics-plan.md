# Measurement plan | 11 December 2026

Freeze this plan before measuring. Compare the static build of each named revision with its base on the same machine. The role called Tester represents the patient. All input is synthetic. Results describe software and scripted tasks only. No user study or clinical inference.

## Protocol

Use the repository's Playwright Chromium test binary with disposable contexts for automated tests. Use only the requested connected Chrome profile for interactive checks, without entering credentials. Keep its existing storage intact. Check the anonymous Pages entry and deployment. Compare the same routes on Pages and the local export using disposable test contexts and synthetic state where possible. Record any missing comparisons. Never change remote data. Test the server separately with the local mock provider.

Use one example per dynamic route, each role's landing screen, each reachable route and denied routes. Include both consent screens and the existing demo tour's error, focus, unsaved, streaming, stopped, saved and pagination states. Capture full-page PNGs at 390×844, 768×1024, 1440×900 and 200% zoom. Also check 320 and 1024. Distinguish native zoom from a 720×450 viewport at device scale 2 that approximates 1440×900 at 200%. Record actual zoom only when confirmed. Exclude account details and browser chrome. Check keyboard focus, narrow overflow and the 18 screenshot questions in design-research §5.

## Endpoints and direction

| Metric | Method | Desired direction |
|---|---|---|
| axe_critical, axe_serious, axe_moderate, axe_minor | Run axe-core on the rendered document at desktop width. Count distinct violated rule IDs per impact per screen. Keep incomplete checks apart. | Lower, target 0 each |
| min_text_contrast | Use visible text and field computed colors over composited ancestor backgrounds, WCAG sRGB. Use the least ratio observed per screen. Check tokens and the 3:1 boundary minimum separately. | At least 4.5:1 without rounding up, higher minimum preferred |
| rules_pass, rules_fail, rules_na | Classify rules 01 to 38 for each screen against DOM, screenshots, source and task checks. List rule IDs. Mark absent components N/A. A partial pass is a fail. Leave untested items unscored and identify them. | More pass and fewer fail at fixed scope. N/A has no direction |
| label_keys, label_ms | New synthetic clinician, loaded conversation 4, no prefocus. Select turn 2 and save A3 under and B1 under-trusted, severity 2, no rationale. Count each keyboard press including activation, arrows and Tab. Use the skip link where available. Time from first key to second confirmed save. Check both after reload. Median of three successful repetitions, record failures separately. No artificial typing delay. | Fewer keys and fewer milliseconds with identical saved data. Time includes automation overhead |
| chat_steps | From anonymous landing count one action per field filled, choice or activation through Send and the first scripted response. Keep default training choice off. Also report actions to the composer. | Fewer with explicit research consent preserved |
| lighthouse_accessibility, lighthouse_performance | Pages root, Lighthouse default mobile cold navigation. Median of three successful runs on a 0 to 100 scale, or record available runs and errors. Only compare like deployments. | Higher |
| js_gzip_kb, cls | Cold root to settled login. Sum gzip level 9 bytes of unique fetched JS responses divided by 1000. No source maps. Observe layout-shift entries without recent input and take the largest session sum (1 s gap, 5 s cap). Wait at least 1 s after login renders. Median of three navigations. | Lower for both |
| overflow_px, tabular_missing, synthetic_missing | Measure document scroll width minus viewport width, tables and plots without tabular numerals, and count or chart regions without “Synthetic demo data”. Check desktop and narrow layouts. | Lower, target 0 |
| blind_leaks, flow_failures | Synthetic branded upload and ended chat in blind views. Exercise upload, redaction, review, labels, consent, chat interruption, agreement, export and read-only prompt history. Count visible leaks and failed assertions by task. | Lower, target 0 |
| turn_notes, map_categories, interval_fields, method_words, export_schemas | Count correctly attributed notes attached to selected turns, matched category panels with n and shared scale, interval fields supplied by the backend, visible method words, and download routes that document the record. | All selected turns, all categories, explicit interval or reason, at most 450 words at an assumed 150 words/minute, both routes |

Store observations in metrics.csv with the measured commit, screen and method. Failure to measure has no numerical value. Distinguish an absent feature from a zero-duration task. No causal or usability claim follows from a scripted elapsed time. Keep measurements on distinct branches separate.
