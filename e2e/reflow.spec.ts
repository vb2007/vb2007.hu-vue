import type { Page } from "@playwright/test";
import { browserFontSize } from "./browser";
import { expect, MOCK_EMAIL, MOCK_OAUTH_CLIENT, MOCK_PASSWORD, test } from "./fixtures";

// WCAG 1.4.10 Reflow: at 320 CSS px (1280 px at 400% zoom), and with a large browser font size,
// nothing scrolls sideways and nothing is cut off: columns shrink to the window, and keys and long
// values wrap (#272).

/** How far the page scrolls sideways. */
const sideways = (page: Page) =>
  page.locator("html").evaluate((html) => html.scrollWidth - html.clientWidth);

/**
 * What in the page's content an ancestor that hides its overflow cuts off (a board, a link), and
 * every board or section whose gutters differ, i.e. that runs into the page's right gutter.
 */
const cutOff = (page: Page) =>
  page.locator("main").evaluate((main) => {
    // The e2e tsconfig has no DOM lib, so the element type comes from `main`.
    type El = typeof main;
    const view = main.ownerDocument.defaultView!;
    const width = main.ownerDocument.documentElement.clientWidth;
    const name = (el: El) => `<${el.tagName.toLowerCase()}> ${el.textContent?.trim().slice(0, 40)}`;
    const found: string[] = [];

    for (const section of main.querySelectorAll<El>("section")) {
      const box = section.getBoundingClientRect();
      if (Math.abs(box.left - (width - box.right)) > 1) found.push(`gutters of ${name(section)}`);
    }

    // A board's content stays inside its padding: a key there would run into the board's edge.
    for (const body of main.querySelectorAll<El>("section > header + div")) {
      const frame = body.getBoundingClientRect();
      const style = view.getComputedStyle(body);
      const right = frame.right - parseFloat(style.paddingRight) + 0.5;
      for (const el of body.querySelectorAll<El>("*"))
        if (el.getBoundingClientRect().right > right) found.push(`padding: ${name(el)}`);
    }

    for (const el of main.querySelectorAll<El>("*")) {
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      for (let up = el.parentElement; up && up !== main.parentElement; up = up.parentElement) {
        const style = view.getComputedStyle(up);
        // An ellipsis is the design's way to shorten a line, and a scroller shows the rest.
        if (!["hidden", "clip"].includes(style.overflowX) || style.textOverflow === "ellipsis")
          continue;
        const frame = up.getBoundingClientRect();
        if (frame.width <= 1) break; // visually hidden
        if (box.right > frame.right + 0.5 || box.left < frame.left - 0.5) {
          found.push(name(el));
          break;
        }
      }
    }
    return found;
  });

const expectReflow = async (page: Page) => {
  // Measure in the site's fonts, not a fallback that's about to be swapped out.
  await page.locator("html").evaluate((html) => html.ownerDocument.fonts.ready);
  await expect.poll(() => sideways(page)).toBe(0);
  await expect.poll(() => cutOff(page)).toEqual([]);
};

for (const path of ["/", "/pastebin", "/shorten", "/upload", "/login", "/register"]) {
  test(`${path} logged out fits a 320 px window`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(path);
    await expect(
      page
        .locator("main")
        .getByRole("link", { name: /Log in|Register/ })
        .first()
    ).toBeVisible();

    await expectReflow(page);
  });
}

for (const [width, target, host] of [
  [375, "https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap", "developer.mozilla.org"],
  [
    320,
    "https://downloads.documentation-mirror.example.co.uk/files/a.zip",
    "downloads.documentation-mirror.example.co.uk"
  ]
] as const) {
  test(`a short link's preview shows all of ${host} at ${width} px`, async ({ page, api }) => {
    api.hasShortLink("abc123", target);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/r/abc123/preview");
    await expect(page.getByRole("link", { name: `Continue to ${host}` })).toBeVisible();
    await expect(page.getByText(target, { exact: true })).toBeVisible();

    await expectReflow(page);
  });
}

