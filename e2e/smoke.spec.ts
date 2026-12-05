import { expect, test } from "./fixtures";

test("home is one card that becomes the picked tool", async ({ page }) => {
  await page.goto("/");

  const tool = page.getByRole("group", { name: "Tool" });
  await expect(tool.getByRole("radio", { name: "Shorten" })).toBeChecked();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shorten");
  await expect(page.getByText("only logged-in users can shorten links")).toBeVisible();
  await expect(
    page.getByText("Opening a shared link, paste or file needs no account; making one does.")
  ).toBeVisible();

  // The keys are labels over hidden radios, so the label is what's pressed.
  await tool.getByText("Paste").click();
  await expect(page).toHaveURL("/?tool=paste");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Paste");
  await expect(page.getByText("Only logged-in users can create pastes.")).toBeVisible();

  // The switch stays put while the card changes, so the arrow keys move on through the tools.
  await tool.getByRole("radio", { name: "Paste" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tool.getByRole("radio", { name: "Upload" })).toBeChecked();
  await expect(tool.getByRole("radio", { name: "Upload" })).toBeFocused();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Upload");

  // The address opens the same card again.
  await page.goto("/?tool=upload");
  await expect(tool.getByRole("radio", { name: "Upload" })).toBeChecked();
  await expect(page.getByText("Only logged-in users can upload files.")).toBeVisible();
});

// The upload card's dropzone gives up some padding on a short desktop window, so the footer stays
// in view like it does for Shorten (#410); a shorter one, a maximised laptop browser, also gives up
// the space around the card (#413).
for (const [width, height] of [
  [1366, 768],
  [1280, 720],
  [1366, 650]
] as const) {
  test(`home's upload card leaves the footer in view at ${width}x${height}`, async ({
    page,
    api,
    isMobile
  }) => {
    test.skip(isMobile, "a desktop window");
    api.loggedInAs();
    await page.setViewportSize({ width, height });
    await page.goto("/?tool=upload");

    // The size limit comes with the upload usage, so the card is at its full height once it shows.
    await expect(page.getByText(/^Up to .+ each\./)).toBeVisible();
    await expect(page.getByRole("link", { name: "Your uploads" })).toBeVisible();
    await expect(page.locator("footer")).toBeInViewport({ ratio: 1 });
  });
}

// The paste card's text area takes the height left over, so on a desktop the footer stays in view
// like it does for the other tools (#406), down to a maximised laptop browser's window (#413).
for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [1366, 650]
] as const) {
  test(`home's paste card leaves the footer in view at ${width}x${height}`, async ({
    page,
    api,
    isMobile
  }) => {
    test.skip(isMobile, "a desktop window");
    api.loggedInAs();
    await page.setViewportSize({ width, height });
    await page.goto("/?tool=paste");

    await expect(page.getByLabel("Text")).toBeVisible();
    await expect(page.getByRole("link", { name: "Your pastes" })).toBeVisible();
    await expect(page.locator("footer")).toBeInViewport({ ratio: 1 });
  });
}

