import { mkdir, truncate, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { Page } from "@playwright/test";
import { expect, getFromApi, MOCK_EMAIL, MOCK_PASSWORD, test } from "./fixtures";

/** A station board, found by its title. */
const board = (page: Page, title: string) =>
  page
    .locator("section.board")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

test("logged out, the upload page asks to log in", async ({ page }) => {
  await page.goto("/upload");

  await expect(page.getByRole("heading", { level: 1, name: "Upload" })).toBeVisible();
  await expect(page.getByText("Only logged-in users can upload files.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your uploads" })).toHaveCount(0);
});

test("a user uploads files, copies the link and sees them listed", async ({
  page,
  api,
  context
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  api.loggedInAs();
  await page.goto("/upload");

  await expect(page.getByText("No uploads yet.")).toBeVisible();
  await expect(page.getByText("0 bytes of 10 GB used")).toBeVisible();

  await page
    .getByRole("group", { name: "New uploads are" })
    .getByLabel("Public")
    .check({ force: true });
  await page.getByLabel("Files to upload").setInputFiles([
    { name: "holiday.png", mimeType: "image/png", buffer: Buffer.alloc(4096) },
    { name: "page.html", mimeType: "text/html", buffer: Buffer.from("<p>hi</p>") }
  ]);

  const queue = page.getByRole("region", { name: "On the way" });
  await expect(queue.getByText("Uploaded · Public")).toBeVisible();
  await expect(queue.getByText("This file type isn't supported.")).toBeVisible();
  expect(api.uploads).toHaveLength(1);
  expect(api.uploads[0]).toMatchObject({ originalFileName: "holiday.png", visibility: "public" });

  await queue.getByRole("button", { name: "Copy link" }).click();
  await expect(queue.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate("navigator.clipboard.readText()")).toBe(api.uploads[0].url);

  await queue.getByRole("button", { name: "Remove" }).click();
  await expect(queue.getByText("page.html")).toHaveCount(0);

  const list = board(page, "Your uploads");
  await expect(list.getByText("1 upload", { exact: true })).toBeVisible();
  await expect(list.getByRole("button", { name: "holiday.png" })).toBeVisible();
  await expect(page.getByText("4 kB of 10 GB used")).toBeVisible();

  await queue.getByRole("button", { name: "Clear finished" }).click();
  await expect(queue).toHaveCount(0);
});

test("a name the API would refuse is refused before sending, a padded one is trimmed", async ({
  page,
  api
}) => {
  api.loggedInAs();
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/upload") {
      posts.push(request.url());
    }
  });

  await page.getByLabel("Files to upload").setInputFiles([
    { name: "   ", mimeType: "image/png", buffer: Buffer.alloc(16) },
    { name: "tab\there.png", mimeType: "image/png", buffer: Buffer.alloc(16) },
    { name: "  notes.txt  ", mimeType: "", buffer: Buffer.from("hi") }
  ]);

  const queue = page.getByRole("region", { name: "On the way" });
  await expect(queue.getByText("Uploaded · Private")).toBeVisible();
  await expect(
    queue.getByText("File names must be 1–255 characters, without slashes or control characters.")
  ).toHaveCount(2);
  expect(posts).toHaveLength(1);
  expect(api.uploads).toHaveLength(1);
  expect(api.uploads[0]).toMatchObject({ originalFileName: "notes.txt" });
});

test("the API refuses a name the composer would have caught", async ({ page, api }) => {
  api.loggedInAs();
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  // Sent from the page past the composer, as another client could.
  const send = (name: string) =>
    page.evaluate(
      async ([url, fileName]) => {
        const body = new FormData();
        body.append("visibility", "private");
        body.append("file", new File(["hi"], fileName, { type: "image/png" }));
        const response = await fetch(url, { method: "POST", credentials: "include", body });
        return { status: response.status, body: (await response.json()) as unknown };
      },
      [`${api.apiOrigin}/upload`, name] as const
    );
  const badName = {
    status: 400,
    body: { error: "File names must be 1–255 characters, without slashes or control characters." }
  };

  expect(await send("tab\there.png")).toEqual(badName);
  // The browser sends a line feed as %0A, which the API turns back into one.
  expect(await send("line\nfeed.png")).toEqual(badName);
  expect(await send("a/..")).toEqual({ status: 400, body: { error: "No file was provided." } });
  expect(api.uploads).toHaveLength(0);
});

