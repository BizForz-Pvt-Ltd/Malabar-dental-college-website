# MDC research module — deployment and operations

Implementation spans three existing repositories:

- `Malabar-dental-college-website/research`: public portal; native form; responsive lists and detail pages.
- `Connect_V2/research`: Django models, migrations, public/admin APIs, private storage, audit history and notification outbox.
- `MdcConnect.in/src/Pages/Research`: Research Management inside the existing Connect layout, token authentication and protected routes.

## Deployment configuration

1. Back up the Connect database and review migrations in staging. Apply `python manage.py migrate research`. The new app uses existing organisation/user relationships; it does not modify legacy content tables.
2. Run `python manage.py seed_research --org <existing-MDC-organisation-primary-key> --domain mdcrc.edu.in`. The command is idempotent, adds the four activity categories, six idea categories, three links to existing research pages, and the four configurable cards. It never overwrites existing records or automatically enables a portal. Batches, departments, academic years and college content must be entered by the college; no invented production research works are seeded.
3. In existing Connect platform admin (`/manager/`), a platform superuser verifies the public domain and enables its Research Portal. Assign the new `research.research_*` permissions through existing Django groups/roles, or add per-user Research Access grants to authorised existing users. Per-user grants must match the user’s current organisation. Group permissions are still constrained by the authenticated organisation and the enabled portal. No unauthenticated organisation selector is accepted; admin requests use the authenticated user's organisation.
4. Configure private storage, the existing Connect email backend, notification recipients, batches and file limits before enabling submissions.
5. Deploy the dashboard using the existing deployment process. `/research-management` uses the existing login and layout; its home entry appears only when the backend grants access. `VITE_CONNECT_API_BASE_URL` optionally overrides the current `https://conext.in` default for staging/local development.
6. Deploy `/research` and its subdirectories, `research/config.js`, CSS and JS. Configure the public API base URL in `research/config.js` (default: existing `https://conext.in/api/public/research/`). Configure the API CORS allowlist for the exact HTTPS site origin. Canonicalise `www.mdcrc.edu.in` to `mdcrc.edu.in`, since domain mapping deliberately requires one verified hostname per portal.
7. Route `/research/*` detail URLs to `/research/index.html`. Serve actual CSS/JS assets normally. For Nginx, inside `location /research/`, use `try_files $uri $uri/ /research/index.html;`. Use an exact root rule such as `location = /research { return 308 /research/; }` so the preserved legacy `research.html` cannot take precedence over the new portal. The QR still points to `/research`. A GitHub Pages 404 loader is included for dynamic deep links, but the host returns HTTP 404 for those URLs; proper rewrite hosting is required for correct SEO status codes.
8. Schedule `python manage.py send_research_notifications` every minute under the existing task scheduler, using the same deployed environment. Monitor queue items with `sent_at IS NULL`; items stop automatically retrying after ten attempts. Review the cause before resetting attempts. Database writes are committed before email delivery; retries never create another submission. The outbox provides at-least-once email delivery: an SMTP acceptance followed by a process crash can result in a repeated email, not a repeated research idea.
9. Preview retention with `python manage.py research_retention --org <id>`. Only run with `--apply` after the college has approved its configured retention policy. Schedule the approved policy in operations. Preview abandoned storage objects with `python manage.py research_orphans --org <id>`; `--apply` deletes only objects absent from attachment records and older than 24 hours. Database backups/private storage backups need corresponding retention controls.

### Private file environment

Choose one:

- Persistent private volume: `RESEARCH_PRIVATE_ROOT=/absolute/protected/research-files`. It must be outside `MEDIA_ROOT`, the static website and every web-server document root. Do not configure a web-server alias for it. The setting is empty by default; uploads fail closed until configured.
- Existing S3 infrastructure: `RESEARCH_PRIVATE_STORAGE=research.storage.PrivateResearchS3Storage` and `RESEARCH_PRIVATE_S3_BUCKET=<private-bucket>`. The adapter reuses Connect's django-storages credentials/region. Require S3 Block Public Access, an appropriate bucket policy, encrypted storage and least-privilege IAM. Do not reuse a bucket with a blanket public-read policy. Files are streamed by the API after access checks; storage URLs are deliberately unavailable.

