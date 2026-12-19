import {
  callApi,
  expect,
  getFromApi,
  MOCK_OAUTH_CLIENT,
  MOCK_OAUTH_CLIENT_SECRET,
  test
} from "./fixtures";

/** Every scope of every account's API keys, in order. */
const keyScopes = (api: { userApiKeys: Map<string, { scopes: string[] }[]> }) =>
  [...api.userApiKeys.values()].flatMap((keys) => keys.flatMap((key) => key.scopes));

test("the superuser registers a client and sees its secret once", async ({
  page,
  api,
  context
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  api.hasOauthClient("taken", { name: "Taken" });

  await page.goto("/admin");
  await page.getByRole("link", { name: /^OAuth clients/ }).click();
  await expect(page).toHaveURL(/\/admin\/oauth-clients$/);
  await expect(page).toHaveTitle("OAuth clients · vb2007.hu");
  await expect(page.getByRole("heading", { level: 1, name: "OAuth clients" })).toBeVisible();

  // The environment's clients are listed beside the database's, read-only.
  const list = page.getByRole("list", { name: "OAuth clients" });
  await expect(list.locator(":scope > li h3")).toHaveText([
    "No redirects",
    MOCK_OAUTH_CLIENT.name,
    "Taken"
  ]);
  await expect(page.getByText("3 clients")).toBeVisible();
  await expect(list.getByText("Read-only")).toHaveCount(2);
  await expect(
    list.locator(":scope > li", { hasText: "Read-only" }).getByRole("button")
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Create a client" }).click();
  await expect(page.getByLabel("Client id")).toBeFocused();
  await page.getByLabel("Client id").fill("taken");
  await page.getByLabel("Name", { exact: true }).fill("Tracker");
  await page.getByLabel("Redirect URIs").fill("http://tracker.example/cb");
  await page.getByRole("button", { name: "Create client" }).click();
  await expect(
    page.getByText("http://tracker.example/cb isn't https (or http on localhost")
  ).toBeVisible();
  await page
    .getByLabel("Redirect URIs")
    .fill("https://tracker.example/cb\nhttp://localhost:5173/cb");
  await page.getByLabel("Scopes").fill("read, write");
  await page.getByRole("checkbox", { name: "Account status lookups" }).check({ force: true });

  // The id is taken: the API's 409 shows under it.
  await page.getByRole("button", { name: "Create client" }).click();
  await expect(page.getByLabel("Client id")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Client id")).toBeFocused();
  await page.getByLabel("Client id").fill("tracker");
  await page.getByRole("button", { name: "Create client" }).click();

  const panel = page.locator(".token");
  await expect(panel.getByRole("heading", { name: "Secret for Tracker" })).toBeFocused();
  await expect(panel.locator(".token__text")).toHaveText(MOCK_OAUTH_CLIENT_SECRET);
  await expect(panel).toContainText("Copy it now: it won't be shown again.");
  await panel.getByRole("button", { name: "Copy secret" }).click();
  expect(await page.evaluate("navigator.clipboard.readText()")).toBe(MOCK_OAUTH_CLIENT_SECRET);
  await expect(page.getByText("4 clients")).toBeVisible();

  const row = list.locator(":scope > li", { hasText: "Tracker" });
  await expect(row.locator(".client__scope")).toHaveText(["tracker:read", "tracker:write"]);
  await expect(row.getByText("Account status")).toBeVisible();
  await expect(row.getByText("Read-only")).toHaveCount(0);
  expect(api.dbOauthClients).toMatchObject([
    { id: "taken" },
    {
      id: "tracker",
      name: "Tracker",
      redirectUris: ["https://tracker.example/cb", "http://localhost:5173/cb"],
      scopes: ["read", "write"],
      accountStatus: true
    }
  ]);
  // It's a registered client like the environment's.
  expect(await getFromApi(page, api, "/oauth/clients/tracker")).toEqual({
    status: 200,
    body: { id: "tracker", name: "Tracker", scopes: ["tracker:read", "tracker:write"] }
  });

  await panel.getByRole("button", { name: "I've saved it" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create a client" })).toBeFocused();
  await page.reload();
  await expect(page.getByText(MOCK_OAUTH_CLIENT_SECRET)).toHaveCount(0);
});

test("removing scopes warns first, and strips them from API keys", async ({ page, api }) => {
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  api.hasOauthClient("tracker", { name: "Tracker", scopes: ["read", "write"] });
  api.hasUser("anna", { apiKeys: [{ scopes: ["pastes:read", "tracker:read", "tracker:write"] }] });

  await page.goto("/admin/oauth-clients");
  await page.getByRole("button", { name: "Edit Tracker" }).click();
  await expect(page.getByLabel("Client id")).toHaveCount(0);
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await page.getByLabel("Name", { exact: true }).fill("Tracker app");
  await page.getByLabel("Scopes").fill("write");
  await expect(
    page.getByText("Saving removes tracker:read from every API key that holds it.")
  ).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.locator(".notice")).toHaveText("Tracker app is saved.");
  await expect(page.locator(".notice")).toBeFocused();
  const row = page.locator(".client", { hasText: "Tracker app" });
  await expect(row.locator(".client__scope")).toHaveText(["tracker:write"]);
  expect(keyScopes(api)).toEqual(["pastes:read", "tracker:write"]);
});

test("the superuser rotates a secret and deletes a client after confirming", async ({
  page,
  api
}) => {
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  api.hasOauthClient("tracker", { name: "Tracker", scopes: ["read"] });
  api.hasUser("anna", { apiKeys: [{ scopes: ["pastes:read", "tracker:read"] }] });

  await page.goto("/admin/oauth-clients");
  await page.getByRole("button", { name: "Rotate Tracker's secret" }).click();
  await expect(page.getByText("The current one stops working at once")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Rotate Tracker's secret" })).toBeFocused();

  await page.getByRole("button", { name: "Rotate Tracker's secret" }).click();
  await page.getByRole("button", { name: "Rotate secret", exact: true }).click();
  const panel = page.locator(".token");
  await expect(panel.getByRole("heading", { name: "New secret for Tracker" })).toBeFocused();
  await expect(panel.locator(".token__text")).toHaveText(`${MOCK_OAUTH_CLIENT_SECRET}-1`);

  await page.getByRole("button", { name: "Delete Tracker" }).click();
  await expect(page.locator(".client__confirm")).toContainText(
    "tracker:read is removed from every API key that holds it"
  );
  await page.getByRole("button", { name: "Delete Tracker" }).click();
  await expect(page.locator(".notice")).toHaveText("OAuth client deleted successfully.");
  await expect(page.locator(".notice")).toBeFocused();
  // Its secret no longer works, so it goes too.
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("2 clients")).toBeVisible();
  expect(api.dbOauthClients).toEqual([]);
  expect(keyScopes(api)).toEqual(["pastes:read"]);
});

test("the admin routes refuse to change the environment's clients", async ({ page, api }) => {
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  await page.goto("/admin/oauth-clients");
  await expect(page.getByText("2 clients")).toBeVisible();

  const path = `/admin/oauth-clients/${MOCK_OAUTH_CLIENT.id}`;
  expect((await callApi(page, api, "PATCH", path, { name: "Renamed" })).status).toBe(409);
  expect((await callApi(page, api, "POST", `${path}/secret`, {})).status).toBe(409);
  expect((await callApi(page, api, "DELETE", path, {})).status).toBe(409);
  expect((await callApi(page, api, "DELETE", "/admin/oauth-clients/missing", {})).status).toBe(404);
  expect(
    (await callApi(page, api, "POST", "/admin/oauth-clients", { id: "admin", name: "A" })).status
  ).toBe(400);
});

test("a database client overrides the environment's of the same id until it's deleted", async ({
  page,
  api
}) => {
  api.loggedInAs("vb2007@example.com", "vb2007", { superuser: true });
  api.hasOauthClient(MOCK_OAUTH_CLIENT.id, { name: "Override" });

  await page.goto("/admin/oauth-clients");
  const list = page.getByRole("list", { name: "OAuth clients" });
  await expect(list.locator(":scope > li h3")).toHaveText(["No redirects", "Override"]);

  await page.getByRole("button", { name: "Delete Override" }).click();
  await page.getByRole("button", { name: "Delete Override" }).click();
  await expect(page.locator(".notice")).toHaveText("OAuth client deleted successfully.");
  // The list reloads: the environment's comes back, read-only.
  await expect(list.locator(":scope > li h3")).toHaveText(["No redirects", MOCK_OAUTH_CLIENT.name]);
  await expect(list.getByText("Read-only")).toHaveCount(2);
});
