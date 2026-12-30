# Research module verification — 30 December 2026

Current production acceptance is recorded in [LIVE_WEBSITE_AUDIT.md](LIVE_WEBSITE_AUDIT.md). Earlier sections below are chronological verification records; the initial deployment blockers were subsequently resolved.

## Passed locally

- **31 backend regression tests**, using the existing Django identity/organisation models and a disposable PostgreSQL cluster: tenant isolation, unauthenticated/ungranted access, Django group permissions, published-content permissions, dynamic masters, slug uniqueness, hidden drafts/disabled categories, immutable submission snapshots, consent/Others/closure validation, idempotent retries, payload deduplication, globally unique reference collision recovery, private attachment access and spoofed-file rejection, protected category removal, review history, formula-safe filtered XLSX export, HTML/URL sanitisation, settings validation, image upload, PDF upload/publish/replacement, email queue retry, idempotent seed, rate limiting and PNG/SVG generation.
- Django system check: **no issues**.
- `makemigrations research --check --dry-run`: **no model changes detected**.
- Connect dashboard production Vite build: **passed**. Existing application bundle-size, browser-data-age and mixed-import warnings remain.
- ESLint on the new Research Management component: **passed**.
- Public JavaScript and browser test source syntax checks: **passed**.
- Browser acceptance using installed desktop Chrome and actual disposable APIs: four portal cards; desktop and 390px mobile layouts; no mobile horizontal overflow; conditional Others field; native submission with PDF attachment and success reference; activity deep link; Connect review and status history; policy draft creation, PDF upload, publication and public detail/document links; portal banner image upload and saved public settings. **No browser page errors**.
- Static navigation inspection: **363 Research links** initially pointed directly to `/research` (subsequently corrected to `/research/`); none of their owning menu items contains a dropdown. Original legacy page bodies and URLs remain in place.

The browser acceptance script is `tests/research.browser.mjs`. It requires the disposable backend preview on port 8777 and the Connect Vite application on port 5198, with the documented local API override. Its fixed token belongs only to the temporary preview database. Screenshots in `research-previews/` contain disposable test records, not production submissions.

## Production acceptance remains open

No production database migration, website deployment, email delivery to real recipients, storage ACL verification or physical Android/iOS QR scan was performed. Full-repository migration rehearsal and existing application regression checks need the staging deployment environment. The live website header is newer than this local static checkout and must be reconciled during deployment. The production Research URL was unavailable when reviewed; downloadable QR previews point to the canonical URL but must be tested after it is deployed.

The isolated backend suite synchronises its own schema and accounts for a legacy `FileField(max_length=None)` definition only inside the test schema. It does not apply unrelated existing app migrations or load the production `.env`.

## Dashboard visual refresh

The Research Management workspace now uses a light canvas, navy navigation, semantic status badges, four primary metrics and a separate review summary. Management tables use section-specific columns. The existing Connect header receives styling scoped to the research route. Read-only browser checks passed for all content sections, portal settings, master settings and the draft editor at 1440, 1024, 768 and 390px, with no horizontal page overflow or browser errors. The scoped component ESLint check and production build passed. No review records were changed during these checks. Updated desktop and mobile screenshots are in `research-previews/connect.png` and `research-previews/connect-mobile.png`.

## MDC Connect membership restriction

The updated suite passes **39 backend regression tests**. Added cases cover anonymous session/submission denial, regular MDC member access without admin grants, other-organisation denial, expired/revoked tokens, inactive/unverified accounts and profiles, email impersonation prevention, and authentication through the existing Connect login handler. New submissions record the submitting Connect account.

A read-only browser check verified the login gate, wrong-password errors, real Connect password login, verified form display, read-only account email, server revalidation on reload, same-account draft restoration, sign-out, and a 390px mobile layout without horizontal overflow or browser errors. No research ideas were submitted during this browser check. The running local preview database and private files were backed up and restored during the API restart.

Release verification adds a 40th backend case: another organisation is rejected even when using its own registered portal. This enforces the explicit MDC-only submission requirement.

## Production branch conflict resolution

Resolved the `main` / `gh-pages` conflicts for PR #143 in the BizForz production repository. Verified exact preservation outside Research navigation for 181 production pages; all replaced menu subtrees are under 1 KB. Three navigation regression tests and JavaScript module syntax checks pass. All seven Research shells rebuild against the current production header/footer. Live research API endpoints still returned HTTP 404 during this check, so live submission/login verification remains blocked on backend deployment.

## Research service activation

The active Connect backend is `https://conext.in`. Its Research code and migrations were already installed, but the MDC portal had not been initialized. The separate legacy host `app.conext.in` does not serve the Research module. The portal frontend now uses `https://conext.in/api/public/research/`, including the existing Connect login endpoint on that same backend.

Activation backed up the Research tables and environment, initialized the MDC tenant with the four activity categories and three existing research resource links, imported 61 current non-alumni batch labels from Connect, configured private file storage outside the web root and scheduled the notification outbox. Existing college content and accounts were preserved. Password authentication, MDC membership, authenticated submission with a private PDF, account ownership, acknowledgement queue and rejection of guests/other organisations were verified in a rolled-back database transaction. Temporary files were removed and no verification emails were sent.