`RESEARCH_CONNECT_URL` defaults to `https://www.mdcconnect.in/research-management` and is used only in department notification emails. SMTP configuration remains the existing Connect email configuration. No secrets belong in the static site or dashboard build.

Keep Django/DRF request limits and reverse-proxy multipart body limits consistent with five files of up to 10 MiB. Set a bounded server upload/body limit (for example 55 MiB) and body-read timeout. The application also validates actual signatures/container structure, image dimensions, sizes, extensions, counts and secure UUID filenames. Run the existing document malware scanner if institutional policy requires one; signature validation is not a malware scanner. Do not serve private files from `MEDIA_URL`.

Use a shared production Django cache for DRF's authenticated submission throttle (5 requests/hour/account) and appropriate reverse-proxy limits. Configure trusted proxy IP forwarding correctly. A honeypot, payload deduplication and client-generated idempotency key complement the throttle. No external form service or QR redirect is used.

## API contract

All paths have trailing slashes. The research idea form and submission API require an active, verified MDC Connect account matching the portal organisation. Other public research pages remain open. Public JSON is tenant-resolved from an exact verified browser Origin or same-origin request hostname; callers cannot supply an organisation ID. Public documents are resolved from their file owner and checked against an enabled portal and published parent so PDF previews/direct navigation work without an Origin header.

Public base `/api/public/research/`:

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `settings/` | Public settings, four card records, safe form configuration. Notification recipients and retention settings are excluded. |
| GET | `policies/`, `resources/`, `activities/`, `achievements/`, `updates/` | Published, active, non-archived content, paginated. |
| GET | `<content-kind>/<slug>/` | Published detail and file descriptors. Drafts and works under disabled/archived categories return 404. |
| GET | `activity-categories/`, `idea-categories/`, `batches/`, `departments/`, `academic-years/` | Active non-archived masters, paginated. |
| GET | `idea-session/` | Existing Connect Token authentication; verifies account status, current portal organisation and active staff/student profile where present, returning the account name/email. |
| POST | `idea-submissions/` | Requires the same verified Connect Token; multipart form with the fields below; returns `{reference, message}` (201 new, 200 safe replay). |
| GET | `files/<uuid>/` | Published content file only; `?download=1` forces download. Never serves an idea attachment. |

The form signs in through Connect’s existing `/custom_users/api/login-connect-df47d265-8086-40ca-500023-2d2Jassy78yo3d/` endpoint, then verifies membership through `idea-session/`. The website does not register accounts or maintain separate passwords. Credentials are posted only to the configured existing backend; access tokens stay in tab-scoped session storage, expire from the portal after one hour and are rechecked on each form visit and submission. They never appear in URLs. An existing Connect token older than the shared Connect token lifetime is rejected by the server.

Submission fields: `idempotency_key` (UUID), `full_name`, `email`, `batch` (current master ID), `age`, `gender`, `idea_category` (current master ID), `other_category` when the selected category has `is_other`, `idea` (30–20,000 characters), `consent=true`, optional repeated `attachments` multipart files, and the empty honeypot `website`. Age and gender can be optional through Portal Settings. The response reference uses the organisation short code plus `RI`, year and a locked monotonic sequence. Historical batches/categories are stored as immutable title snapshots. The submission email must match the authenticated account, and every new idea records its submitting Connect user. Existing historical ideas retain a nullable account association.

Authenticated base `/api/admin/research/`, using existing `Authorization: Token …` or existing CSRF-protected Django sessions:

