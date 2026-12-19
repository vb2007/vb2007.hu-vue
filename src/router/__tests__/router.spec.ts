import { afterEach, describe, expect, it } from "vitest";
import {
  isNavigationFailure,
  NavigationFailureType,
  type RouteMeta,
  type RouteRecordRaw
} from "vue-router";
import router, { routes } from "@/router";
import { ADMIN_SECTIONS, AdminPaths } from "@/constants/admin";
import { saveGithubReturn, takeGithubReturn } from "@/scripts/authentication/githubReturn";
import { createTestRouter } from "@/__tests__/helpers/mount";

const areaRoute = routes.find((route) => route.path === AdminPaths.overview)!;

/** Every route with its full path, children included, so each one's component gets loaded. */
const flatten = (records: RouteRecordRaw[], base = ""): [string, RouteRecordRaw][] =>
  records.flatMap((route) => {
    const path = route.path.startsWith("/") ? route.path : `${base}/${route.path}`;
    return [[path, route] as [string, RouteRecordRaw], ...flatten(route.children ?? [], path)];
  });

const noindexTags = () => document.head.querySelectorAll('meta[name="robots"]');

/**
 * Starts a navigation to a page whose chunk is still loading, lets a faster one to `fastPath`
 * overtake it, then lets the chunk arrive, so the slow one ends cancelled after the fast one.
 */
async function overtakeSlowPage(meta: RouteMeta, fastPath: string): Promise<void> {
  let loadChunk!: (chunk: { default: object }) => void;
  let chunkRequested!: () => void;
  const requested = new Promise<void>((resolve) => (chunkRequested = resolve));
  const chunk = new Promise<{ default: object }>((resolve) => (loadChunk = resolve));
  const removeRoute = router.addRoute({
    path: "/slow",
    meta,
    component: () => {
      chunkRequested();
      return chunk;
    }
  });

  const stale = router.push("/slow");
  await requested;
  await router.push(fastPath);
  loadChunk({ default: {} });
  const failure = await stale;
  removeRoute();

  expect(isNavigationFailure(failure, NavigationFailureType.cancelled)).toBe(true);
}

