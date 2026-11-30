import type { Page } from "@playwright/test";

/** Sets the browser's default font size, which also scales `rem` media queries, unlike a style. */
export const browserFontSize = async (page: Page, px: number) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.enable");
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: px } });
};

/** Opens the navbar's Integrations group (ShareX and the like), the bar's own menu first on a phone. */
export const openIntegrations = async (page: Page, isMobile: boolean) => {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Integrations" }).click();
};

/**
 * Opens the navbar's Account group, where Settings, API keys and Log out are. On a phone the bar's
 * own menu comes first, since the group is folded away in it.
 */
export const openAccountMenu = async (page: Page, isMobile: boolean) => {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: /^Account:/ }).click();
};