| Method | Path | Permission |
| --- | --- | --- |
| GET | `settings/`, `overview/` | `view` (submission data additionally requires `submission_view`) |
| PATCH | `settings/` | `settings`; domain, enabled flag and tenant are platform-controlled |
| GET/POST | `<content-kind>/`, `<master-kind>/` | `view` / `create` |
| GET/PATCH/DELETE | `<kind>/<id>/` | `view` / `edit` / `delete`; publishing transitions and changes to already-published content/files require `publish` |
| POST | `content/<id>/files/` | `edit`; multipart repeated `files`, `role=document` or `image` |
| POST | `images/` | `edit` or `settings` plus `view`; multipart `image`; returns a public image URL |
| GET | `idea-submissions/`, `idea-submissions/<id>/` | `submission_view` |
| PATCH | `idea-submissions/<id>/` | `review`; accepts only `status` and `remarks`; original submission is preserved |
| GET | `idea-submissions/export/` | `export`; XLSX with current filters and formula-safe cells |
| GET | `files/<uuid>/` | `attachment`; idea files also require `submission_view` |
| DELETE | `files/<uuid>/` | `edit`; public content files only |
| GET | `qr/png/`, `qr/svg/` | `view`; direct canonical portal URL, large PNG and SVG |

Lists return `{count,next,previous,results}`. `page`, `page_size` (max 100), `search`, `status`, `category_id`, `department_id`, `academic_year_id`, `category` (public slug) are supported where applicable. Submission lists/exports additionally support `batch` and `idea_category` (historical title values), `from` and `to` as ISO dates. Validation returns 400; denied access 401/403; missing or foreign tenant objects 404; throttling 429. Private admin responses/files use `Cache-Control: no-store`.

Content types share a reusable content table (`policies`, `resources`, `activities`, `achievements`, `updates`); masters share a typed master table. The internal `media` content kind tracks public portal image uploads without appearing in resource listings. Distinct typed serializers, tenant/kind-scoped slug constraints, protected master foreign keys, per-tenant indexes, attachment owner constraints, status audit records and the notification outbox supply the separate business capabilities without duplicating models for every content type.

Allowed access grant names: `view`, `create`, `edit`, `delete`, `publish`, `settings`, `submission_view`, `review`, `export`, `attachment`. Platform superusers still operate within their current authenticated organisation for API calls. Platform setup uses the existing admin. No separate login is created.

## Admin quick guide

1. Open **Research Management** on the existing Connect home screen.
2. In **Master Settings**, create college batches, departments and academic years; enable and order them. Manage idea categories there; mark the Others entry to request an additional category description.
3. Use **Research Activities → Activity Categories** to add or disable categories. Existing works must be reassigned before a category can be archived or deleted. In **Research Works**, enter the work, choose its category and optional metadata, save a draft, upload files and publish.
4. In **Research Policies**, save a draft, upload the PDF, preview it and publish. To replace it safely, upload the new PDF, check it, then remove the old one. The portal URL and QR remain unchanged.
5. Resources support a content page, internal path, external HTTPS link, PDF or downloadable file. File resources require a document before publishing.
6. Add achievements and updates similarly. They appear only after publication. Empty or disabled landing sections disappear automatically.
7. In **Portal Settings**, change the banner, introduction, card titles/descriptions/icons/order/visibility, form instructions, submission availability, file settings and comma-separated notification recipients. Upload images directly or use HTTPS image URLs. Save settings and check the website.
8. In **Idea Submissions**, search/filter, open a submission, preview/download private attachments and save status/remarks. History records the reviewer, time, previous status and new status. Approving an idea never publishes it. Excel export uses the active filters and requires export permission.
9. On **Overview**, preview/download the permanent QR. Verify `https://mdcrc.edu.in/research` in production and scan with actual Android and iOS devices before printing.

## Verification and release checks

Run isolated backend regression tests from Connect_V2:

```sh
venv/bin/python research/run_tests.py
```

The runner starts and destroys a new PostgreSQL cluster in a private temporary directory, with Unix-socket-only access. It never loads deployment settings or `.env`. Tests use real Connect identity models and an isolated schema, local email storage and private temporary file storage. The legacy registry has FileFields with `max_length=None`; the test schema alone uses unbounded `varchar` for those fields. Existing production tables/models are untouched. Full-repository migrations are not rehearsed by this isolated sync-schema test; run the migration plan against a staging clone before release.