test("an upload from a session replaced elsewhere is refused and logs the page out", async ({
  page,
  api
}) => {
  // A real login, so the browser holds a __Host-VB-AUTH cookie the API can replace.
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(MOCK_EMAIL);
  await page.getByLabel("Password").fill(MOCK_PASSWORD);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByText("Login successful!")).toBeVisible();
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  // A login on another device replaces this session: unlike reading a paste, an upload needs one.
  api.replacesSession();
  await page
    .getByLabel("Files to upload")
    .setInputFiles([{ name: "holiday.png", mimeType: "image/png", buffer: Buffer.alloc(4096) }]);

  await expect(page.getByText("Only logged-in users can upload files.")).toBeVisible();
  expect(api.uploads).toHaveLength(0);
});

test("an upload after the account was suspended logs the page out", async ({
  page,
  api,
  isMobile
}) => {
  api.loggedInAs("mallory@example.com", "mallory");
  const account = api.hasUser("mallory");
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  // The admin suspends the account behind the page's back, which ends its session.
  account.suspendedAt = "2026-10-12T09:00:00.000Z";
  await page
    .getByLabel("Files to upload")
    .setInputFiles([{ name: "holiday.png", mimeType: "image/png", buffer: Buffer.alloc(4096) }]);

  await expect(page.getByText("Only logged-in users can upload files.")).toBeVisible();
  expect(api.uploads).toHaveLength(0);
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
});

/**
 * Drops the next upload's connection before the API answers, as a browser can when the API answers
 * an upload early (an ended session's 403, an over-limit 413) and closes the connection while the
 * file is still being sent (vb2007/vb2007.hu-api#451, #455). Everything else goes on to the mock.
 */
const dropUploadConnection = (page: Page) =>
  page.route(
    (url) => url.pathname === "/upload",
    (route) =>
      route.request().method() === "POST" ? route.abort("connectionreset") : route.fallback()
  );

test("an upload whose connection drops after the session ended logs the page out", async ({
  page,
  api,
  isMobile
}) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(MOCK_EMAIL);
  await page.getByLabel("Password").fill(MOCK_PASSWORD);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByText("Login successful!")).toBeVisible();
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  // The session ends behind the page's back, and the API's 403 never reaches the upload.
  api.replacesSession();
  await dropUploadConnection(page);
  await page
    .getByLabel("Files to upload")
    .setInputFiles([{ name: "holiday.png", mimeType: "image/png", buffer: Buffer.alloc(4096) }]);

  // The page is logged out, which a plain connection error would leave alone.
  await expect(page.getByText("Only logged-in users can upload files.")).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(page.getByText("Error connecting to server")).toHaveCount(0);
  expect(api.uploads).toHaveLength(0);
});

test("an upload whose connection drops with the session alive reports the connection error", async ({
  page,
  api
}) => {
  api.loggedInAs();
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  await dropUploadConnection(page);
  await page
    .getByLabel("Files to upload")
    .setInputFiles([{ name: "holiday.png", mimeType: "image/png", buffer: Buffer.alloc(4096) }]);

  const queue = page.getByRole("region", { name: "On the way" });
  await expect(queue.getByText("Error connecting to server")).toBeVisible();
  await expect(page.getByText("Only logged-in users can upload files.")).toHaveCount(0);
  expect(api.uploads).toHaveLength(0);
});