test("an app's sign-in and its refusal fit a 320 px window", async ({ page, api }) => {
  api.loggedInAs("someone.with.a.rather.long.address@example.com", "someone");
  await page.setViewportSize({ width: 320, height: 800 });
  const params = {
    response_type: "code",
    client_id: MOCK_OAUTH_CLIENT.id,
    redirect_uri: MOCK_OAUTH_CLIENT.redirectUri,
    state: "s",
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
    nonce: "n"
  };
  await page.goto(`/authorize?${new URLSearchParams(params)}`);
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await expectReflow(page);

  await page.goto("/authorize?error=invalid_redirect_uri");
  await expect(page.getByRole("alert")).toBeFocused();
  await expectReflow(page);
});

test("an upload's details show its whole link at 320 px", async ({ page, api }) => {
  api.loggedInAs();
  api.hasUpload("holiday-photo-from-the-beach.png");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/upload");
  await page.getByRole("button", { name: /holiday-photo-from-the-beach\.png/ }).click();
  await expect(page.getByText("Link", { exact: true })).toBeVisible();

  await expectReflow(page);
});

test("with a 32 px browser font size, the gate, a preview and an upload's link fit", async ({
  page,
  api
}) => {
  api.hasShortLink("abc123", "https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap");
  await browserFontSize(page, 32);
  await page.setViewportSize({ width: 640, height: 900 });

  for (const path of ["/", "/r/abc123/preview"]) {
    await page.goto(path);
    await expect
      .poll(() =>
        page
          .locator("html")
          .evaluate((html) => html.ownerDocument.defaultView!.getComputedStyle(html).fontSize)
      )
      .toBe("32px");
    await expect(page.locator("main").getByRole("link").first()).toBeVisible();
    await expectReflow(page);
  }

  api.loggedInAs();
  api.hasUpload("holiday-photo-from-the-beach.png");
  await page.goto("/upload");
  await page.getByRole("button", { name: /holiday-photo-from-the-beach\.png/ }).click();
  await expect(page.getByText("Link", { exact: true })).toBeVisible();
  await expectReflow(page);
});

test("the GitHub key's icon stays beside its label, wrapped or not", async ({ page }) => {
  await page.goto("/login");
  const key = page.getByRole("link", { name: "Log in with GitHub" });
  // Where the icon sits against the label's first line, and how many lines the label takes.
  const layout = () =>
    key.evaluate(async (el) => {
      await el.ownerDocument.fonts.ready;
      const icon = el.querySelector("svg")!.getBoundingClientRect();
      // The label's text, from its first letter.
      const text = [...el.querySelector("span")!.childNodes].find((node) =>
        node.textContent?.trim()
      )!;
      const range = el.ownerDocument.createRange();
      range.setStart(text, text.textContent!.search(/\S/));
      range.setEnd(text, text.textContent!.length);
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 1);
      const first = rects[0];
      const gap = first.left - icon.right;
      return {
        // On the first line's row, a small gap before its letters.
        besideFirstLine: icon.top < first.bottom && icon.bottom > first.top && gap > 2 && gap < 16,
        lines: new Set(rects.map((rect) => Math.round(rect.top))).size
      };
    });

  // One line down to 320 px; with a font large enough to wrap it, the icon leads the first line,
  // rather than waiting at the edge.
  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(layout).toEqual({ besideFirstLine: true, lines: 1 });
  await browserFontSize(page, 32);
  await expect
    .poll(async () => {
      const { besideFirstLine, lines } = await layout();
      return besideFirstLine && lines > 1;
    })
    .toBe(true);
});

