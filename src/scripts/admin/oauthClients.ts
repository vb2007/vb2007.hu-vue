import { Limits } from "@/constants/limits";
import { Messages } from "@/constants/messages";

/**
 * The admin's OAuth client form (vb2007/vb2007.hu-api#650): its lists as typed, and hints that
 * mirror the API's checks. The API decides; these only catch what it would refuse.
 */

/** The redirect URIs as typed: one per line (a URI has no spaces), blanks dropped. */
export const urisOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** The scopes as typed: split on spaces, commas and new lines, blanks dropped. */
export const scopesOf = (text: string): string[] => text.split(/[\s,]+/).filter(Boolean);

const isName = (value: string) => Limits.OauthClient.namePattern.test(value);

/** The id's problem, "" when the API would take it. */
export const oauthClientIdError = (id: string): string => {
  const value = id.trim();
  if (!isName(value)) return Messages.Admin.oauthClientIdInvalid;
  return Limits.OauthClient.reservedIds.includes(value)
    ? Messages.Admin.oauthClientIdReserved(value)
    : "";
};

export const oauthClientNameError = (name: string): string =>
  name.trim() ? "" : Messages.Admin.oauthClientNameMissing;

/** Whether the API matches `uri` as a redirect URI: https, or http on a loopback host, no fragment. */
const isRedirectUri = (uri: string): boolean => {
  // Not `URL.canParse`, which needs newer browsers than the build targets.
  try {
    const { protocol, hostname } = new URL(uri);
    const isSecure =
      protocol === "https:" ||
      (protocol === "http:" && Limits.OauthClient.loopbackHosts.includes(hostname));
    return isSecure && !uri.includes("#");
  } catch {
    return false;
  }
};

/** The first redirect URI the API would refuse, named. */
export const redirectUrisError = (text: string): string => {
  const refused = urisOf(text).find((uri) => !isRedirectUri(uri));
  return refused === undefined ? "" : Messages.Admin.oauthRedirectUriInvalid(refused);
};

/** The first scope that isn't a name, or that's listed twice. */
export const scopesError = (text: string): string => {
  const scopes = scopesOf(text);
  const invalid = scopes.find((scope) => !isName(scope));
  if (invalid !== undefined) return Messages.Admin.oauthScopeInvalid(invalid);
  const repeated = scopes.find((scope, index) => scopes.indexOf(scope) !== index);
  return repeated === undefined ? "" : Messages.Admin.oauthScopeRepeated(repeated);
};

/** The app scopes an edit takes away from `id`, as keys hold them (`<id>:<scope>`). */
export const removedAppScopes = (id: string, before: string[], after: string[]): string[] =>
  before.filter((scope) => !after.includes(scope)).map((scope) => `${id}:${scope}`);