test("a user renames, re-scopes and deletes an upload", async ({ page, api }) => {
  api.loggedInAs();
  api.hasUpload("report.pdf", { fileSize: 50_000 });
  await page.goto("/upload");

  const list = board(page, "Your uploads");
  await list.getByRole("button", { name: "report.pdf" }).click();
  await expect(
    list.getByText("You, the admin, and anyone with the link (until it expires)")
  ).toBeVisible();

  await list.getByRole("button", { name: "Rename" }).click();
  await list.getByLabel("New name").fill("annual report.pdf");
  await list.getByLabel("New name").press("Enter");
  await expect(list.getByRole("button", { name: "annual report.pdf" })).toBeVisible();
  expect(api.uploads[0].originalFileName).toBe("annual report.pdf");

  await list.getByRole("button", { name: "Make public" }).click();
  await expect(list.getByText("Anyone, even without the link (while it's public)")).toBeVisible();
  expect(api.uploads[0].visibility).toBe("public");

  await list.getByRole("button", { name: "Delete", exact: true }).click();
  await list.getByRole("button", { name: "Confirm delete" }).click();
  await expect(list.getByText("No uploads yet.")).toBeVisible();
  expect(api.uploads).toEqual([]);
  await expect(page.getByText("0 bytes of 10 GB used")).toBeVisible();
});

const SIGNED_LINK =
  /^https:\/\/cdn\.e2e\.invalid\/useruploads\/a{24}\/0{23}1\.pdf\?expires=(\d+)&sig=[\w-]+$/;
const MINUTE = 60_000;

