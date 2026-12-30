// Requires the loopback-only disposable Research backend on port 8777.
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import assert from "node:assert/strict";
const browser = await chromium.launch({ headless: true, channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:8777/research/submit-idea");
  await page.locator("#research-member-login").waitFor();
  assert.equal(await page.locator("#research-idea").count(), 0);
  let unauthorized = await page.request.post(
    "http://127.0.0.1:8777/api/public/research/idea-submissions/",
    { data: {} },
  );
  assert.equal(unauthorized.status(), 401);
  await page.screenshot({
    path: "/tmp/mdc-research-connect-login.png",
    fullPage: true,
  });
  await page.locator("#connect-email").fill("research-preview@example.invalid");
  await page.locator("#connect-password").fill("incorrect-password");
  await page.getByRole("button", { name: "Sign in with MDC Connect" }).click();
  await page.locator("#research-login-message.research-error").waitFor();
  assert.equal(await page.locator("#research-idea").count(), 0);
  await page.locator("#connect-password").fill("ResearchPreview123!");
  await page.getByRole("button", { name: "Sign in with MDC Connect" }).click();
  await page.locator("#research-idea").waitFor();
  assert.equal(await page.locator("#research-member-login").count(), 0);
  assert.equal(
    await page.locator("#email").inputValue(),
    "research-preview@example.invalid",
  );
  assert(await page.locator("#email").evaluate((e) => e.readOnly));
  assert.equal(
    await page.locator("#full_name").inputValue(),
    "MDC Research Preview",
  );
  await page
    .locator("#idea")
    .fill("Unsaved text for checking login and draft preservation.");
  await page.reload();
  await page.locator("#research-idea").waitFor();
  assert.equal(
    await page.locator("#idea").inputValue(),
    "Unsaved text for checking login and draft preservation.",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.locator("#research-member-login").waitFor();
  assert.equal(await page.locator("#research-idea").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "/tmp/mdc-research-connect-login-mobile.png",
    fullPage: true,
  });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: anonymous gate, API denial, wrong-password denial, actual MDC Connect login, verified form/email, reload verification, draft preservation, sign-out and mobile layout. No research ideas submitted.",
  );
} finally {
  await browser.close();
}
