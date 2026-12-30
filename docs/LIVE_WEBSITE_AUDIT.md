# Live website release audit — 30 December 2026

## Deployment and latest content

The initial audit checked all **213 tracked HTML files** and **30 tracked CSS/JavaScript files** against actual responses from `https://mdcrc.edu.in`. Every file returned HTTP 200 and matched the checked-in production source byte for byte. A base-aware link inventory additionally checked ten extensionless/other local page targets. This verifies deployed versions; it does not imply every historical template is a current college page.

The current release contains the latest functional work on `afsal`, `sinan`, `pranamika` and `updates`, including department HODs, R&D posters, Mandasmitham, leadership and institutional documents. The newly discovered `Suhad` commit `cc86d34` adds only two blank lines; it contains no missing functional or visual update. The archived `revert-1-updates` branch is a 2023 revert, not a newer release. `main` and production `gh-pages` are kept at the same release commit.

## Runtime audit and repairs

Chrome visited **73 unique desktop navigation and Research routes** using real public APIs. All navigation targets returned HTTP 200. The initial pass identified 23 routes with existing JavaScript errors and one missing preload image. Repairs:

- Remove 31 unused carousel initializers that ran before jQuery and targeted a carousel absent from those pages.
- Supply the existing theme's default configuration when newer institutional pages omit their inline page-builder settings.
- Load the gallery lightbox after jQuery.
- Remove a preload request for a nonexistent Quform close image.
- Fix the homepage footer Academic Calendar link to the existing published PDF and repair the vice-chairperson's LinkedIn URL.
- Disable the broken Institutional Distinctiveness document link, preserving its label and indicating that the document is unavailable. The repository has no replacement document; none was invented.
- Route `/research` and `/research.html` to `/research/`, preserving query/hash. Historical homepage aliases `homepage-2` and `index94a594a5` route to `/`.
- Preserve the previously unpublished developer testimonial and hidden empty testimonial section.

The repaired desktop pass reported **zero JavaScript errors, failed resource responses, failed navigation targets or horizontal overflow** across those 73 routes. `tests/website-live-audit.browser.mjs` repeats the navigation audit. Set `PLAYWRIGHT_MODULE` if Playwright is installed outside this repository. `LOCAL_WEBSITE_AUDIT=1` previews changed local source; omit it for an entirely live run.

## Live Research APIs and access

All eleven public settings/content/master endpoints returned HTTP 200 with the correct college CORS origin. Published resource count: three; activity categories: four; idea categories: six; batches: 61. Policies, works, achievements, updates and academic years currently have no published records. Empty lists are legitimate; they are not reconstructed from old pages.

The shared Connect login endpoint passed a production application/database check inside a rolled-back transaction using a temporary verified MDC account. The real password authentication, token authentication, organisation guard, validation, storage, outbox and audit code were executed:

| Check | Result |
| --- | --- |
| Correct existing Connect password login / verified MDC session | 200 / 200 |
| Incorrect password | 400 |
| Anonymous session / idea submission | 401 / 401 |
| Submission with private PDF | 201 |
| Repeating the same submission | 200, same submission |
| Submitted-by account and organisation | Correct |
| Email impersonation | 400 |
| Other-organisation session / submission | 403 / 403 |
| Unverified / inactive / expired account token | 403 / 401 / 401 |
| Public attempt to download idea attachment | 404 |
| Submission audit and acknowledgement outbox | Created in transaction |
| Cleanup | Transaction rolled back; temporary file removed |

No real user account was impersonated. No test email was sent. No test submission, account, token or notification was retained. The successful password/submission check executes deployed views against the production database within the rollback transaction; it is not a claimed successful browser login as a real college member. Live Chrome separately checks the portal, anonymous login gate and API responses.

## Remaining historical links

The full repository retains older, unlinked theme/demo pages. Their original links to `apply-to-kingster.html`, `give-to-kingster.html`, `director.html`, `ncc-nss.html` and `newsletters.html` have no target in the repository. These are not destinations in the current 73-route primary navigation. No college content or archival page was deleted to conceal those files. Dynamic Research detail URLs on GitHub Pages retain the documented HTTP-404 fallback limitation, although the application can render them; proper HTTP rewrites require different hosting.

## Login error follow-up

The shared Connect password endpoint returns the same generic credential error for an unknown email and an incorrect password. The portal now presents a readable credential-check message instead of the raw DRF `non_field_errors` key, offers the existing Connect password-recovery link, and distinguishes a connection failure. Passwords are still cleared after failed authentication; the form remains protected and retry remains available. No account is created or access requirement relaxed. Portal JavaScript is now versioned by its content hash in generated shells so clients receive the updated UI. `tests/research-login-errors.browser.mjs` checks a real invalid-credential response, recovery link, protected form, retry state and mobile layout without sending recovery email.
