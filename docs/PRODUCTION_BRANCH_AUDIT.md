# Production website and branch audit — 30 December 2026

The user reported that the overall website looked older after the Research rollout. The audit compared every remote branch, the previous production tree, the deployed commit, and the actual HTTP responses from the custom domain.

## Branch and content findings

- Latest `afsal`: `75db238` (11 November 2026).
- Previous production `gh-pages`: `beb9305`, a merge of that `afsal` work. Their complete Git trees are identical.
- Research integration: `39b0366`, present in both `main` and `gh-pages`.
- No commits from `afsal`, `sinan`, `pranamika` or `updates` were missing from `main`. The only unmatched commit on the archived `revert-1-updates` branch is an old 2023 revert; it is not a newer feature release.
- All 181 existing HTML pages checked against `afsal` retained their original content outside the intended Research menu replacement. The 404 page additionally contains the Research deep-link loader. No content pages or images were removed; the only deleted pre-existing non-module file was `.DS_Store`.
- Ten live files, including the homepage, About Us, CEO, research resources, Research Portal and shared stylesheet, matched the deployed Git files byte for byte. Normal homepage requests, `/index.html`, `www` redirects and cache-busted URLs all served the current version.

## Actual rendering failures

A fresh browser session found:

1. Events, gallery, notifications and newsletter requests used insecure `http://app.conext.in` URLs. HTTPS pages blocked the active requests as mixed content.
2. Two competing testimonial scripts were present. One incorrectly fetched the authenticated submission endpoint to read public testimonials, causing HTTP 401. The other treated a wrapped JSON response as an array and referenced an undefined `testimonials` variable.
3. The new Research APIs independently returned HTTP 404 because that backend module was not yet deployed. This remains a separate backend deployment task.

## Targeted repair

- Switch the affected legacy API and image URLs to HTTPS without changing their paths.
- Replace both competing testimonial loaders with a single public-read loader that handles the published response envelope, rating and `picture_url` fields.
- Build testimonial text with DOM text nodes, preserving the existing card classes and design.
- Show an empty notice state when the API returns no notifications.

Before publishing, a browser run against the real public APIs verified eight gallery cards, the published testimonial, successful event/notification requests, zero JavaScript errors and zero mixed-content failures. The homepage markup outside scripts and HTTPS URL corrections was checked to remain unchanged. Mobile layout was checked at 390px without horizontal overflow. No public forms were submitted.

Verification source: `tests/homepage-live-loading.browser.mjs`. Install Playwright separately or set `PLAYWRIGHT_MODULE` to an existing ESM module, and run from the repository root. The test intercepts only the homepage and new local script; all content API responses come from the real public backend.

## Research service activation

The active Connect backend is `https://conext.in`. Its Research code and migrations were already installed, but the MDC portal had not been initialized. The separate legacy host `app.conext.in` does not serve the Research module. The portal frontend now uses `https://conext.in/api/public/research/`, including the existing Connect login endpoint on that same backend.

Activation backed up the Research tables and environment, initialized the MDC tenant with the four activity categories and three existing research resource links, imported 61 current non-alumni batch labels from Connect, configured private file storage outside the web root and scheduled the notification outbox. Existing college content and accounts were preserved. Password authentication, MDC membership, authenticated submission with a private PDF, account ownership, acknowledgement queue and rejection of guests/other organisations were verified in a rolled-back database transaction. Temporary files were removed and no verification emails were sent.

## Follow-up: incorrect developer testimonial

The restored public feed exposed `TESTIMONIAL-MDC-DE8124`, an existing November 2025 staff-authored record with a developer designation and student wording. Treating the API's verified flag as sufficient content review was incorrect. On 30 December the specific record was backed up privately on the production backend and unpublished (`is_verified=False`), preserving the original record. No replacement student testimonial was invented. The homepage now hides this section when no published records are available or its API fails.

GitHub repository activity was checked in addition to local branch history: `main` was created on 30 December 2026 at `c40ba1f`, from the local March 2024 `updates` checkout plus the Research changes. It was not a pre-existing newer release in this repository. The subsequent merge `39b0366` includes the November 2026 production tree. GitHub Pages is configured for `/` on `gh-pages`. Latest afsal changes include the CEO revision (`75db238`), department HOD functionality (`2b16782`), R&D posters (`d5ce48f`), and Mandasmitham content (`1ac6cf2`); each is an ancestor of the current deployment. This establishes preservation of those committed updates, but does not identify a newer design outside this repository or in unpushed work.

GitHub Pages build history also confirms that `c40ba1f` was built at 11:26 UTC before the previous production commit `beb9305` was rebuilt at 11:28 UTC and the reconciled commit `39b0366` at 17:46 UTC. The first Research deployment therefore did use the stale 2024 baseline. That initial deployment error must be distinguished from the later corrected release; preserving afsal in the final merge does not mean the initial deployment was correct.

## Exact Research URL regression

A reported visit to `https://mdcrc.edu.in/research` confirmed an additional routing bug: GitHub Pages serves the existing `research.html` file for that extensionless path instead of redirecting to `research/index.html`. The deployed portal was available at `/research/`, but navigation linked to `/research`, exposing the old research overview. Production menu links, generated portal shells and portal return links now use `/research/`. A head script in the preserved legacy file redirects only the exact `/research` path, retaining query/hash; the historical overview initially remained available explicitly at `/research.html` (the subsequent full audit also redirects that alias to the portal). The legacy page content is preserved. `tests/research-entry.browser.mjs` verifies the exact reported URL reaches the new portal and guests see the MDC Connect login gate.