test("a private link reads without its signature, copies with it and is renewed before it runs out", async ({
  page,
  api,
  context
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install();
  api.loggedInAs();
  api.hasUpload("report.pdf");
  await page.goto("/upload");

  const list = board(page, "Your uploads");
  await list.getByRole("button", { name: "report.pdf" }).click();
  const link = list.locator(".facts .link");
  await expect(link).toHaveText(/^cdn\.e2e\.invalid\/useruploads\/a+\/0000…0001\.pdf$/);
  await expect(link).toHaveAttribute("title", api.uploads[0].url);

  const copiedLink = async () => {
    await list.getByRole("button", { name: "Copy link" }).click();
    await expect(list.getByRole("button", { name: "Copied" })).toBeVisible();
    const copied = String(await page.evaluate("navigator.clipboard.readText()"));
    expect(copied).toMatch(SIGNED_LINK);
    await expect(list.getByText(/^The copied link expires at \d/)).toBeVisible();
    return copied;
  };
  const first = await copiedLink();
  await expect(list.getByRole("link", { name: /^Open/ })).toHaveAttribute("href", first);

  // Ten minutes before the link expires, the list asks for a new one.
  const reload = page.waitForRequest((request) => new URL(request.url()).pathname === "/uploads");
  api.clockRunsFor(50 * MINUTE);
  await page.clock.fastForward(50 * MINUTE);
  await reload;
  await expect(list.getByRole("link", { name: /^Open/ })).not.toHaveAttribute("href", first);
  await expect(link).toHaveText(/^cdn\.e2e\.invalid\/useruploads\/a+\/0000…0001\.pdf$/);

  const renewed = await copiedLink();
  const expiresOf = (url: string) => Number(SIGNED_LINK.exec(url)![1]);
  expect(expiresOf(renewed) - expiresOf(first)).toBeGreaterThanOrEqual(50 * 60);
});

test("a just-uploaded private file's ticket keeps a working link", async ({ page, api }) => {
  await page.clock.install();
  api.loggedInAs();
  await page.goto("/upload");
  await page.getByLabel("Files to upload").setInputFiles({
    name: "secret.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(1024)
  });

  const queue = page.getByRole("region", { name: "On the way" });
  await expect(queue.getByText("Uploaded · Private")).toBeVisible();
  const ticket = queue.locator(".ticket__link");
  const signed = /^https:\/\/cdn\.e2e\.invalid\/useruploads\/a{24}\/0{23}1\.png\?expires=\d+&sig=/;
  await expect(ticket).toHaveAttribute("href", signed);
  const first = await ticket.getAttribute("href");
  await expect(ticket).toHaveText(/^cdn\.e2e\.invalid\/useruploads\/a+\/0000…0001\.png$/);

  const renew = page.waitForRequest(
    (request) => new URL(request.url()).pathname === `/upload/${api.uploads[0].id}`
  );
  api.clockRunsFor(50 * MINUTE);
  await page.clock.fastForward(50 * MINUTE);
  await renew;
  await expect(ticket).not.toHaveAttribute("href", first!);
  await expect(ticket).toHaveAttribute("href", signed);
});

test("coming back after the links ran out reloads them, the admin's view of a user too", async ({
  page,
  api
}) => {
  await page.clock.install();
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  api.hasUser("anna", { count: 1 });
  api.hasUpload("report.pdf", { owner: "anna" });
  await page.goto(`/admin/users/${api.users[0].id}/uploads`);

  await page.getByRole("button", { name: "report.pdf" }).click();
  const open = page.getByRole("link", { name: /^Open/ });
  await expect(open).toHaveAttribute("href", SIGNED_LINK);
  const first = await open.getAttribute("href");

  // The machine slept: the clock moved on, but no timer fired.
  const reload = page.waitForRequest((request) => request.url().includes("/uploads?"));
  api.clockRunsFor(90 * MINUTE);
  await page.clock.setSystemTime(Date.now() + 90 * MINUTE);
  await page.evaluate('window.dispatchEvent(new Event("focus"))');
  await reload;
  await expect(open).not.toHaveAttribute("href", first!);
  await expect(open).toHaveAttribute("href", SIGNED_LINK);
});

test("the list searches, filters, sorts and pages through uploads", async ({ page, api }) => {
  api.loggedInAs();
  for (let i = 1; i <= 12; i++) {
    api.hasUpload(`photo-${String(i).padStart(2, "0")}.png`, {
      fileSize: i * 1000,
      visibility: i % 3 === 0 ? "public" : "private"
    });
  }
  await page.goto("/upload");

  const list = board(page, "Your uploads");
  const names = list.locator(".row__name");
  await expect(list.getByText("12 uploads")).toBeVisible();
  await expect(names.first()).toHaveText("photo-12.png");
  await expect(list.getByText("Page 1 of 2")).toBeVisible();

  await list.getByRole("button", { name: "Next" }).click();
  await expect(list.getByText("Page 2 of 2")).toBeVisible();
  await expect(names).toHaveText(["photo-02.png", "photo-01.png"]);

  await list.getByLabel("Sort").selectOption({ label: "Name, A to Z" });
  await expect(names.first()).toHaveText("photo-01.png");
  await expect(list.getByText("Page 1 of 2")).toBeVisible();

  await list.getByRole("group", { name: "Show" }).getByLabel("Public").check({ force: true });
  await expect(list.getByText("4 uploads found")).toBeVisible();

  await list.getByLabel("Search by name").fill("09");
  await expect(names).toHaveText(["photo-09.png"]);

  await list.getByLabel("Search by name").fill("nothing");
  await expect(list.getByText("No uploads match.")).toBeVisible();
  await list.getByRole("button", { name: "Show all uploads" }).click();
  await expect(list.getByText("12 uploads")).toBeVisible();
});

test("the list shows the API's refusal of a NUL character in the search", async ({ page, api }) => {
  api.loggedInAs();
  api.hasUpload("photo.png");
  await page.goto("/upload");

  const list = board(page, "Your uploads");
  await expect(list.getByText("1 upload", { exact: true })).toBeVisible();
  await list.getByLabel("Search by name").fill("pho\0to");
  await expect(list.getByText("Invalid value for q.")).toBeVisible();
});

test("the list refuses the queries the API refuses, after the login check", async ({
  page,
  api
}) => {
  api.loggedInAs();
  api.hasUpload("photo.png");
  await page.goto("/upload");
  await expect(board(page, "Your uploads").getByText("1 upload", { exact: true })).toBeVisible();

  const tooLong = "a".repeat(101);
  // Checked in the API's order: limit, page, sortBy, sortOrder, visibility, then q.
  for (const [query, param] of [
    ["limit=0", "limit"],
    ["limit=51", "limit"],
    ["limit=", "limit"],
    ["page=0", "page"],
    ["sortBy=nope", "sortBy"],
    ["sortBy=usedBytes", "sortBy"],
    ["sortOrder=up", "sortOrder"],
    ["visibility=everyone", "visibility"],
    ["visibility=", "visibility"],
    [`q=${tooLong}`, "q"],
    // A repeated parameter reaches the API as an array.
    ["sortBy=fileSize&sortBy=fileSize", "sortBy"],
    [`q=${tooLong}&visibility=all&page=0`, "page"],
    ["page=0&limit=0", "limit"],
    ["sortOrder=up&sortBy=nope", "sortBy"],
    ["visibility=all&sortOrder=up", "sortOrder"],
    [`q=${tooLong}&visibility=all`, "visibility"]
  ]) {
    expect(await getFromApi(page, api, `/uploads?${query}`), query).toEqual({
      status: 400,
      body: { error: `Invalid value for ${param}.` }
    });
  }
  const valid = await getFromApi(
    page,
    api,
    "/uploads?limit=50&page=1&sortBy=originalFileName&sortOrder=asc&visibility=public&q="
  );
  expect(valid.status).toBe(200);

  api.loggedOut();
  expect(await getFromApi(page, api, "/uploads?limit=51")).toEqual({
    status: 403,
    body: { error: "You must be logged in to perform this action." }
  });
});

test("the storage meter splits use by type and warns when nearly full", async ({ page, api }) => {
  api.loggedInAs();
  api.quotaIs(100 * 1024 * 1024);
  api.hasUpload("film.mp4", { fileSize: 90 * 1024 * 1024 });
  api.hasUpload("song.mp3", { fileSize: 2 * 1024 * 1024 });
  await page.goto("/upload");

  const storage = board(page, "Storage");
  await expect(storage.getByRole("meter", { name: "Storage used" })).toHaveAttribute(
    "aria-valuetext",
    "92 MB of 100 MB"
  );
  await expect(storage.getByText("Your storage is almost full: 8 MB left.")).toBeVisible();
  const byType = storage.getByRole("list", { name: "Storage by file type" });
  await expect(byType.getByRole("listitem").filter({ hasText: "Videos" })).toContainText("90 MB");

  // Over what's left: the pre-check stops it before anything is sent.
  await page.getByLabel("Files to upload").setInputFiles({
    name: "big.zip",
    mimeType: "application/zip",
    buffer: Buffer.alloc(9 * 1024 * 1024)
  });
  await expect(page.getByText("This upload would go over your storage quota.")).toBeVisible();
  expect(api.uploads).toHaveLength(2);
});

test("the storage board counts files against the upload cap, which stops uploads past it until one is deleted", async ({
  page,
  api
}) => {
  api.loggedInAs();
  api.uploadCapIs(2);
  api.hasUpload("one.png");
  await page.goto("/upload");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/upload")) sent.push(request.url());
  });

  const storage = board(page, "Storage");
  await expect(storage.getByText("1 of 2 files")).toBeVisible();

  // Another upload lands elsewhere after the page counted: the API's 409 is what stops this one,
  // and the meter catches up.
  api.hasUpload("two.png");
  const file = { name: "three.png", mimeType: "image/png", buffer: Buffer.alloc(1024) };
  await page.getByLabel("Files to upload").setInputFiles(file);
  const queue = page.getByRole("region", { name: "On the way" });
  const refusal = queue.getByText("An account can have at most 2 uploads: delete one first.");
  await expect(refusal).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(api.uploads).toHaveLength(2);
  await expect(storage.getByText("2 of 2 files")).toBeVisible();
  await expect(
    storage.getByText("You've reached the 2-file limit. Delete some uploads to make room")
  ).toBeVisible();

  // Now the page knows, the pre-check stops the next file before anything is sent.
  await page.getByLabel("Files to upload").setInputFiles({ ...file, name: "four.png" });
  await expect(refusal).toHaveCount(2);
  expect(sent).toHaveLength(1);

  // Deleting an upload makes room, and the refused file can be tried again.
  const list = board(page, "Your uploads");
  await list.getByRole("button", { name: "one.png" }).click();
  await list.getByRole("button", { name: "Delete", exact: true }).click();
  await list.getByRole("button", { name: "Confirm delete" }).click();
  await expect(storage.getByText("1 of 2 files")).toBeVisible();
  await queue.getByRole("button", { name: "Retry" }).first().click();
  await expect(queue.getByText(/^Uploaded/)).toBeVisible();
  expect(sent).toHaveLength(2);
  expect(api.uploads.map((upload) => upload.originalFileName)).toEqual(["two.png", "three.png"]);
});

