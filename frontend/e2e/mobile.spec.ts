import { expect, test } from "@playwright/test";

for (const path of ["/customer", "/graph", "/response"]) {
  test(`mobile: ${path} fits without sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
