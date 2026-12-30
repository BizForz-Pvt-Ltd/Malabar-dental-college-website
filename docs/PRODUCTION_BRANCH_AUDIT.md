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
