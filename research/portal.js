const root = document.querySelector("#research-app");
const apiBase = window.MDC_RESEARCH_API;
const esc = (v = "") =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const api = async (path, options = {}) => {
  const response = await fetch(apiBase + path, options);
  const data = await response.json();
  if (!response.ok) throw data;
  return data;
};
const memberSessionKey = "mdcResearchConnectSession";
const memberDraftKey = "mdcResearchIdeaDraft";
let memberSession = null;
function clearMemberSession() {
  memberSession = null;
  sessionStorage.removeItem(memberSessionKey);
}
function readMemberSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(memberSessionKey));
    if (saved?.token && saved.expiresAt > Date.now()) return saved;
  } catch {
    /* An absent or invalid browser session requires a fresh login. */
  }
  clearMemberSession();
  return null;
}
async function memberApi(path, options = {}) {
  if (!memberSession || memberSession.expiresAt <= Date.now()) {
    throw {
      detail: "Your MDC Connect session has expired. Please sign in again.",
      login_required: true,
    };
  }
  const response = await fetch(apiBase + path, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Token ${memberSession.token}`,
    },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw { ...data, login_required: [401, 403].includes(response.status) };
  return data;
}
function saveIdeaDraft(form) {
  const draft = {};
  for (const [key, value] of new FormData(form)) {
    if (
      typeof value === "string" &&
      !["email", "website", "consent"].includes(key)
    )
      draft[key] = value;
  }
  sessionStorage.setItem(
    memberDraftKey,
    JSON.stringify({ ownerEmail: form.elements.email.value, values: draft }),
  );
}
async function requireMember() {
  memberSession = readMemberSession();
  if (!memberSession) return loginGate();
  try {
    const result = await memberApi("idea-session/");
    await ideaForm(result.user);
  } catch (error) {
    if (error.login_required) {
      clearMemberSession();
      loginGate(error.detail);
    } else showError(error);
  }
}
function loginGate(message = "") {
  frame(
    titles["submit-idea"],
    `<section class="research-auth-card" aria-label="MDC Connect login"><span class="research-auth-icon">${icon("lock")}</span><p class="research-eyebrow">MDC CONNECT MEMBERS</p><h2>Sign in to share your idea</h2><p>Use your existing MDC Connect account. We’ll verify your college membership before opening the research idea form.</p><form id="research-member-login"><div class="research-field"><label for="connect-email">MDC Connect email</label><input id="connect-email" name="username" type="email" autocomplete="username" placeholder="Your MDC Connect email address" required></div><div class="research-field"><label for="connect-password">Password</label><div class="research-password-wrap"><input id="connect-password" name="password" type="password" autocomplete="current-password" required><button type="button" id="research-password-toggle" aria-controls="connect-password" aria-pressed="false">Show</button></div></div><p class="research-help"><a href="https://www.mdcconnect.in/forgot-password" target="_blank" rel="noopener noreferrer">Forgot password?</a></p><p id="research-login-message" class="research-help" role="alert">${esc(message)}</p><button class="research-button" id="research-login-submit" type="submit">Sign in with MDC Connect <span aria-hidden="true">→</span></button></form><p class="research-auth-footnote">Access is available only to active, verified MDC Connect members of this college.</p><a class="research-auth-back" href="/research/">← Back to Research Portal</a></section>`,
  );
  document.querySelector("#research-password-toggle").onclick = (event) => {
    const input = document.querySelector("#connect-password");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    event.currentTarget.textContent = show ? "Hide" : "Show";
    event.currentTarget.setAttribute("aria-pressed", String(show));
  };
  let busy = false;
  document.querySelector("#research-member-login").onsubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const form = event.currentTarget,
      button = document.querySelector("#research-login-submit"),
      notice = document.querySelector("#research-login-message");
    button.disabled = true;
    button.textContent = "Verifying MDC Connect account…";
    notice.textContent = "";
    notice.className = "research-help";
    try {
      const response = await fetch(
        new URL(
          "/custom_users/api/login-connect-df47d265-8086-40ca-500023-2d2Jassy78yo3d/",
          new URL(apiBase, location.href),
        ).href,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "omit",
          body: JSON.stringify({
            username: form.elements.username.value.trim().toLowerCase(),
            password: form.elements.password.value,
          }),
        },
      );
      const login = await response.json();
      if (!response.ok || !login.status || !login.token) {
        if ([400, 401].includes(response.status)) {
          throw { detail: "Unable to sign in. Check your MDC Connect email and password, or use Forgot password." };
        }
        throw login;
      }
      memberSession = {
        token: login.token,
        expiresAt: Math.min(
          Date.now() + 60 * 60 * 1000,
          login.token_expires_at
            ? Date.parse(login.token_expires_at)
            : Infinity,
        ),
      };
      // Membership is checked by the research backend; never trust a client org ID.
      const result = await memberApi("idea-session/");
      sessionStorage.setItem(memberSessionKey, JSON.stringify(memberSession));
      form.elements.password.value = "";
      await ideaForm(result.user);
    } catch (error) {
      clearMemberSession();
      notice.className = "research-error";
      notice.textContent = error instanceof Error
        ? "Unable to reach MDC Connect. Check your connection and try again."
        : error.message || errorText(error) || "Unable to sign in. Check your MDC Connect credentials.";
      form.elements.password.value = "";
      button.disabled = false;
      button.innerHTML =
        'Sign in with MDC Connect <span aria-hidden="true">→</span>';
      busy = false;
    }
  };
}
async function allOptions(kind) {
  const results = [];
  let page = 1,
    data;
  do {
    data = await api(`${kind}/?page_size=100&page=${page++}`);
    results.push(...data.results);
  } while (data.next);
  return { count: results.length, results };
}
const icons = {
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3 M12 14v3"/>',
  "file-text": '<path d="M14 2H6v20h14V8Z M14 2v6h6 M9 12h8 M9 16h8"/>',
  library:
    '<path d="M3 21h18 M5 18V9 M10 18V9 M15 18V9 M20 18V9 M2 6l10-4 10 4Z"/>',
  lightbulb: '<path d="M9 18h6 M9 21h6 M8 14a7 7 0 1 1 8 0l-1 3H9Z"/>',
  microscope:
    '<path d="m9 3 5-1 4 9-5 2Z M5 21h16 M8 21v-4 M15 16a6 6 0 0 0 6-6 M5 17h10"/>',
};
const icon = (key) =>
  `<span class="research-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[key] || icons["file-text"]}</svg></span>`;
const titles = {
  policies: "Research Policy Documents",
  resources: "Research Resources",
  activities: "Research Activities",
  achievements: "Research Achievements",
  updates: "Research News & Updates",
  "submit-idea": "Submit Research Idea",
};
let settings;
const segments = location.pathname
  .replace(/\/$/, "")
  .split("/")
  .filter(Boolean)
  .slice(1);
const section = segments[0];
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
const errorText = (error) =>
  error instanceof Error
    ? "Unable to load research data. Please check your connection and try again."
    : typeof error === "string"
      ? error
      : Object.entries(error)
          .filter(([key]) => key !== "login_required")
          .map(
            ([k, v]) =>
              `${k === "detail" ? "" : k + ": "}${Array.isArray(v) ? v.join(" ") : v}`,
          )
          .join(" ");
function frame(title, body, extra = "") {
  root.innerHTML = `<div class="research-container"><nav class="research-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span>${section ? '<a href="/research/">Research</a><span>›</span>' : ""}<span>${esc(title)}</span></nav><section class="research-hero" ${!section && settings?.banner ? `style="background-image:linear-gradient(90deg,#e4f1ecf2,#e4f1ecc9),url('${esc(settings.banner)}')"` : ""}><span class="research-eyebrow">Malabar Dental College & Research Centre</span><h1>${esc(title)}</h1>${extra}</section>${body}</div>`;
  document.title = `${title} | MDCRC`;
}
const empty = (msg) =>
  `<p class="research-state">${esc(msg || "No published items are available yet. Please check back soon.")}</p>`;
const linkFor = (item, kind) =>
  kind === "resources" && ["internal", "external"].includes(item.resource_type)
    ? item.url
    : kind === "activities"
      ? `/research/activities/${item.category_slug}/${item.slug}`
      : `/research/${kind}/${item.slug}`;
function card(item, kind) {
  return `<article class="research-card">${item.cover_image ? `<img class="research-cover" loading="lazy" src="${esc(item.cover_image)}" alt="">` : icon(kind === "activities" ? "microscope" : "file-text")}<div class="research-meta">${esc(item.category_title || item.achievement_type || date(item.date || item.published_at))}</div><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p><a class="research-button secondary" href="${esc(linkFor(item, kind))}" ${item.resource_type === "external" ? 'target="_blank" rel="noopener noreferrer"' : ""}>${kind === "resources" ? "Explore resource" : "View details"} <span aria-hidden="true">→</span></a></article>`;
}
async function landing() {
  const sections = [...settings.sections]
    .filter((s) => s.visible !== false)
    .sort((a, b) => a.order - b.order);
  frame(
    settings.heading,
    `<div class="research-intro">${esc(settings.introduction)}</div><div class="research-grid">${sections.map((s) => `<article class="research-card">${icon(s.icon)}<h2>${esc(s.title)}</h2><p>${esc(s.description)}</p><a class="research-button secondary" href="/research/${esc(s.key)}">${s.key === "submit-idea" ? "Share your idea" : "Explore section"} <span aria-hidden="true">→</span></a></article>`).join("")}</div><div id="research-extras"></div>`,
    `<p>${esc(settings.description)}</p>`,
  );
  const extras = await Promise.all(
    ["achievements", "updates"].map(async (kind) => {
      if (!settings[kind === "updates" ? "show_updates" : "show_achievements"])
        return "";
      const data = await api(`${kind}/?page_size=${settings.featured_count}`);
      if (!data.count) return "";
      return `<section><div class="research-section-head"><h2>${titles[kind]}</h2><a href="/research/${kind}">View all →</a></div><div class="research-grid three">${data.results.map((i) => card(i, kind)).join("")}</div></section>`;
    }),
  );
  document.querySelector("#research-extras").innerHTML = extras.join("");
}
async function categories() {
  frame(
    titles.activities,
    '<div id="research-results">Loading categories…</div>',
  );
  const data = await allOptions("activity-categories");
  document.querySelector("#research-results").innerHTML = data.count
    ? `<div class="research-grid">${data.results.map((i) => `<article class="research-card">${i.image ? `<img class="research-cover" src="${esc(i.image)}" alt="" loading="lazy">` : icon("microscope")}<h2>${esc(i.title)}</h2><p>${esc(i.description)}</p><a class="research-button secondary" href="/research/activities/${esc(i.slug)}">Explore research →</a></article>`).join("")}</div>`
    : empty("No research activity categories have been published yet.");
}
async function list(kind, category) {
  const query = new URLSearchParams(location.search);
  if (category) query.set("category", category);
  const [years, depts] =
    kind === "activities"
      ? await Promise.all(
          ["academic-years", "departments"].map((k) => allOptions(k)),
        )
      : [{ results: [] }, { results: [] }];
  let heading = titles[kind];
  if (category) {
    const cats = await allOptions("activity-categories");
    const cat = cats.results.find((c) => c.slug === category);
    if (!cat) throw { detail: "This research category is not available." };
    heading = cat.title;
  }
  const select = (key, label, items) =>
    `<select name="${key}" aria-label="${label}"><option value="">All ${label.toLowerCase()}</option>${items.map((i) => `<option value="${i.id}" ${query.get(key) === String(i.id) ? "selected" : ""}>${esc(i.title)}</option>`).join("")}</select>`;
  frame(
    heading,
    `<form class="research-filters" id="research-search"><input name="search" aria-label="Search research" placeholder="Search ${esc(titles[kind].toLowerCase())}…" value="${esc(query.get("search") || "")}">${kind === "activities" ? select("academic_year_id", "Academic years", years.results) + select("department_id", "Departments", depts.results) : ""}<button class="research-button">Search</button></form><div id="research-results">Loading…</div>`,
  );
  const load = async () => {
    const data = await api(`${kind}/?${query}`);
    const page = Number(query.get("page") || 1);
    document.querySelector("#research-results").innerHTML = data.count
      ? `<div class="research-grid">${data.results.map((i) => card(i, kind)).join("")}</div><div class="research-pagination"><button class="research-button secondary" id="research-prev" ${data.previous ? "" : "disabled"}>Previous</button><span>Page ${page} · ${data.count} results</span><button class="research-button secondary" id="research-next" ${data.next ? "" : "disabled"}>Next</button></div>`
      : empty();
    for (const [id, step] of [
      ["prev", -1],
      ["next", 1],
    ])
      document
        .querySelector("#research-" + id)
        ?.addEventListener("click", () => {
          query.set("page", page + step);
          load().catch(showError);
        });
  };
  document.querySelector("#research-search").onsubmit = (event) => {
    event.preventDefault();
    for (const [k, v] of new FormData(event.target)) query.set(k, v);
    query.set("page", "1");
    history.replaceState({}, "", location.pathname + "?" + query);
    load().catch(showError);
  };
  await load();
}
async function detail(kind, slug) {
  const item = await api(`${kind}/${encodeURIComponent(slug)}/`);
  if (kind === "activities" && item.category_slug !== segments[1])
    throw { detail: "Research work is not available in this category." };
  frame(
    item.title,
    `<article class="research-detail">${item.cover_image ? `<img class="research-cover" src="${esc(item.cover_image)}" alt="">` : ""}<p class="research-meta">${esc([item.researcher, item.supervisor && "Guide: " + item.supervisor, item.department_title, item.academic_year_title].filter(Boolean).join(" · "))}</p><p class="research-meta">Published ${date(item.published_at)} · Updated ${date(item.updated_at)}</p><p>${esc(item.description)}</p><div class="research-rich">${item.content}</div><div class="research-gallery">${item.attachments
      .filter((f) => f.role === "image")
      .map(
        (f) =>
          `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(f.url)}" alt="${esc(f.name)}"></a>`,
      )
      .join("")}</div>${item.attachments
      .filter((f) => f.role !== "image")
      .map(
        (f) =>
          `<section class="research-doc"><strong>${esc(f.name)}</strong> <span class="research-help">${(f.size / 1024).toFixed(0)} KB</span><div class="research-actions"><a class="research-button secondary" target="_blank" rel="noopener" href="${esc(f.url)}">View document</a><a class="research-button" href="${esc(f.url)}?download=1">Download</a></div>${f.mime === "application/pdf" ? `<details><summary>Preview PDF</summary><iframe title="${esc(f.name)}" loading="lazy" src="${esc(f.url)}"></iframe></details>` : ""}</section>`,
      )
      .join(
        "",
      )}<a href="/research/${kind}">← Back to ${esc(titles[kind].toLowerCase())}</a></article>`,
  );
}
async function ideaForm(member) {
  if (!settings.submissions_enabled)
    return frame(titles["submit-idea"], empty(settings.closure_message));
  const [batches, categories] = await Promise.all(
    ["batches", "idea-categories"].map((k) => allOptions(k)),
  );
  const required = (key) => !settings.optional_fields.includes(key);
  const field = (key, label, control, full = false) =>
    `<div class="research-field ${full ? "full" : ""}"><label for="${key}">${label}</label>${control}<span class="research-help" id="error-${key}" role="alert"></span></div>`;
  const input = (key, type, extra = "") =>
    `<input id="${key}" name="${key}" type="${type}" aria-describedby="error-${key}" ${extra}>`;
  const select = (key, items) =>
    `<select id="${key}" name="${key}" required aria-describedby="error-${key}"><option value="">Select an option</option>${items.map((i) => `<option value="${i.id}">${esc(i.title)}</option>`).join("")}</select>`;
  frame(
    settings.form_heading,
    `<form id="research-idea" class="research-form"><p>${esc(settings.form_instructions)}</p><p class="research-help">Fields marked * are required. Your idea and attachments are shared only with authorised research administrators.</p><div class="research-form-grid">${field("full_name", "Full name *", input("full_name", "text", 'required maxlength="200" autocomplete="name"'))}${field("email", "Email *", input("email", "email", 'required autocomplete="email"'))}${field("batch", "Batch *", select("batch", batches.results))}${field("idea_category", "Idea category *", select("idea_category", categories.results))}${field("age", `Age ${required("age") ? "*" : "(optional)"}`, input("age", "number", `min="10" max="120" ${required("age") ? "required" : ""}`))}${field("gender", `Gender ${required("gender") ? "*" : "(optional)"}`, `<select name="gender" id="gender" ${required("gender") ? "required" : ""}><option value="">Select gender</option>${["Female", "Male", "Non-binary", "Prefer not to say"].map((g) => `<option>${g}</option>`).join("")}</select>`)}<div class="research-field full" id="other-wrap" hidden><label for="other_category">Specify category *</label>${input("other_category", "text", 'maxlength="240"')}<span id="error-other_category" role="alert"></span></div>${field("idea", "Your research idea *", '<textarea id="idea" name="idea" required minlength="30" maxlength="20000" placeholder="Describe your question, its significance and your proposed approach." aria-describedby="error-idea"></textarea>', true)}${field("attachments", "Supporting attachments (optional)", `<input id="attachments" type="file" multiple accept="${(settings.allowed_extensions.length ? settings.allowed_extensions : ["pdf", "doc", "docx", "jpg", "png"]).map((x) => "." + esc(x)).join(",")}"><span class="research-help">Up to ${settings.attachment_count} files, ${settings.attachment_mb} MB each. PDF, DOC, DOCX, JPG or PNG.</span><ul id="research-files" class="research-files"></ul>`, true)}<div class="research-honeypot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div><div class="research-field full"><label class="research-consent"><input type="checkbox" name="consent" required>I consent to the college storing my details and research idea for review and contacting me about my submission. Attachments should contain only information needed for this review.</label><div id="research-form-message" role="alert"></div><button class="research-button" id="research-submit">Submit research idea →</button></div></div></form>`,
  );
  const form = document.querySelector("#research-idea");
  form.insertAdjacentHTML(
    "afterbegin",
    `<div class="research-member-bar"><span><strong>MDC Connect verified</strong><small>${esc(member.email)}</small></span><button type="button" id="research-member-signout">Sign out</button></div>`,
  );
  form.elements.full_name.value = member.full_name || "";
  form.elements.email.value = member.email;
  form.elements.email.readOnly = true;
  form.elements.email.setAttribute(
    "aria-description",
    "Verified from your MDC Connect account",
  );
  try {
    const draft = JSON.parse(sessionStorage.getItem(memberDraftKey));
    if (draft?.ownerEmail === member.email)
      for (const [key, value] of Object.entries(draft.values)) {
        if (form.elements[key] && key !== "email")
          form.elements[key].value = value;
      }
  } catch {
    sessionStorage.removeItem(memberDraftKey);
  }
  form.addEventListener("input", () => saveIdeaDraft(form));
  document.querySelector("#research-member-signout").onclick = () => {
    saveIdeaDraft(form);
    clearMemberSession();
    loginGate("You have signed out of the research idea form.");
  };
  let files = [];
  let busy = false;
  const key = crypto.randomUUID();
  form.querySelector("#idea_category").onchange = (event) => {
    const other = categories.results.find(
      (c) => String(c.id) === event.target.value,
    )?.is_other;
    document.querySelector("#other-wrap").hidden = !other;
    document.querySelector("#other_category").required = !!other;
  };
  form.querySelector("#idea_category").dispatchEvent(new Event("change"));
  const renderFiles = () => {
    document.querySelector("#research-files").innerHTML = files
      .map(
        (f, i) =>
          `<li>${esc(f.name)} · ${(f.size / 1024 / 1024).toFixed(2)} MB <button type="button" data-remove="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></li>`,
      )
      .join("");
    document.querySelectorAll("[data-remove]").forEach(
      (b) =>
        (b.onclick = () => {
          files.splice(Number(b.dataset.remove), 1);
          renderFiles();
        }),
    );
  };
  document.querySelector("#attachments").onchange = (event) => {
    const selected = [...files, ...event.target.files];
    const allowed = settings.allowed_extensions.length
      ? settings.allowed_extensions
      : ["pdf", "doc", "docx", "jpg", "jpeg", "png"];
    const error =
      selected.length > settings.attachment_count
        ? `Select up to ${settings.attachment_count} files.`
        : selected.some(
              (f) =>
                f.size > settings.attachment_mb * 1024 * 1024 ||
                !allowed.includes(f.name.split(".").pop().toLowerCase()),
            )
          ? "Choose supported files within the size limit."
          : "";
    document.querySelector("#error-attachments").textContent = error;
    if (!error) {
      files = selected;
      renderFiles();
    }
    event.target.value = "";
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const button = document.querySelector("#research-submit");
    button.disabled = true;
    button.textContent = "Submitting…";
    const message = document.querySelector("#research-form-message");
    message.textContent = "";
    form
      .querySelectorAll('[id^="error-"]')
      .forEach((e) => (e.textContent = ""));
    const data = new FormData(form);
    data.set("consent", form.elements.consent.checked ? "true" : "false");
    if (!data.get("age")) data.delete("age");
    data.set("idempotency_key", key);
    files.forEach((f) => data.append("attachments", f));
    try {
      const result = await memberApi("idea-submissions/", {
        method: "POST",
        body: data,
      });
      sessionStorage.removeItem(memberDraftKey);
      form.innerHTML = `<div class="research-success"><h2>Thank you for sharing your idea</h2><p>${esc(result.message)}</p><p>Your reference number is <strong>${esc(result.reference)}</strong>.</p><a href="/research/">Return to Research Portal →</a></div>`;
    } catch (error) {
      if (error.login_required) {
        saveIdeaDraft(form);
        clearMemberSession();
        loginGate(
          "Your MDC Connect access could not be verified. Sign in again to continue. Your text has been saved; reselect any attachments.",
        );
        return;
      }
      message.className = "research-error";
      message.textContent = errorText(error);
      for (const [k, v] of Object.entries(error)) {
        const el = document.getElementById("error-" + k);
        if (el) el.textContent = Array.isArray(v) ? v.join(" ") : v;
      }
      button.disabled = false;
      button.textContent = "Submit research idea →";
      busy = false;
    }
  };
}
function showError(error) {
  frame(
    titles[section] || "Research",
    `<div class="research-error" role="alert">${esc(errorText(error))}</div><div class="research-actions"><button class="research-button" id="retry">Try again</button><a class="research-button secondary" href="/research/">Research home</a></div>`,
  );
  document.querySelector("#retry").onclick = () => location.reload();
}
try {
  settings = await api("settings/");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", settings.seo_description || settings.description);
  if (!section) {
    await landing();
    if (settings.seo_title) document.title = settings.seo_title;
  } else if (section === "submit-idea") await requireMember();
  else if (section === "activities" && !segments[1]) await categories();
  else if (section === "activities" && segments[2])
    await detail(section, segments[2]);
  else if (section === "activities") await list(section, segments[1]);
  else if (titles[section] && segments[1]) await detail(section, segments[1]);
  else if (titles[section]) await list(section);
  else throw { detail: "Research page not found." };
} catch (error) {
  showError(error);
}
