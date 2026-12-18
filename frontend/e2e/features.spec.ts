import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function scenario(page: Page, title: RegExp, customer = 0) {
  await page.goto("/customer");
  if (customer) await page.locator("#cust").selectOption({ index: customer });
  await page.getByRole("button", { name: title }).click();
  await expect(page.getByLabel(/प्राप्तकर्ता ID|Receiver ID/)).not.toHaveValue("");
  await page.getByRole("button", { name: /सुरक्षा जांच के बाद भुगतान करें|Check & Pay/ }).click();
  return page.locator("[aria-live=polite]");
}

test("fake UPI screenshot and suspicious QR scenarios are interrupted with Hindi + voice option", async ({ page }) => {
  const card = await scenario(page, /फ़र्ज़ी UPI पेमेंट स्क्रीनशॉट/);
  await expect(card).toContainText(/Warn|Hold/);
  await expect(card.getByRole("button", { name: /हिंदी में चेतावनी सुनें/ })).toBeVisible();

  const qrCard = await scenario(page, /संदिग्ध QR कोड/);
  await expect(qrCard).toContainText(/Warn|Hold/);
  await expect(qrCard).toContainText(/QR/);
});

test("language toggle switches customer simulator cleanly between Hindi and English", async ({ page }) => {
  await page.goto("/customer");
  await page.getByRole("button", { name: "Switch language" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("UPI Pre-Payment Safety Check");
  await page.getByRole("button", { name: /Prize \/ lottery fee UPI scam/ }).click();
  await page.getByRole("button", { name: "Check & Pay" }).click();
  await expect(page.locator("[aria-live=polite]")).toContainText(/Warn|Hold/);
});

test("on-call social-engineering scenario checks call indicator and warns", async ({ page }) => {
  const card = await scenario(page, /फ़ोन कॉल पर दबाव/);
  await expect(page.getByRole("checkbox", { name: /फ़ोन कॉल पर हूँ/ })).toBeChecked();
  await expect(card).toContainText(/Warn|Hold/);
  await expect(card).toContainText(/कॉल/);
});

test("customer can appeal a HOLD and analyst queue filters appeals", async ({ page }) => {
  const card = await scenario(page, /अकाउंट टेकओवर/);
  await expect(card).toContainText("Hold");
  await card.getByRole("button", { name: /समीक्षा अनुरोध भेजें/ }).click();
  await expect(card).toContainText(/अपील दर्ज हो गई है/);
  await page.goto("/analyst");
  await page.getByRole("checkbox", { name: /Customer appeals only/ }).check();
  await expect(page.getByText(/appeal · reply by/).first()).toBeVisible();
});

test("case summary & SOP copilot fall back cleanly without LLM", async ({ page }) => {
  await page.goto("/analyst");
  await page.getByRole("link", { name: /Open case #\d+/ }).click();
  await page.getByRole("button", { name: /Generate case summary/ }).click();
  await expect(page.getByText(/Evidence-grounded summary|AI-generated/)).toBeVisible({ timeout: 30_000 });

  await page.goto("/copilot");
  await page.getByLabel("Question").fill("What checks apply for fake UPI screenshots, QR, and collect scams?");
  await page.getByLabel("Question").press("Enter");
  await expect(page.getByText(/Retrieved passage \(AI unavailable\)|AI ·/)).toBeVisible({ timeout: 30_000 });
});

test("user study runs end-to-end in Hindi", async ({ page }) => {
  await page.goto("/study");
  await page.getByRole("checkbox", { name: /सहमत हूँ/ }).check();
  await page.getByRole("button", { name: /Start/ }).click();
  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(`Transfer ${i + 1} of 6`)).toBeVisible();
    await page.getByRole("button", { name: "नहीं भेजेंगे" }).click();
  }
  await page.getByRole("radio", { name: "4" }).click();
  await page.getByRole("radio", { name: "नहीं" }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText(/प्रतिक्रिया दर्ज कर ली गई है/)).toBeVisible();
});

test("accessibility: /study has no WCAG 2.1 AA violations", async ({ page }) => {
  await page.goto("/study");
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
});

test("AI chat answers from fallback without an LLM", async ({ page }) => {
  await page.goto("/chat");
  const box = page.getByPlaceholder("Ask a question…");
  await box.fill("How do I spot a UPI prize scam?");
  await box.press("Enter");
  await expect(page.getByText(/AI unavailable/).first()).toBeVisible({ timeout: 30_000 });
});
