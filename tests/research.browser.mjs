// Requires Connect_V2 disposable preview on 8777 and Connect Vite on 5198. Never target production.
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import assert from "node:assert/strict";
(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:8777/research");
  await page.locator(".research-grid").waitFor();
  assert.equal(await page.locator(".research-grid .research-card").count(), 4);
  await page.screenshot({
    path: "/tmp/mdc-research-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page
      .locator(".research-grid")
      .evaluate(
        (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
      ),
    1,
  );
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: "/tmp/mdc-research-mobile.png",
    fullPage: true,
  });
  await page.goto("http://127.0.0.1:8777/research/submit-idea");
  await page.locator("#research-member-login").waitFor();
  assert.equal(await page.locator("#research-idea").count(), 0);
  await page.locator("#connect-email").fill("research-preview@example.invalid");
  await page.locator("#connect-password").fill("ResearchPreview123!");
  await page.getByRole("button", { name: "Sign in with MDC Connect" }).click();
  await page.locator("#research-idea").waitFor();
  await page.locator("#full_name").fill("Browser Applicant");
  assert.equal(
    await page.locator("#email").inputValue(),
    "research-preview@example.invalid",
  );
  await page.locator("#batch").selectOption({ label: "2026" });
  await page
    .locator("#idea_category")
    .selectOption({ label: "Clinical Research" });
  assert(await page.locator("#other-wrap").isHidden());
  await page.locator("#idea_category").selectOption({ label: "Others" });
  assert(await page.locator("#other-wrap").isVisible());
  await page.locator("#other_category").fill("Community innovation");
  await page
    .locator("#idea")
    .fill(
      "This browser submission proposes a community dental health study to evaluate preventive care.",
    );
  await page.locator('[name="consent"]').check();
  await page.locator("#attachments").setInputFiles({
    name: "proposal.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF"),
  });
  await page.locator("#research-submit").click();
  await page.locator(".research-success").waitFor();
  assert.match(await page.locator(".research-success").innerText(), /MDC-RI-/);
  await page.goto(
    "http://127.0.0.1:8777/research/activities/sts/community-oral-health",
  );
  await page
    .getByRole("heading", { name: "Community oral health study", exact: true })
    .waitFor();

  await ctx.addInitScript(() => {
    try {
      localStorage.setItem(
        "loggedUser",
        JSON.stringify({
          token: "research-preview-local-only",
          profile_type: "StaffProfile",
          designation: "Director of Technology",
          org_id: 1,
          current_org_id: 1,
        }),
      );
    } catch {}
  });
  await page.goto("http://127.0.0.1:5198/research-management");
  await page
    .getByRole("heading", { name: "Research overview", exact: true })
    .waitFor();
  await page.locator(".rm-stat").first().waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "/tmp/mdc-research-admin.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Idea Submissions", exact: true })
    .click();
  await page.getByRole("button", { name: "View", exact: true }).first().click();
  await page.locator(".rm-detail-grid").waitFor();
  await page.locator("select").last().selectOption("Approved");
  await page.locator("textarea").fill("Reviewed in browser acceptance test.");
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await page.getByText("New → Approved", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Close submission" }).click();
  await page
    .getByRole("button", { name: "Research Policies", exact: true })
    .click();
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page
    .getByLabel("Title *", { exact: true })
    .fill("Browser policy " + Date.now());
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.getByText("Images & documents", { exact: true }).waitFor();
  await page.getByLabel("Upload documents").setInputFiles({
    name: "browser-policy.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF"),
  });
  await page.getByText("Files uploaded.", { exact: true }).waitFor();
  await page
    .locator(".rm-editor select")
    .filter({ has: page.locator("option[value=published]") })
    .selectOption("published");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page
    .getByText(
      "Saved successfully. Published content is available on the research website.",
      { exact: true },
    )
    .waitFor();
  const policy = await page.locator(".rm-editor input").first().inputValue();
  const slug = await page.locator(".rm-editor input").nth(1).inputValue();
  await page.goto("http://127.0.0.1:8777/research/policies/" + slug);
  await page.getByRole("heading", { name: policy, exact: true }).waitFor();
  const doc = page.getByRole("link", { name: "View document", exact: true });
  assert(await doc.count());
  await page.goto("http://127.0.0.1:5198/research-management");
  await page
    .getByRole("button", { name: "Portal Settings", exact: true })
    .click();
  await page
    .getByLabel("Upload Banner image URL", { exact: true })
    .setInputFiles("/tmp/mdc-research-mobile.png");
  await page
    .getByRole("status")
    .filter({ hasText: "Uploading image" })
    .waitFor({ state: "hidden" });
  await page
    .getByRole("button", { name: "Save portal settings", exact: true })
    .click();
  await page.getByText("Portal settings saved.", { exact: true }).waitFor();
  const response = await page.request.get(
    "http://127.0.0.1:8777/api/public/research/settings/",
  );
  assert.match((await response.json()).banner, /files/);
  console.log(
    "PASS: public desktop/mobile, submission with attachment, dynamic detail, admin review/history, policy upload/publish and public document.",
  );
  assert.deepEqual(errors, []);
  console.log("Browser page errors: none");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