For a temporary browser preview using actual APIs and disposable records:

```sh
venv/bin/python research/run_tests.py --preview
```

Open `http://127.0.0.1:8777/research`. Ctrl-C stops the server and deletes the cluster. For the dashboard, run Vite with `VITE_CONNECT_API_BASE_URL=http://127.0.0.1:8777` on port 5198. The browser acceptance script uses only the fixed, non-deployment preview token. Preview settings and data are never imported by production settings.

The production integration merges the latest `gh-pages` into `main`. Existing production HTML is preserved outside the Research menu items; `scripts/research-navigation.py` replaces only those menu subtrees. The portal shells are rebuilt from the production research page header and footer. The existing research pages and resource URLs remain intact.

Before production acceptance: apply migrations on a staging clone, check the existing role/login/organisation-switch flows, configure private storage and its bucket/volume access policy, schedule and verify email delivery to actual approved recipients, test CORS and deep-link status codes on the production host, reconcile the newer live header, and physically scan the final QR on Android/iOS. These operational checks cannot be inferred from local tests.

Browser acceptance source: `tests/research.browser.mjs` in the website repository. With both disposable servers running, set `PLAYWRIGHT_MODULE` to a local Playwright ESM module if it is not installed in the test environment. It uses installed Chrome, real backend calls and disposable fixtures; no production APIs are intercepted or modified.

Local test results and release limitations are recorded in `docs/RESEARCH_TEST_RESULTS.md` in the website repository.

## MDC Connect-only idea submission

This access rule supersedes the original anonymous submission requirement. Deploy migration `research/0002_submission_submitted_by.py` with the updated backend before publishing the frontend gate. The existing CORS allowlist must permit the college website origin for both the shared Connect login endpoint and the research APIs. Anonymous requests to `idea-session/` and `idea-submissions/` return 401; verified accounts from another organisation or inactive/unverified profiles return 403. Regular eligible MDC members can submit without Research Management administrative grants. A client-provided organisation ID cannot grant access.

The local preview includes the disposable account `research-preview@example.invalid` with password `ResearchPreview123!` for reviewing this login flow. These are fixture credentials only, never production credentials. The preview now includes the real shared Connect login handler. Text drafts are stored within the current browser tab and restored only for the same verified email; file attachments must be reselected after reauthentication. Signing out clears the portal’s token. It does not log the user out of a separate Connect browser session.

The submission membership guard additionally requires the verified portal organisation’s short code to equal `MDC`. Registering another organisation’s portal does not permit its users to submit through this module. Organisation IDs are still resolved server-side.

## GitHub Pages release branch

The production repository is `BizForz-Pvt-Ltd/Malabar-dental-college-website`; GitHub Pages publishes the root of `gh-pages`, not `main`. PR #143 integrates the Research module from `main` into `gh-pages`. Conflict resolution preserves the complete current production versions of existing pages and changes only Research menu items. Validate with `python3 tests/test_research_navigation.py` and rebuild portal shells with `python3 scripts/build-research-shell.py`.

At integration verification, both `https://app.conext.in/api/public/research/settings/` and `https://conext.in/api/public/research/settings/` returned 404. The backend must be deployed, migrated and configured before the portal is enabled in production. A clean Git merge alone does not establish live login or submission functionality.

## Research service activation

The active Connect backend is `https://conext.in`. Its Research code and migrations were already installed, but the MDC portal had not been initialized. The separate legacy host `app.conext.in` does not serve the Research module. The portal frontend now uses `https://conext.in/api/public/research/`, including the existing Connect login endpoint on that same backend.

Activation backed up the Research tables and environment, initialized the MDC tenant with the four activity categories and three existing research resource links, imported 61 current non-alumni batch labels from Connect, configured private file storage outside the web root and scheduled the notification outbox. Existing college content and accounts were preserved. Password authentication, MDC membership, authenticated submission with a private PDF, account ownership, acknowledgement queue and rejection of guests/other organisations were verified in a rolled-back database transaction. Temporary files were removed and no verification emails were sent.