test("a .json file over 1 MB is refused before it's sent, which the API would call an unsupported type", async ({
  page,
  api
}) => {
  api.loggedInAs();
  await page.goto("/upload");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/upload")) sent.push(request.url());
  });

  const MB = 1024 * 1024;
  await page.getByLabel("Files to upload").setInputFiles([
    { name: "big.json", mimeType: "application/json", buffer: Buffer.alloc(MB + 1, " ") },
    {
      name: "fits.json",
      mimeType: "application/json",
      buffer: Buffer.from(`[${" ".repeat(MB - 2)}]`)
    }
  ]);
  const queue = page.getByRole("region", { name: "On the way" });
  await expect(
    queue.getByText("JSON files can be at most 1 MB. Zip this one to upload it.")
  ).toBeVisible();
  await expect(queue.getByText(/^Uploaded/)).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(api.uploads.map((upload) => upload.originalFileName)).toEqual(["fits.json"]);

  // The API itself: the same file sent past the page gets the unsupported type's 415.
  const answer = await page.evaluate(async (url) => {
    const body = new FormData();
    body.append("visibility", "private");
    body.append("file", new File([" ".repeat(1024 * 1024 + 1)], "big.json"));
    const response = await fetch(url, { method: "POST", credentials: "include", body });
    return { status: response.status, body: (await response.json()) as unknown };
  }, `${api.apiOrigin}/upload`);
  expect(answer).toEqual({ status: 415, body: { error: "This file type isn't supported." } });
  expect(api.uploads).toHaveLength(1);
});

