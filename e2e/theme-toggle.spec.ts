import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

/** How far, in CSS px, the icon's centre sits from the button's on either axis. */
const offCentre = async (button: Locator, icon: Locator) => {
  const [outer, inner] = await Promise.all([button.boundingBox(), icon.boundingBox()]);
  if (!outer || !inner) throw new Error("the theme toggle or its icon isn't rendered");
  return Math.max(
    Math.abs(inner.x + inner.width / 2 - (outer.x + outer.width / 2)),
    Math.abs(inner.y + inner.height / 2 - (outer.y + outer.height / 2))
  );
};

// The toggle slides a sun and moon column through its window: each lands in the middle (#404).
test("the theme toggle centres its icon in both themes", async ({ page, isMobile }) => {
  // Reduced motion cuts the slide, so the icon is measured where it comes to rest.
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();

  const toDark = page.getByRole("button", { name: "Switch to dark theme" });
  await expect
    .poll(() => offCentre(toDark, toDark.locator("svg").first()))
    .toBeLessThanOrEqual(0.5);

  await toDark.click();
  const toLight = page.getByRole("button", { name: "Switch to light theme" });
  await expect
    .poll(() => offCentre(toLight, toLight.locator("svg").last()))
    .toBeLessThanOrEqual(0.5);
});
