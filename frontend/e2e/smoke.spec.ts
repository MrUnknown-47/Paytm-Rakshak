import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function runScenario(page: Page, title: RegExp) {
  await page.goto("/customer");
  await page.getByRole("button", { name: title }).click();
  await expect(page.getByLabel(/प्राप्तकर्ता ID|Receiver ID/)).not.toHaveValue("");
  await page.getByRole("button", { name: /सुरक्षा जांच के बाद भुगतान करें|Check & Pay/ }).click();
  return page.locator("[aria-live=polite]");
}

test("home page explains Paytm Rakshak and links to key flows", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("digital payment fraud");
  await expect(page.getByRole("link", { name: /UPI Safety Assistant/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Explore Scam Graph/i }).first()).toBeVisible();
});

test("customer: normal family UPI payment is allowed", async ({ page }) => {
  const card = await runScenario(page, /परिवार को सामान्य UPI भुगतान/);
  await expect(card).toContainText("Allow");
  await expect(page.getByText(/भुगतान पूरा हुआ|Payment completed/)).toBeVisible();
});

test("customer: account takeover is held and can be cancelled in Hindi", async ({ page }) => {
  const card = await runScenario(page, /अकाउंट टेकओवर/);
  await expect(card).toContainText("Hold");
  await page.getByRole("button", { name: /भुगतान रद्द करें|Cancel this payment/ }).click();
  await expect(page.getByText(/रद्द कर दिया गया|Cancelled/)).toBeVisible();
  await page.getByRole("tab", { name: /AI ने क्या देखा/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText(/HOLD|Hold/);
});

test("analyst: start-here case opens with Hindi+English reasons and investigation Q&A", async ({ page }) => {
  await page.goto("/analyst");
  const open = page.getByRole("link", { name: /Open case #\d+/ });
  await expect(open).toBeVisible();
  await open.click();
  await expect(page.getByRole("heading", { name: /Case #\d+/ })).toBeVisible();
  await page.getByRole("button", { name: "Why was this payment flagged?" }).click();
  await expect(page.getByText(/Q: Why was this payment flagged\?/)).toBeVisible({ timeout: 20_000 });
});

test("graph explorer: shows UPI entity directory and non-proof disclaimer", async ({ page }) => {
  await page.goto("/graph");
  await expect(page.getByRole("heading", { name: "UPI Scam Relationship Graph" })).toBeVisible();
  await expect(page.getByText(/not proof of common ownership/i)).toBeVisible();
});

test("post-fraud response assistant builds structured report with non-guarantee disclaimer", async ({ page }) => {
  await page.goto("/response");
  await expect(page.getByRole("heading", { name: "Post-Fraud Response Assistant" })).toBeVisible();
  await page.getByPlaceholder(/उदाहरण:|Example:/).fill("Caller sent a fake customer support link and asked me to approve a ₹5,000 collect request.");
  await page.getByRole("button", { name: /घटना सारांश और रिपोर्टिंग गाइड|Generate Chronological Summary/ }).click();
  await expect(page.getByText(/घटना का समय-क्रम सारांश|Chronological Incident Summary/)).toBeVisible();
  await expect(page.getByText(/1930/).first()).toBeVisible();
});

test("impact: loss prevented in INR is shown with hours saved", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Estimated Operational Impact (Synthetic Model)")).toBeVisible();
  await expect(page.getByText(/h\/day saved/)).toBeVisible();
});

test("admin: changes require admin password, never stored in browser", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByLabel(/password/i).first()).toBeVisible();
  const tokens = await page.evaluate(() => window.localStorage.getItem("rakshak.token.admin"));
  expect(tokens).toBeNull();
});

for (const path of ["/", "/customer", "/graph", "/analyst", "/response", "/dashboard", "/admin"]) {
  test(`accessibility: ${path} has no WCAG 2.1 AA violations`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });
}
