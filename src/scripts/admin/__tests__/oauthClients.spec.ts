import { describe, expect, it } from "vitest";
import { Limits } from "@/constants/limits";
import { Messages } from "@/constants/messages";
import {
  oauthClientIdError,
  oauthClientNameError,
  redirectUrisError,
  removedAppScopes,
  scopesError,
  scopesOf,
  urisOf
} from "@/scripts/admin/oauthClients";

describe("oauthClients", () => {
  it("reserves the API key scopes' first parts, lowercased", () => {
    expect(Limits.OauthClient.reservedIds).toEqual([
      "account",
      "pastes",
      "shorturls",
      "uploads",
      "admin"
    ]);
  });

  it("splits redirect URIs on white space only, and scopes on commas too", () => {
    expect(urisOf("  https://a.example/cb?x=1,2\n\nhttp://localhost:3000/cb ")).toEqual([
      "https://a.example/cb?x=1,2",
      "http://localhost:3000/cb"
    ]);
    expect(scopesOf(" read, write\nsubmit ,")).toEqual(["read", "write", "submit"]);
    expect(urisOf("")).toEqual([]);
  });

  it.each([
    ["app", ""],
    ["  my-app-2 ", ""],
    ["0x", ""],
    ["a".repeat(64), ""],
    ["", Messages.Admin.oauthClientIdInvalid],
    ["a".repeat(65), Messages.Admin.oauthClientIdInvalid],
    ["-app", Messages.Admin.oauthClientIdInvalid],
    ["App", Messages.Admin.oauthClientIdInvalid],
    ["my_app", Messages.Admin.oauthClientIdInvalid],
    ["shorturls", Messages.Admin.oauthClientIdReserved("shorturls")],
    ["admin", Messages.Admin.oauthClientIdReserved("admin")]
  ])("checks the id %o", (id, error) => {
    expect(oauthClientIdError(id)).toBe(error);
  });

  it("wants a name that isn't blank", () => {
    expect(oauthClientNameError("  ")).toBe(Messages.Admin.oauthClientNameMissing);
    expect(oauthClientNameError(" App ")).toBe("");
  });

  it.each([
    ["", ""],
    ["https://app.example/cb\nhttp://localhost/cb http://127.0.0.1:8080/x http://[::1]/y", ""],
    ["http://app.example/cb", "http://app.example/cb"],
    ["https://app.example/cb#top", "https://app.example/cb#top"],
    ["https://app.example/cb not-a-url", "not-a-url"],
    ["ftp://localhost/cb", "ftp://localhost/cb"]
  ])("checks the redirect URIs %o", (text, refused) => {
    expect(redirectUrisError(text)).toBe(
      refused && Messages.Admin.oauthRedirectUriInvalid(refused)
    );
  });

  it("checks each scope is a name, listed once", () => {
    expect(scopesError("")).toBe("");
    expect(scopesError("read write")).toBe("");
    expect(scopesError("read Write")).toBe(Messages.Admin.oauthScopeInvalid("Write"));
    expect(scopesError("read write read")).toBe(Messages.Admin.oauthScopeRepeated("read"));
  });

  it("names the app scopes an edit takes away", () => {
    expect(removedAppScopes("app", ["read", "write", "submit"], ["write", "new"])).toEqual([
      "app:read",
      "app:submit"
    ]);
    expect(removedAppScopes("app", ["read"], ["read"])).toEqual([]);
  });

  it("words the scope removal warning for one or more scopes", () => {
    expect(Messages.Admin.oauthScopesRemoved(["app:read"])).toBe(
      "Saving removes app:read from every API key that holds it."
    );
    expect(Messages.Admin.oauthScopesRemoved(["app:read", "app:write"])).toBe(
      "Saving removes app:read, app:write from every API key that holds them."
    );
  });
});