test("the page goes by the account's own file size limit, and catches up when the admin changes it", async ({
  page,
  api
}) => {
  const MB = 1024 * 1024;
  api.loggedInAs();
  const me = api.hasUser("e2e", { maxFileSizeBytes: 1500000 });
  await page.goto("/upload");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/upload")) sent.push(request.url());
  });
  const input = page.getByLabel("Files to upload");
  const queue = page.getByRole("region", { name: "On the way" });
  const png = (name: string, bytes: number) => ({
    name,
    mimeType: "image/png",
    buffer: Buffer.alloc(bytes)
  });

  // A limit that isn't a round size is stated exactly, and a larger file is refused before it's sent.
  await expect(page.getByText(/^Up to 1,500,000 bytes each\./)).toBeVisible();
  // Each step waits for the usage it asks for, so the admin's change can't race it.
  const usageReload = () =>
    page.waitForResponse((response) => response.url().endsWith("/uploads/usage"));
  await Promise.all([usageReload(), input.setInputFiles(png("big.png", 1500001))]);
  await expect(queue.getByText("The file is over the limit of 1,500,000 bytes.")).toBeVisible();
  expect(sent).toHaveLength(0);

  // The admin raises it with the page open: a retry still goes by the limit the page has, but asks
  // for it again, so the next one goes by the raised limit. Nothing goes by itself.
  me.uploads.customMaxFileSizeBytes = 2 * MB;
  const retry = queue.getByRole("button", { name: "Retry" });
  await retry.click();
  await expect(page.getByText(/^Up to 2 MB each\./)).toBeVisible();
  expect(sent).toHaveLength(0);
  await Promise.all([usageReload(), retry.click()]);
  await expect(queue.getByText(/^Uploaded/)).toBeVisible();
  expect(sent).toHaveLength(1);

  // A file added with a stale limit asks for it again in the same way.
  me.uploads.customMaxFileSizeBytes = 3 * MB;
  await input.setInputFiles(png("raised.png", 2500000));
  await expect(page.getByText(/^Up to 3 MB each\./)).toBeVisible();
  await retry.click();
  await expect(queue.getByText(/^Uploaded/)).toHaveCount(2);
  expect(sent).toHaveLength(2);
  expect(api.uploads.map((upload) => upload.originalFileName).sort()).toEqual([
    "big.png",
    "raised.png"
  ]);

  // The admin lowers it: the page doesn't know yet, so the API's 413 refuses the file, and the
  // page catches up.
  me.uploads.customMaxFileSizeBytes = MB;
  await input.setInputFiles(png("lowered.png", 1500000));
  await expect(
    queue.getByText("The upload is larger than the 1 MB file size limit allows.")
  ).toBeVisible();
  await expect(page.getByText(/^Up to 1 MB each\./)).toBeVisible();
  expect(sent).toHaveLength(3);
  expect(api.uploads).toHaveLength(2);
});