describe("router", () => {
  it.each([
    ["home", "/"],
    ["shorten", "/shorten"],
    ["pastebin", "/pastebin"],
    ["upload", "/upload"],
    ["admin", "/admin"],
    ["admin-users", "/admin/users"],
    ["admin-pastes", "/admin/pastes"],
    ["admin-short-links", "/admin/short-links"],
    ["account", "/account"],
    ["account-api-keys", "/account/api-keys"],
    ["account-sharex", "/account/sharex"],
    ["login", "/login"],
    ["register", "/register"],
    ["reset-password", "/reset-password"],
    ["authorize", "/authorize"],
    ["api-error", "/apierror"]
  ])("resolves the %s route to %s", (name, path) => {
    expect(router.resolve({ name }).path).toBe(path);
  });

  it("resolves a paste's page and hands its ID to the view as a prop", () => {
    const resolved = router.resolve({ name: "paste", params: { id: "abc123" } });

    expect(resolved.path).toBe("/pastebin/abc123");
    expect(resolved.matched[0].props.default).toBe(true);
  });

  it("opens a short link's preview with the code and the preview flag", () => {
    const resolved = router.resolve("/r/abc123/preview");
    const props = resolved.matched[0].props.default as (route: typeof resolved) => object;

    expect(resolved.name).toBe("redirect-preview");
    expect(props(resolved)).toEqual({ code: "abc123", preview: true });
  });

  it("opens one user's page for the admin with the user's ID as a prop", () => {
    const resolved = router.resolve({ name: "admin-user", params: { id: "u9" } });

    expect(resolved.path).toBe("/admin/users/u9");
    expect(resolved.matched[0].path).toBe(AdminPaths.overview);
    expect(resolved.matched[1].props.default).toBe(true);
  });

  it("opens one user's uploads for the admin with the user's ID as a prop", () => {
    const resolved = router.resolve({ name: "admin-user-uploads", params: { id: "u9" } });

    expect(resolved.path).toBe("/admin/users/u9/uploads");
    expect(resolved.matched[1].props.default).toBe(true);
  });

  it.each(Object.values(AdminPaths).map((path) => [path]))(
    "puts %s behind the admin area's gate",
    (path) => {
      const [area] = router.resolve(path).matched;

      expect(area.path).toBe(AdminPaths.overview);
      expect(area.components?.default).toBe(areaRoute.component);
    }
  );

  it("has a page for every section the overview lists", () => {
    for (const section of ADMIN_SECTIONS) {
      expect(router.resolve(section.to).matched).toHaveLength(2);
      expect(router.resolve(section.to).name).not.toBe("not-found");
    }
  });

  it("resolves a short link and hands its code to the view as a prop", () => {
    const resolved = router.resolve({ name: "redirect", params: { code: "abc123" } });

    expect(resolved.path).toBe("/r/abc123");
    expect(resolved.matched[0].props.default).toBe(true);
  });

  it.each([
    ["/no-such-page", ["no-such-page"]],
    ["/no/such/page", ["no", "such", "page"]],
    ["/pastebin/abc/extra", ["pastebin", "abc", "extra"]],
    ["/admin/no-such-section", ["admin", "no-such-section"]]
  ])("sends the unknown path %s to the not-found page", (path, segments) => {
    const resolved = router.resolve(path);

    expect(resolved.name).toBe("not-found");
    expect(resolved.params.pathMatch).toEqual(segments);
  });

  it.each([
    ["/pastebin/abc", "paste"],
    ["/r/abc", "redirect"],
    ["/r/abc/preview", "redirect-preview"],
    ["/admin/users/1/uploads", "admin-user-uploads"],
    ["/admin/users/1", "admin-user"],
    ["/admin/users", "admin-users"],
    ["/admin/pastes", "admin-pastes"],
    ["/admin/short-links", "admin-short-links"],
    ["/admin/", "admin"],
    ["/apierror?url=%2Ffoo", "api-error"]
  ])("still resolves %s to its own route, not the catch-all", (path, name) => {
    expect(router.resolve(path).name).toBe(name);
  });

  it.each([
    ["/", "vb2007.hu"],
    ["/shorten", "Shorten · vb2007.hu"],
    ["/pastebin", "Paste · vb2007.hu"],
    ["/pastebin/abc123", "Paste · vb2007.hu"],
    ["/upload", "Upload · vb2007.hu"],
    ["/admin", "Admin · vb2007.hu"],
    ["/admin/users", "Users · vb2007.hu"],
    ["/admin/users/u9", "User · vb2007.hu"],
    ["/admin/users/u9/uploads", "User uploads · vb2007.hu"],
    ["/admin/pastes", "Pastes · vb2007.hu"],
    ["/admin/short-links", "Short links · vb2007.hu"],
    ["/admin/uploads", "Uploads · vb2007.hu"],
    ["/admin/system", "System · vb2007.hu"],
    ["/admin/oauth-clients", "OAuth clients · vb2007.hu"],
    ["/r/abc123", "Short link · vb2007.hu"],
    ["/r/abc123/preview", "Short link preview · vb2007.hu"],
    ["/account", "Account · vb2007.hu"],
    ["/account/api-keys", "API keys · vb2007.hu"],
    ["/account/sharex", "ShareX · vb2007.hu"],
    ["/login", "Log in · vb2007.hu"],
    ["/register", "Register · vb2007.hu"],
    ["/reset-password", "Reset password · vb2007.hu"],
    ["/apierror?url=%2Ffoo", "API route not found · vb2007.hu"],
    ["/no/such/page", "Page not found · vb2007.hu"]
  ])("titles the tab of %s %j", async (path, title) => {
    await router.push(path);

    expect(document.title).toBe(title);
  });

  it("gives every named route but home a title of its own", () => {
    const untitled = flatten(routes)
      .filter(([, route]) => route.name && route.name !== "home" && !route.meta?.title)
      .map(([path]) => path);

    expect(untitled).toEqual([]);
  });

  it("leaves the title alone when a navigation is aborted", async () => {
    await router.push("/shorten");
    const removeGuard = router.beforeEach(() => false);

    await router.push("/login");
    removeGuard();

    expect(router.currentRoute.value.path).toBe("/shorten");
    expect(document.title).toBe("Shorten · vb2007.hu");
  });

  it("keeps the title of the page shown when a slow navigation is overtaken", async () => {
    await router.push("/");

    await overtakeSlowPage({ title: "Slow" }, "/register");

    expect(router.currentRoute.value.path).toBe("/register");
    expect(document.title).toBe("Register · vb2007.hu");
  });

  it("leaves the robots tag alone when a navigation is aborted", async () => {
    await router.push("/no/such/page");
    const removeGuard = router.beforeEach(() => false);

    await router.push("/");
    removeGuard();
    expect(noindexTags()).toHaveLength(1);

    await router.push("/");
    const abortAgain = router.beforeEach(() => false);
    await router.push("/no/such/page");
    abortAgain();

    expect(noindexTags()).toHaveLength(0);
  });

  it("doesn't mark the page shown noindex when a slow noindex page is overtaken", async () => {
    await router.push("/shorten");

    await overtakeSlowPage({ title: "Slow", noindex: true }, "/");

    expect(router.currentRoute.value.path).toBe("/");
    expect(noindexTags()).toHaveLength(0);
    expect(document.title).toBe("vb2007.hu");
  });

  it.each([
    ["the not-found page", "/no/such/page"],
    ["the API's unknown-route page", "/apierror?url=%2Ffoo"]
  ])("keeps %s out of search results until the visitor moves on", async (_page, path) => {
    await router.push(path);
    expect(noindexTags()).toHaveLength(1);
    expect(noindexTags()[0].getAttribute("content")).toBe("noindex");

    // Another noindex page doesn't add a second tag.
    await router.push("/another/missing/page");
    expect(noindexTags()).toHaveLength(1);

    await router.push("/");
    expect(noindexTags()).toHaveLength(0);
    expect(document.title).toBe("vb2007.hu");
  });

  it("marks only the not-found pages and the one-off auth pages noindex", () => {
    const noindex = flatten(routes)
      .filter(([, route]) => route.meta?.noindex)
      .map(([, route]) => route.name);

    expect(noindex).toEqual(["login-mfa", "authorize", "api-error", "not-found"]);
  });

  describe("back from a GitHub login started on the authorize page", () => {
    const AUTHORIZE = "/authorize?client_id=spotdl&state=a%23b";

    /** A page load at `path`, like the API's redirect: a fresh router's first navigation. */
    const load = async (path: string) => {
      const fresh = createTestRouter();
      await fresh.push(path);
      return fresh.currentRoute.value;
    };

    afterEach(() => sessionStorage.clear());

    it("goes back to it when a login lands on home", async () => {
      saveGithubReturn(AUTHORIZE);
      const route = await load("/");

      expect(route.path).toBe("/authorize");
      expect(route.query).toEqual({ client_id: "spotdl", state: "a#b" });
      expect(takeGithubReturn()).toBe("");
    });

    it.each([
      ["?mfa=required", { mfa: "required" }],
      ["?oauthError=accessDenied&other=1", { oauthError: "accessDenied" }]
    ])("goes back to it when a login lands on /login%s, with only that", async (search, query) => {
      saveGithubReturn(AUTHORIZE);
      const route = await load(`/login${search}`);

      expect(route.path).toBe("/authorize");
      expect(route.query).toEqual({ client_id: "spotdl", state: "a#b", ...query });
    });

    it.each([["/"], ["/login?mfa=required"]])(
      "stays on %s reached within the site, forgetting a return left behind",
      async (path) => {
        await router.push("/shorten");
        saveGithubReturn(AUTHORIZE);
        await router.push(path);

        expect(router.currentRoute.value.fullPath).toBe(path);
        expect(takeGithubReturn()).toBe("");
      }
    );

    it("stays on a plain load of Log in, forgetting the return", async () => {
      saveGithubReturn(AUTHORIZE);

      expect((await load("/login")).path).toBe("/login");
      expect(takeGithubReturn()).toBe("");
    });

    it("follows only the authorize page", async () => {
      saveGithubReturn("/account/api-keys");

      expect((await load("/")).path).toBe("/");
      expect(takeGithubReturn()).toBe("");
    });
  });

  it.each(flatten(routes))("loads the component for %s", async (_path, route) => {
    const component =
      "component" in route && typeof route.component === "function"
        ? await (route.component as () => Promise<{ default: unknown }>)()
        : { default: route.component };
    expect(component.default).toBeTruthy();
  });

  describe("back from a GitHub confirmation started elsewhere", () => {
    it.each([
      ["?github=linked", { github: "linked" }],
      ["?oauthError=accessDenied", { oauthError: "accessDenied" }]
    ])("goes on to that page with %s", async (search, query) => {
      saveGithubReturn("/account/api-keys");
      await router.push(`/account${search}`);

      expect(router.currentRoute.value.path).toBe("/account/api-keys");
      expect(router.currentRoute.value.query).toEqual(query);
      expect(takeGithubReturn()).toBe("");
    });

    it("stays on the account page without the relink's query, forgetting the return", async () => {
      await router.push("/");
      saveGithubReturn("/account/api-keys");
      await router.push("/account");

      expect(router.currentRoute.value.path).toBe("/account");
      expect(takeGithubReturn()).toBe("");
    });

    it("follows only a path under the account page", async () => {
      await router.push("/");
      saveGithubReturn("//elsewhere.example/account/");
      await router.push("/account?github=linked");

      expect(router.currentRoute.value.path).toBe("/account");
    });

    it("stays on the account page when nothing was kept", async () => {
      await router.push("/");
      await router.push("/account?github=linked");

      expect(router.currentRoute.value.path).toBe("/account");
    });

    it.each([
      ["?github=linked", { github: "linked" }],
      ["?oauthError=accessDenied", { oauthError: "accessDenied" }]
    ])(
      "comes back with %s and the page's own query, like an API key deep link's",
      async (search, query) => {
        await router.push("/");
        saveGithubReturn(
          "/account/api-keys?newApiKey=1&name=Why?&scopes=pastes%3Aread,uploads%3Aread#top"
        );
        await router.push(`/account${search}`);

        expect(router.currentRoute.value.path).toBe("/account/api-keys");
        expect(router.currentRoute.value.hash).toBe("");
        expect(router.currentRoute.value.query).toEqual({
          newApiKey: "1",
          name: "Why?",
          scopes: "pastes:read,uploads:read",
          ...query
        });
      }
    );

    it("lets the relink's query win over the kept one", async () => {
      await router.push("/");
      saveGithubReturn("/account/api-keys?github=stale&newApiKey=1");
      await router.push("/account?github=linked");

      expect(router.currentRoute.value.query).toEqual({ github: "linked", newApiKey: "1" });
    });
  });

  it("forwards an API key deep link on the account page to the API keys page", async () => {
    await router.push("/");
    await router.push("/account?newApiKey=1&name=Bot&scopes=pastes:read&scopes=uploads:read");

    expect(router.currentRoute.value.path).toBe("/account/api-keys");
    expect(router.currentRoute.value.query).toEqual({
      newApiKey: "1",
      name: "Bot",
      scopes: ["pastes:read", "uploads:read"]
    });
  });
});