test("the navbar keeps every tool, the integrations and the account one click away", async ({
  page,
  api,
  isMobile
}) => {
  api.loggedInAs("me@example.com", "me");
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  const bar = page.getByRole("banner");

  await bar.getByRole("link", { name: "Paste", exact: true }).click();
  await expect(page).toHaveURL("/pastebin");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await expect(bar.getByRole("link", { name: "Paste", exact: true })).toHaveAttribute(
    "aria-current",
    "page"
  );

  // A group opens under its key, and Escape folds it away with the focus back on the key.
  const integrations = bar.getByRole("button", { name: "Integrations" });
  await integrations.click();
  await expect(bar.getByRole("link", { name: /^ShareX/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bar.getByRole("link", { name: /^ShareX/ })).toBeHidden();
  await expect(integrations).toBeFocused();

  await bar.getByRole("button", { name: /^Account:/ }).click();
  await bar.getByRole("link", { name: /^API keys/ }).click();
  await expect(page).toHaveURL("/account/api-keys");
});

test("footer links lead to each page", async ({ page, api, isMobile }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Footer" });

  await footer.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();

  await footer.getByRole("link", { name: "Register" }).click();
  await expect(page).toHaveURL("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Register" })).toBeVisible();

  await footer.getByRole("link", { name: "Shorten" }).click();
  await expect(page).toHaveURL("/shorten");
  await expect(page.getByRole("heading", { level: 1, name: "Shorten" })).toBeVisible();

  await footer.getByRole("link", { name: "Paste" }).click();
  await expect(page).toHaveURL("/pastebin");
  await expect(page.getByRole("heading", { level: 1, name: "Paste" })).toBeVisible();

  await footer.getByRole("link", { name: "Upload" }).click();
  await expect(page).toHaveURL("/upload");
  await expect(page.getByRole("heading", { level: 1, name: "Upload" })).toBeVisible();

  // The contact links leave the site, so they're checked rather than followed.
  const contact = page.getByRole("contentinfo").locator("address");
  await expect(
    contact.getByRole("link", { name: "E-mail: balazs@vb2007.hu", exact: true })
  ).toHaveAttribute("href", "mailto:balazs@vb2007.hu");
  const matrix = contact.getByRole("link", {
    name: "Matrix: @vb2007:vb2007.hu (opens in a new tab)",
    exact: true
  });
  await expect(matrix).toHaveAttribute("href", "https://matrix.to/#/@vb2007:vb2007.hu");
  await expect(matrix).toHaveAttribute("target", "_blank");
  await expect(matrix).toHaveAttribute("rel", "noopener");

  // The API's docs are on the API's host, so they're checked rather than followed too.
  const docs = footer.getByRole("link", { name: "API docs (opens in a new tab)", exact: true });
  await expect.poll(() => api.apiOrigin).not.toBe("");
  await expect(docs).toHaveAttribute("href", `${api.apiOrigin}/docs`);
  await expect(docs).toHaveAttribute("target", "_blank");
  await expect(docs).toHaveAttribute("rel", "noopener");

  // A wide footer shows the addresses beside their labels; a phone's shows only the labels, the
  // addresses kept in the names. Visually hidden still has a 1px box, so the width tells them apart.
  for (const address of ["balazs@vb2007.hu", "@vb2007:vb2007.hu"]) {
    const box = await contact.getByText(address, { exact: true }).boundingBox();
    if (isMobile) expect(box!.width).toBeLessThanOrEqual(1);
    else expect(box!.width).toBeGreaterThan(50);
  }
});

test("the mobile menu opens and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the menu toggle only exists on narrow screens");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });

  await toggle.click();
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute(
    "aria-expanded",
    "true"
  );

  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("a logged-out visit logs no errors", async ({ page }) => {
  // The one error that belongs here is the browser's own line for the expected `GET /user` 403
  // ("Failed to load resource: the server responded with a status of 403 (Forbidden)"), which the
  // page can't silence. Only that line, for that path and status, is set aside, and each visit
  // must log it exactly once (a second logged-out lookup fails too). Anything else, such as
  // `apiRequest`'s own "Failed to load the user", fails the test.
  const userForbidden = "Failed to load resource: the server responded with a status of 403";
  let lookupLines = 0;
  let errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const { url } = message.location();
    const expected =
      url !== "" && new URL(url).pathname === "/user" && message.text().startsWith(userForbidden);
    if (expected) lookupLines++;
    else errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  // Each page's gate shows once the session check is done, so its answer has been handled by then.
  for (const [path, gate] of [
    ["/", "only logged-in users can shorten links"],
    ["/pastebin", "Only logged-in users can create pastes"],
    ["/upload", "Only logged-in users can upload files"],
    ["/shorten", "only logged-in users can shorten links"]
  ]) {
    lookupLines = 0;
    errors = [];
    const lookup = page.waitForResponse((response) => new URL(response.url()).pathname === "/user");
    await page.goto(path);

    expect((await lookup).status()).toBe(403);
    await expect(page.getByText(gate)).toBeVisible();
    // Let any later request (e.g. a second lookup) finish before counting.
    await page.waitForLoadState("networkidle");
    expect({ path, lookupLines, errors }).toEqual({ path, lookupLines: 1, errors: [] });
  }
});