test("a file just over a limit the page doesn't know yet gets the API's own refusal, in bytes", async ({
  page,
  api
}) => {
  api.loggedInAs();
  const me = api.hasUser("e2e");
  await page.goto("/upload");
  await expect(page.getByText(/^Up to 100 MB each\./)).toBeVisible();

  // Over the limit by less than the multipart overhead, so the API reads the body and multer
  // refuses the file, naming a limit that isn't whole MB in bytes.
  me.uploads.customMaxFileSizeBytes = 1500000;
  await page.getByLabel("Files to upload").setInputFiles({
    name: "edge.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(1510000)
  });
  await expect(
    page
      .getByRole("region", { name: "On the way" })
      .getByText("The file is larger than the 1500000 byte limit.")
  ).toBeVisible();
  await expect(page.getByText(/^Up to 1,500,000 bytes each\./)).toBeVisible();
  expect(api.uploads).toHaveLength(0);
});

test("a file too big for one request goes in chunks, and a dropped chunk is sent again", async ({
  page,
  api
}, testInfo) => {
  test.setTimeout(120_000);
  api.loggedInAs();
  // Sparse: over the chunked threshold (90 MB) without writing the bytes.
  const path = testInfo.outputPath("film.mp4");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, "");
  await truncate(path, 91_000_000);

  const sent: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/upload/chunked")) sent.push(request.method());
  });
  // The second chunk's connection drops once: tus asks where the session stands, then goes on.
  let dropped = false;
  await page.route(
    (url) => url.pathname.startsWith("/upload/chunked/"),
    (route) => {
      const chunk = route.request().method() === "PATCH";
      if (chunk && sent.filter((method) => method === "PATCH").length === 2 && !dropped) {
        dropped = true;
        return route.abort("connectionreset");
      }
      return route.fallback();
    }
  );
  await page.goto("/upload");
  await expect(page.getByText("No uploads yet.")).toBeVisible();

  await page.getByLabel("Files to upload").setInputFiles(path);

  const queue = page.getByRole("region", { name: "On the way" });
  // Some 91 MB through the browser and the route: slow on a busy runner.
  await expect(queue.getByText("Uploaded · Private")).toBeVisible({ timeout: 60_000 });
  expect(api.uploads).toHaveLength(1);
  expect(api.uploads[0]).toMatchObject({ originalFileName: "film.mp4", fileSize: 91_000_000 });
  expect(api.chunkedUploads.size).toBe(0);
  // 32 MiB chunks: three, one of them twice, and a HEAD between.
  expect(sent).toEqual(["POST", "PATCH", "PATCH", "HEAD", "PATCH", "PATCH"]);
});
