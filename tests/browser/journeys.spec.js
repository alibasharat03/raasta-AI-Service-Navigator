import { test, expect } from "@playwright/test";
test("Citizen can finish a passport interview and update readiness", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Passport.*DGI&P/ }).click();
  await page.getByRole("button", { name: "Renewal", exact: true }).click();
  for (const answer of ["Yes", "18 or older", "Karachi", "No", "No", "No"])
    await page.getByRole("button", { name: answer, exact: true }).click();
  await page.getByRole("button", { name: "Open my checklist" }).click();
  const checkboxes = page.locator(".checklist input[type=checkbox]");
  for (const checkbox of await checkboxes.all()) await checkbox.check();
  await expect(page.locator(".readiness-card")).toContainText(
    "Ready to prepare your visit",
  );
  await page.reload();
  await page.getByRole("button", { name: /Document checklist/ }).click();
  await expect(page.locator(".checklist input:checked")).toHaveCount(2);
});
test("Urdu changes reading direction without losing the page", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Language", { exact: true }).selectOption("ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: "آپ کو کس کام میں مدد چاہیے؟" }),
  ).toBeVisible();
});
test("An illustrative CNIC plan is never presented as verified", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /CNIC.*NADRA/ }).click();
  await page.getByRole("button", { name: /Lost/ }).click();
  await expect(
    page.getByText(
      "Illustrative checklist — do not rely on it as official requirements.",
    ),
  ).toBeVisible();
});
test("Source register exposes evidence limitations", async ({ page }) => {
  await page.goto("/sources");
  await expect(
    page.getByRole("heading", { name: "Official sources", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Source page could not be accessed/),
  ).toBeVisible();
});
test("No horizontal overflow at the configured viewport", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "What can we help you with?" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