test("the uploads filter keeps to its own column, clear of the Sort select", async ({
  page,
  api
}) => {
  api.loggedInAs();
  api.hasUpload("holiday-photo-from-the-beach.png");
  await page.goto("/upload");
  const filter = page.getByRole("group", { name: "Show" });
  await expect(filter).toBeVisible();
  const sort = page.getByLabel("Sort");
  // How far the strip passes its fieldset, and how far it runs under the Sort select.
  const overlap = async () => {
    const strip = (await filter.locator("> div").boundingBox())!;
    const field = (await filter.boundingBox())!;
    const select = (await sort.boundingBox())!;
    const sameRow = strip.y < select.y + select.height && select.y < strip.y + strip.height;
    return {
      pastFieldset: Math.max(0, Math.round(strip.x + strip.width - (field.x + field.width))),
      underSort: sameRow ? Math.max(0, Math.round(strip.x + strip.width - select.x)) : 0
    };
  };

  for (const width of [576, 992, 1024, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(overlap, { message: `at ${width} px` })
      .toEqual({ pastFieldset: 0, underSort: 0 });
  }
});

for (const [name, fontSize, width] of [
  ["a 320 px window", 0, 320],
  ["a 32 px browser font size", 32, 640]
] as const) {
  test(`the login's second step, the recovery codes and the authenticator setup fit ${name}`, async ({
    page,
    api
  }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    api.hasMfaEmail();
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(MOCK_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.getByRole("button", { name: "E-mail me a code" }).click();
    await expect(page.getByLabel("Code from the e-mail")).toBeVisible();
    await expectReflow(page);
    await page.getByRole("button", { name: "Use a recovery code" }).click();
    await expect(page.getByLabel("Recovery code")).toBeVisible();
    await expectReflow(page);

    api.loggedInAs(MOCK_EMAIL, "e2e", { emailVerified: true });
    await page.goto("/account");
    await page.getByRole("button", { name: "Turn on e-mail codes" }).click();
    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Turn on", exact: true }).click();
    await expect(page.getByRole("button", { name: "I've saved them" })).toBeVisible();
    await expectReflow(page);

    await page.getByRole("button", { name: "I've saved them" }).click();
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Code from your app")).toBeVisible();
    await expectReflow(page);
    await page.getByRole("button", { name: "Generate new codes" }).click();
    await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeVisible();
    await expectReflow(page);
  });
}

// "Authenticator" is the longest word on these boards: at 320 px with a large font it has to break.
for (const [name, width] of [
  ["a 320 px window", 320],
  ["a 640 px window", 640]
] as const) {
  test(`the authenticator app's long name fits ${name} with a 32 px browser font size`, async ({
    page,
    api
  }) => {
    await browserFontSize(page, 32);
    await page.setViewportSize({ width, height: 900 });
    // The navbar fits too, even at 320 px: its name gives way before the bar outgrows the window.
    const fits = () => expectReflow(page);
    api.hasMfaEmail();
    api.hasMfaTotp();
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(MOCK_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByLabel("Code from your authenticator app")).toBeVisible();
    await fits();
    // The account page's other rows (Log-in details, Linked accounts) don't fit that yet either.
    if (width === 320) return;

    api.loggedInAs(MOCK_EMAIL, "e2e", { emailVerified: true });
    await page.goto("/account");
    await expect(page.getByRole("button", { name: "Set up authenticator app" })).toBeVisible();
    await fits();
    // Icons grow with the text: the rows' 20 px marks are 40 px at a 32 px font size.
    const mark = page.getByRole("region", { name: "Two-step login" }).locator(".login__mark svg");
    expect(await mark.first().boundingBox()).toMatchObject({ width: 40, height: 40 });

    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Code from your app")).toBeVisible();
    await fits();
  });
}

for (const [name, fontSize, width] of [
  ["a 320 px window", 0, 320],
  ["a 32 px browser font size", 32, 640]
] as const) {
  test(`the passkeys fit ${name}`, async ({ page, api }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Log in with a passkey" })).toBeVisible();
    await expectReflow(page);

    api.loggedInAs(MOCK_EMAIL, "e2e");
    api.hasPasskey("Bitwarden on the family laptop in the living room upstairs");
    await page.goto("/account");
    const passkeys = page.getByRole("region", { name: "Passkeys" });
    await passkeys.getByRole("button", { name: /^Rename/ }).click();
    await passkeys.getByRole("button", { name: "Add a passkey" }).click();
    await expect(passkeys.getByLabel("Name", { exact: true })).toBeFocused();
    await expectReflow(page);
  });
}

for (const [name, fontSize, width] of [
  ["a 320 px window", 0, 320],
  ["a 32 px browser font size", 32, 640]
] as const) {
  test(`the API keys, their forms and a new token fit ${name}`, async ({ page, api }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    api.loggedInAs(MOCK_EMAIL, "e2e");
    api.hasApiKey("Nightly backup of every paste", {
      scopes: ["pastes:read", "shortUrls:read", "uploads:read", "uploads:write"]
    });
    await page.goto("/account/api-keys");
    await page.getByRole("button", { name: "Create an API key" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Deploy");
    await page.getByRole("group", { name: "Account" }).getByLabel("Read").check({ force: true });
    await expectReflow(page);
    // Each area keeps to one line: Read and Write beside its name, never wrapped under it.
    const wrapped = await page.locator(".key-form__area").evaluateAll((areas) =>
      areas
        .filter((area) => {
          const [name, read, write] = [...area.children].map((el) => el.getBoundingClientRect());
          const middle = (box: { top: number; height: number }) => box.top + box.height / 2;
          return [read, write].some(
            (box) => middle(box) < name.top || middle(box) > name.bottom || box.left < name.right
          );
        })
        .map((area) => area.textContent)
    );
    expect(wrapped).toEqual([]);

    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Create key" }).click();
    await expect(page.getByRole("heading", { name: "Your new API key" })).toBeFocused();
    await page.getByRole("button", { name: "Rotate Nightly backup of every paste" }).click();
    await expect(page.getByText("It expires 90 days from now again.")).toBeVisible();
    await expectReflow(page);
  });
}

for (const [name, fontSize, width] of [
  ["a 320 px window", 0, 320],
  ["a 32 px browser font size", 32, 640]
] as const) {
  test(`the ShareX page, its form, the cap and a new token fit ${name}`, async ({ page, api }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    api.loggedInAs(MOCK_EMAIL, "e2e");
    await page.goto("/account");
    await expectReflow(page);
    await page.goto("/account/sharex");
    await page.getByRole("button", { name: "Set up ShareX" }).click();
    await expect(page.getByLabel("Password")).toBeFocused();
    await expectReflow(page);

    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Create key" }).click();
    await expect(page.getByRole("heading", { name: "Your new API key" })).toBeFocused();
    await expectReflow(page);

    for (let i = 1; i <= 9; i++) api.hasApiKey(`Key ${i}`);
    await page.getByRole("button", { name: "I've saved the files" }).click();
    await page.getByRole("button", { name: "Set up ShareX" }).click();
    await page.getByLabel("Password").fill(MOCK_PASSWORD);
    await page.getByRole("button", { name: "Create key" }).click();
    await expect(page.getByText(/^You have 10 API keys/)).toBeFocused();
    await expectReflow(page);
  });
}

for (const [name, fontSize, width] of [
  ["a 320 px window", 0, 320],
  ["a 32 px browser font size", 32, 640]
] as const) {
  test(`the admin overview's upload settings fit ${name}`, async ({ page, api }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
    // A long exact figure, which wraps rather than crowding out its label.
    api.settings.maxFileSizeBytes = 1500000001;
    await page.goto("/admin");
    await expect(page.getByText("1,500,000,001 bytes")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save default limit" })).toBeVisible();
    await expectReflow(page);
    const row = page.locator(".ledger__row", { hasText: /^Default file size limit/ });
    const label = await row.locator("dt").boundingBox();
    expect(label!.width).toBeGreaterThan((await row.boundingBox())!.width / 3);
  });

  test(`an admin user page's and the users list's storage editors fit ${name}`, async ({
    page,
    api
  }) => {
    if (fontSize) await browserFontSize(page, fontSize);
    await page.setViewportSize({ width, height: 900 });
    api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
    const anna = api.hasUser("anna", { maxFileSizeBytes: 1500000 });
    await page.goto(`/admin/users/${anna.id}`);
    await expect(page.getByRole("button", { name: "Save file size limit" })).toBeVisible();
    await expectReflow(page);

    // The users list's row opens the quota editor too.
    await page.goto("/admin/users");
    await page.getByRole("button", { name: "anna" }).click();
    await expect(page.getByRole("button", { name: "Use default quota" })).toBeVisible();
    await expectReflow(page);
  });
}
