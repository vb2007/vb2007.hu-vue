import { HttpMethod } from "@/constants/http";
import { defineEndpoint, type NoBody } from "@/scripts/api/endpoint";
import type {
  AdminOauthClientsResponse,
  AdminPasteListQuery,
  AdminPastesResponse,
  AdminShortUrlListQuery,
  AdminShortUrlsResponse,
  AdminStatsResponse,
  AdminUploadsResponse,
  AdminUserListQuery,
  AdminUserResponse,
  AdminUsersResponse,
  AdminUserUpdateResponse,
  ClearRateLimitsBody,
  ClearRateLimitsResponse,
  CreateOauthClientBody,
  CreateOauthClientResponse,
  LogoutUserResponse,
  MailBudgetResponse,
  OauthClientResponse,
  OauthClientSecretResponse,
  PendingRegistrationListQuery,
  PendingRegistrationsResponse,
  RenameUserBody,
  RenameUserResponse,
  RevokeApiKeysResponse,
  SetSuspensionBody,
  SetUploadMaxFileSizeBody,
  SetUploadQuotaBody,
  SuspensionResponse,
  UpdateOauthClientBody,
  UpdateSettingsBody,
  UpdateSettingsResponse
} from "@/types/api/admin";
import type {
  ApiKeysResponse,
  ApiKeyTokenResponse,
  CreateApiKeyBody,
  RotateApiKeyBody
} from "@/types/api/apiKeys";
import type {
  EmailBody,
  GithubLinkResponse,
  GithubPasswordBody,
  LoginBody,
  PasswordResetConfirmBody,
  PasswordResetLinkBody,
  RegisterBody,
  RegisterVerifyBody,
  UsernameAvailableQuery,
  UsernameAvailableResponse
} from "@/types/api/auth";
import type { MessageResponse } from "@/types/api/common";
import type {
  MfaLinkBody,
  MfaMethodsResponse,
  MfaPasswordBody,
  MfaRecoveryCodesResponse,
  MfaRequiredResponse,
  MfaTurnOnResponse,
  MfaVerifyBody,
  TotpConfirmBody,
  TotpSetupResponse
} from "@/types/api/mfa";
import type { AuthorizeBody, AuthorizeResponse, OauthClient } from "@/types/api/oauth";
import type { SharexUploader } from "@/types/api/sharex";
import type {
  CreatePasteBody,
  PasteDeletedResponse,
  PasteListQuery,
  PasteResponse,
  PasteSavedResponse,
  PastesResponse,
  UpdatePasteBody
} from "@/types/api/pastebin";
import type {
  AddPasskeyBody,
  PasskeyAddedResponse,
  PasskeyLoginBody,
  PasskeysResponse,
  RenamePasskeyBody
} from "@/types/api/passkeys";
import type {
  ShortenUrlBody,
  ShortenUrlResponse,
  ShortUrlListQuery,
  ShortUrlLookupResponse,
  ShortUrlsResponse
} from "@/types/api/shortener";
import type {
  ChunkedUploadCreated,
  UpdateUploadBody,
  UploadDeletedResponse,
  UploadFileFields,
  UploadListQuery,
  UploadResponse,
  UploadSavedResponse,
  UploadsResponse,
  UploadUsage
} from "@/types/api/uploads";
import type {
  ChangeEmailBody,
  ChangePasswordBody,
  ConfirmEmailBody,
  DeleteUserBody,
  SetPasswordBody,
  UserDetails
} from "@/types/api/user";

/** Baked in at build time; tests pin it to `https://api.test`. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL;

/**
 * Every API route the site calls, grouped like the API's routers, one entry per method and path.
 * Paths are written like the API's Express routes, so they can be checked against them as is.
 */
export class Endpoints {
  static readonly Auth = class {
    static readonly register = defineEndpoint<RegisterBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/register",
      credentials: false
    });
    /** Sends the registration code again (vb2007/vb2007.hu-api#30). */
    static readonly registerResend = defineEndpoint<EmailBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/register/resend",
      credentials: false
    });
    /** The e-mailed code finishes registering and starts a session (vb2007/vb2007.hu-api#28). */
    static readonly registerVerify = defineEndpoint<RegisterVerifyBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/register/verify",
      credentials: true
    });
    /** `?username=` says whether a username is free (vb2007/vb2007.hu-api#233). */
    static readonly usernameAvailable = defineEndpoint<
      undefined,
      UsernameAvailableResponse,
      UsernameAvailableQuery
    >()({
      method: HttpMethod.Get,
      path: "/auth/username-available",
      credentials: false
    });
    /** A 200 with the session, or a 202 when the account has a second step (vb2007/vb2007.hu-api#448). */
    static readonly login = defineEndpoint<LoginBody, MessageResponse | MfaRequiredResponse>()({
      method: HttpMethod.Post,
      path: "/auth/login",
      credentials: true
    });
    static readonly logout = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/logout",
      credentials: true,
      redirect: "manual"
    });
    /** E-mails a password reset code (vb2007/vb2007.hu-api#163). */
    static readonly passwordReset = defineEndpoint<EmailBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/password-reset",
      credentials: false
    });
    /** The code with the new password (vb2007/vb2007.hu-api#163). */
    static readonly passwordResetConfirm = defineEndpoint<
      PasswordResetConfirmBody,
      MessageResponse
    >()({
      method: HttpMethod.Post,
      path: "/auth/password-reset/confirm",
      credentials: false
    });
    /** The mailed link's token with the new password (vb2007/vb2007.hu-api#256). */
    static readonly passwordResetConfirmLink = defineEndpoint<
      PasswordResetLinkBody,
      MessageResponse
    >()({
      method: HttpMethod.Post,
      path: "/auth/password-reset/confirm-link",
      credentials: false
    });
    /** GitHub login (vb2007/vb2007.hu-api#128): a browser navigation, not a fetch call. */
    static readonly github = defineEndpoint()({
      method: HttpMethod.Get,
      path: "/auth/github",
      credentials: false
    });
    /**
     * Starts linking GitHub (vb2007/vb2007.hu-api#243): an account with a password sends it, and
     * gets back the GitHub URL to navigate to. An account without one sends none, and relinks so
     * GitHub confirms it's them (vb2007/vb2007.hu-api#534).
     */
    static readonly githubStartLink = defineEndpoint<
      GithubPasswordBody | NoBody,
      GithubLinkResponse
    >()({
      method: HttpMethod.Post,
      path: "/auth/github/link",
      credentials: true
    });
    /** Unlinks GitHub (vb2007/vb2007.hu-api#134), confirmed with the password (#243). */
    static readonly githubUnlink = defineEndpoint<GithubPasswordBody, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/auth/github/link",
      credentials: true
    });
    /*
     * A login's second step (vb2007/vb2007.hu-api#448). Each needs the `__Host-VB-MFA` cookie the
     * login set, so it sends the cookies, and answers 403 once the step expired.
     */
    /** The methods the waiting step takes, e.g. back from a GitHub login with `?mfa=required`. */
    static readonly mfaMethods = defineEndpoint<undefined, MfaMethodsResponse>()({
      method: HttpMethod.Get,
      path: "/auth/mfa",
      credentials: true
    });
    /** Mails a login code and link, a 202 (one a minute, `Limits.Mfa.emailsPerDay` a day). */
    static readonly mfaEmail = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/mfa/email",
      credentials: true
    });
    /** A method's answer; a 200 starts the session like a login without MFA. */
    static readonly mfaVerify = defineEndpoint<MfaVerifyBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/mfa/verify",
      credentials: true
    });
    /** The mailed link's token, in place of its code. */
    static readonly mfaVerifyLink = defineEndpoint<MfaLinkBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/mfa/verify-link",
      credentials: true
    });
    /**
     * A passkey as the second step (vb2007/vb2007.hu-api#484): request options bound to the
     * waiting step's cookie, for `navigator.credentials.get()`.
     */
    static readonly mfaPasskeyOptions = defineEndpoint<
      undefined,
      PublicKeyCredentialRequestOptionsJSON
    >()({
      method: HttpMethod.Post,
      path: "/auth/mfa/passkey/options",
      credentials: true
    });
    /**
     * Logging in with a passkey (vb2007/vb2007.hu-api#446): request options whose challenge waits
     * in a cookie, so it goes along.
     */
    static readonly passkeyOptions = defineEndpoint<
      undefined,
      PublicKeyCredentialRequestOptionsJSON
    >()({
      method: HttpMethod.Post,
      path: "/auth/passkey/options",
      credentials: true
    });
    /** The passkey's answer; a 200 starts the session and skips any second step. */
    static readonly passkeyLogin = defineEndpoint<PasskeyLoginBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/auth/passkey",
      credentials: true
    });
  };

  static readonly User = class {
    static readonly get = defineEndpoint<undefined, UserDetails>()({
      method: HttpMethod.Get,
      path: "/user",
      credentials: true
    });
    /** Deletes the account (vb2007/vb2007.hu-api#164). */
    static readonly remove = defineEndpoint<DeleteUserBody, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/user",
      credentials: true
    });
    /** Sets a password on an account that has none. */
    static readonly setPassword = defineEndpoint<SetPasswordBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/user/password",
      credentials: true
    });
    /** Changes the password (vb2007/vb2007.hu-api#161). */
    static readonly changePassword = defineEndpoint<ChangePasswordBody, MessageResponse>()({
      method: HttpMethod.Patch,
      path: "/user/password",
      credentials: true
    });
    /** The new address with the current password (vb2007/vb2007.hu-api#162). */
    static readonly changeEmail = defineEndpoint<ChangeEmailBody, MessageResponse>()({
      method: HttpMethod.Patch,
      path: "/user/email",
      credentials: true
    });
    /** The code sent to the new address switches to it (vb2007/vb2007.hu-api#215). */
    static readonly confirmEmail = defineEndpoint<ConfirmEmailBody, MessageResponse>()({
      method: HttpMethod.Post,
      path: "/user/email/confirm",
      credentials: true
    });
    /** Turns e-mail MFA on (vb2007/vb2007.hu-api#448); the first method brings recovery codes. */
    static readonly mfaEmailOn = defineEndpoint<MfaPasswordBody, MfaTurnOnResponse>()({
      method: HttpMethod.Put,
      path: "/user/mfa/email",
      credentials: true
    });
    static readonly mfaEmailOff = defineEndpoint<MfaPasswordBody, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/user/mfa/email",
      credentials: true
    });
    /**
     * An authenticator app (vb2007/vb2007.hu-api#447): a new secret, which works once its first code
     * is confirmed (with TOTP on, the old one works until then); the first method brings recovery codes.
     */
    static readonly mfaTotpSetup = defineEndpoint<MfaPasswordBody, TotpSetupResponse>()({
      method: HttpMethod.Post,
      path: "/user/mfa/totp",
      credentials: true
    });
    static readonly mfaTotpConfirm = defineEndpoint<TotpConfirmBody, MfaTurnOnResponse>()({
      method: HttpMethod.Post,
      path: "/user/mfa/totp/confirm",
      credentials: true
    });
    static readonly mfaTotpOff = defineEndpoint<MfaPasswordBody, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/user/mfa/totp",
      credentials: true
    });
    /** A new set of recovery codes (vb2007/vb2007.hu-api#482), `409` without an MFA method on. */
    static readonly mfaRecoveryCodes = defineEndpoint<MfaPasswordBody, MfaRecoveryCodesResponse>()({
      method: HttpMethod.Post,
      path: "/user/mfa/recovery-codes",
      credentials: true
    });
    /** The account's passkeys (vb2007/vb2007.hu-api#446). */
    static readonly passkeys = defineEndpoint<undefined, PasskeysResponse>()({
      method: HttpMethod.Get,
      path: "/user/passkeys",
      credentials: true
    });
    /** A new passkey's creation options, once it's confirmed to be the owner; 409 at the cap. */
    static readonly passkeyOptions = defineEndpoint<
      MfaPasswordBody,
      PublicKeyCredentialCreationOptionsJSON
    >()({
      method: HttpMethod.Post,
      path: "/user/passkeys/options",
      credentials: true
    });
    static readonly addPasskey = defineEndpoint<AddPasskeyBody, PasskeyAddedResponse>()({
      method: HttpMethod.Post,
      path: "/user/passkeys",
      credentials: true
    });
    /** Renaming needs no password: the name is only a label. */
    static readonly renamePasskey = defineEndpoint<RenamePasskeyBody, MessageResponse>()({
      method: HttpMethod.Patch,
      path: "/user/passkeys/:id",
      credentials: true
    });
    static readonly removePasskey = defineEndpoint<MfaPasswordBody, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/user/passkeys/:id",
      credentials: true
    });
    /** The account's API keys (vb2007/vb2007.hu-api#511), without their tokens. Session only. */
    static readonly apiKeys = defineEndpoint<undefined, ApiKeysResponse>()({
      method: HttpMethod.Get,
      path: "/user/api-keys",
      credentials: true
    });
    /** Confirmed like an MFA setting; the answer carries the token, shown only then. */
    static readonly createApiKey = defineEndpoint<CreateApiKeyBody, ApiKeyTokenResponse>()({
      method: HttpMethod.Post,
      path: "/user/api-keys",
      credentials: true
    });
    /** A new token for the key, the old one stopping at once; confirmed the same way. */
    static readonly rotateApiKey = defineEndpoint<RotateApiKeyBody, ApiKeyTokenResponse>()({
      method: HttpMethod.Post,
      path: "/user/api-keys/:id/rotate",
      credentials: true
    });
    /** Deleting needs no confirmation. */
    static readonly removeApiKey = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/user/api-keys/:id",
      credentials: true
    });
  };

  static readonly ShortUrl = class {
    /**
     * The API's own redirect, still the fallback of the site's /r/:code page: a browser
     * navigation (`apiUrl`), not a fetch call.
     */
    static readonly redirect = defineEndpoint()({
      method: HttpMethod.Get,
      path: "/r/:shortenedUrl",
      credentials: false
    });
    /** Resolves a short code to its target as JSON (vb2007/vb2007.hu-api#75). */
    static readonly lookup = defineEndpoint<undefined, ShortUrlLookupResponse>()({
      method: HttpMethod.Get,
      path: "/shortenUrl/:shortenedUrl",
      credentials: false
    });
    /** Shortens a URL (vb2007/vb2007.hu-api#278). */
    static readonly create = defineEndpoint<ShortenUrlBody, ShortenUrlResponse>()({
      method: HttpMethod.Post,
      path: "/shortenUrl",
      credentials: true
    });
    /** The logged-in user's own short links (vb2007/vb2007.hu-api#285). */
    static readonly list = defineEndpoint<undefined, ShortUrlsResponse, ShortUrlListQuery>()({
      method: HttpMethod.Get,
      path: "/shortenUrls",
      credentials: true
    });
    /** Deletes a short link: the owner their own, the superuser any (vb2007/vb2007.hu-api#278). */
    static readonly remove = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/shortenUrl/:shortenedUrl",
      credentials: true
    });
  };

  static readonly Pastebin = class {
    static readonly list = defineEndpoint<undefined, PastesResponse, PasteListQuery>()({
      method: HttpMethod.Get,
      path: "/pastes/:username",
      credentials: true
    });
    static readonly get = defineEndpoint<undefined, PasteResponse>()({
      method: HttpMethod.Get,
      path: "/paste/:id",
      credentials: true
    });
    static readonly create = defineEndpoint<CreatePasteBody, PasteSavedResponse>()({
      method: HttpMethod.Post,
      path: "/paste",
      credentials: true
    });
    /** Changes the language (vb2007/vb2007.hu-api#124). */
    static readonly update = defineEndpoint<UpdatePasteBody, PasteSavedResponse>()({
      method: HttpMethod.Patch,
      path: "/paste/:id",
      credentials: true
    });
    static readonly remove = defineEndpoint<undefined, PasteDeletedResponse>()({
      method: HttpMethod.Delete,
      path: "/paste/:id",
      credentials: true
    });
  };

  /** The logged-in user's file uploads (vb2007/vb2007.hu-api#81 to #87). */
  static readonly Uploads = class {
    static readonly list = defineEndpoint<undefined, UploadsResponse, UploadListQuery>()({
      method: HttpMethod.Get,
      path: "/uploads",
      credentials: true
    });
    static readonly usage = defineEndpoint<undefined, UploadUsage>()({
      method: HttpMethod.Get,
      path: "/uploads/usage",
      credentials: true
    });
    /** The owner's or the superuser's: a private one comes with a newly signed link. */
    static readonly get = defineEndpoint<undefined, UploadResponse>()({
      method: HttpMethod.Get,
      path: "/upload/:id",
      credentials: true
    });
    /** Multipart form fields; sent with XMLHttpRequest for its progress events, not `apiRequest`. */
    static readonly upload = defineEndpoint<UploadFileFields, UploadSavedResponse>()({
      method: HttpMethod.Post,
      path: "/upload",
      credentials: true
    });
    /**
     * Starts a tus 1.0.0 upload in chunks (vb2007/vb2007.hu-api#641), for files Cloudflare won't
     * pass in one request. tus-js-client sends it and the session's `HEAD`, `PATCH` and `DELETE`
     * to the `Location` it answers with, not `apiRequest`.
     */
    static readonly chunked = defineEndpoint<undefined, ChunkedUploadCreated>()({
      method: HttpMethod.Post,
      path: "/upload/chunked",
      credentials: true
    });
    static readonly update = defineEndpoint<UpdateUploadBody, UploadSavedResponse>()({
      method: HttpMethod.Patch,
      path: "/upload/:id",
      credentials: true
    });
    static readonly remove = defineEndpoint<undefined, UploadDeletedResponse>()({
      method: HttpMethod.Delete,
      path: "/upload/:id",
      credentials: true
    });
  };

  /** First-party apps (vb2007/vb2007.hu-api#575, #577): app scopes and "Sign in with vb2007.hu". */
  static readonly OAuth = class {
    /** An OAuth client's public details, its name and app scopes; `404` for an unknown client. */
    static readonly client = defineEndpoint<undefined, OauthClient>()({
      method: HttpMethod.Get,
      path: "/oauth/clients/:clientId",
      credentials: false
    });
    /**
     * The user's answer on the authorize page, session only: `redirectTo` is where the browser goes
     * next (the app's vetted `redirect_uri`), `400` for a request the API won't vet.
     */
    static readonly authorize = defineEndpoint<AuthorizeBody, AuthorizeResponse>()({
      method: HttpMethod.Post,
      path: "/oauth/authorize",
      credentials: true
    });
  };

  /**
   * The ShareX custom uploaders (vb2007/vb2007.hu-api#573), keyed like `Sharex.uploaders`: public,
   * each with the token's placeholder, which the site fills in. The token never goes to them.
   */
  static readonly Sharex = class {
    static readonly upload = defineEndpoint<undefined, SharexUploader>()({
      method: HttpMethod.Get,
      path: "/sharex/upload.sxcu",
      credentials: false
    });
    static readonly paste = defineEndpoint<undefined, SharexUploader>()({
      method: HttpMethod.Get,
      path: "/sharex/paste.sxcu",
      credentials: false
    });
    static readonly shorten = defineEndpoint<undefined, SharexUploader>()({
      method: HttpMethod.Get,
      path: "/sharex/shorten.sxcu",
      credentials: false
    });
  };

  /**
   * The API's docs (vb2007/vb2007.hu-api#236), linked in a new tab: browser navigations, not fetch
   * calls. `admin` adds the admin routes, so it needs the superuser's session (a 403 otherwise).
   */
  static readonly Docs = class {
    static readonly index = defineEndpoint()({
      method: HttpMethod.Get,
      path: "/docs",
      credentials: false
    });
    static readonly admin = defineEndpoint()({
      method: HttpMethod.Get,
      path: "/docs/admin",
      credentials: true
    });
  };

  /** The superuser's admin routes (vb2007/vb2007.hu-api#120 to #122). */
  static readonly Admin = class {
    static readonly users = defineEndpoint<undefined, AdminUsersResponse, AdminUserListQuery>()({
      method: HttpMethod.Get,
      path: "/admin/users",
      credentials: true
    });
    static readonly user = defineEndpoint<undefined, AdminUserResponse>()({
      method: HttpMethod.Get,
      path: "/admin/users/:id",
      credentials: true
    });
    static readonly renameUser = defineEndpoint<RenameUserBody, RenameUserResponse>()({
      method: HttpMethod.Patch,
      path: "/admin/users/:id",
      credentials: true
    });
    /** Ends every session of the account; on the superuser's own, theirs too. Its API keys stay. */
    static readonly logoutUser = defineEndpoint<undefined, LogoutUserResponse>()({
      method: HttpMethod.Post,
      path: "/admin/users/:id/logout",
      credentials: true
    });
    /** Deletes every API key of the account, the superuser's own too; the session stays. */
    static readonly revokeUserApiKeys = defineEndpoint<undefined, RevokeApiKeysResponse>()({
      method: HttpMethod.Delete,
      path: "/admin/users/:id/api-keys",
      credentials: true
    });
    /** Deletes the account with its pastes, short links and uploads; never the superuser's own. */
    static readonly deleteUser = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/admin/users/:id",
      credentials: true
    });
    /** Turns off every MFA method and recovery code, deletes the API keys and ends the session; passkeys stay. 409 on the superuser's own. */
    static readonly resetUserMfa = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/admin/users/:id/mfa",
      credentials: true
    });
    static readonly setUploadQuota = defineEndpoint<SetUploadQuotaBody, AdminUserUpdateResponse>()({
      method: HttpMethod.Patch,
      path: "/admin/users/:id/upload-quota",
      credentials: true
    });
    static readonly setUploadMaxFileSize = defineEndpoint<
      SetUploadMaxFileSizeBody,
      AdminUserUpdateResponse
    >()({
      method: HttpMethod.Patch,
      path: "/admin/users/:id/upload-max-file-size",
      credentials: true
    });
    /** Suspending ends the user's session and deletes their API keys; the superuser's own account answers 409. */
    static readonly setSuspension = defineEndpoint<SetSuspensionBody, SuspensionResponse>()({
      method: HttpMethod.Patch,
      path: "/admin/users/:id/suspension",
      credentials: true
    });
    /** Answers like `Uploads.list`, plus whose uploads they are. */
    static readonly userUploads = defineEndpoint<undefined, UploadsResponse, UploadListQuery>()({
      method: HttpMethod.Get,
      path: "/admin/users/:id/uploads",
      credentials: true
    });
    /** Every paste on the site; delete one with `Pastebin.remove`, which lets the superuser through. */
    static readonly pastes = defineEndpoint<undefined, AdminPastesResponse, AdminPasteListQuery>()({
      method: HttpMethod.Get,
      path: "/admin/pastes",
      credentials: true
    });
    /** Every short link on the site; delete one with `ShortUrl.remove`, which lets the superuser through. */
    static readonly shortUrls = defineEndpoint<
      undefined,
      AdminShortUrlsResponse,
      AdminShortUrlListQuery
    >()({
      method: HttpMethod.Get,
      path: "/admin/short-urls",
      credentials: true
    });
    /**
     * Every user's uploads, each with its owner. Edits go through `Uploads.update` and
     * `Uploads.remove`, which let the superuser past the owner check.
     */
    static readonly uploads = defineEndpoint<undefined, AdminUploadsResponse, UploadListQuery>()({
      method: HttpMethod.Get,
      path: "/admin/uploads",
      credentials: true
    });
    static readonly pendingRegistrations = defineEndpoint<
      undefined,
      PendingRegistrationsResponse,
      PendingRegistrationListQuery
    >()({
      method: HttpMethod.Get,
      path: "/admin/pending-registrations",
      credentials: true
    });
    static readonly removePendingRegistration = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/admin/pending-registrations/:id",
      credentials: true
    });
    static readonly clearRateLimits = defineEndpoint<
      ClearRateLimitsBody,
      ClearRateLimitsResponse
    >()({
      method: HttpMethod.Delete,
      path: "/admin/rate-limits",
      credentials: true
    });
    static readonly stats = defineEndpoint<undefined, AdminStatsResponse>()({
      method: HttpMethod.Get,
      path: "/admin/stats",
      credentials: true
    });
    /** The default quota and file size limit, for users without their own. */
    static readonly updateSettings = defineEndpoint<UpdateSettingsBody, UpdateSettingsResponse>()({
      method: HttpMethod.Patch,
      path: "/admin/settings",
      credentials: true
    });
    static readonly mailBudget = defineEndpoint<undefined, MailBudgetResponse>()({
      method: HttpMethod.Get,
      path: "/admin/mail-budget",
      credentials: true
    });
    /** The OAuth clients (vb2007/vb2007.hu-api#650), sorted by id; `env` ones are read-only. */
    static readonly oauthClients = defineEndpoint<undefined, AdminOauthClientsResponse>()({
      method: HttpMethod.Get,
      path: "/admin/oauth-clients",
      credentials: true
    });
    /** Registers a client: `400` for a refused field, `409` for a taken id. */
    static readonly createOauthClient = defineEndpoint<
      CreateOauthClientBody,
      CreateOauthClientResponse
    >()({
      method: HttpMethod.Post,
      path: "/admin/oauth-clients",
      credentials: true
    });
    /** Removed scopes are stripped from API keys too; `409` for an `env` client. */
    static readonly updateOauthClient = defineEndpoint<
      UpdateOauthClientBody,
      OauthClientResponse
    >()({
      method: HttpMethod.Patch,
      path: "/admin/oauth-clients/:id",
      credentials: true
    });
    /** A new secret; the old one stops working at once. `409` for an `env` client. */
    static readonly rotateOauthClientSecret = defineEndpoint<
      undefined,
      OauthClientSecretResponse
    >()({
      method: HttpMethod.Post,
      path: "/admin/oauth-clients/:id/secret",
      credentials: true
    });
    /** Deletes it with its pending codes and tokens, and its app scopes from API keys. */
    static readonly deleteOauthClient = defineEndpoint<undefined, MessageResponse>()({
      method: HttpMethod.Delete,
      path: "/admin/oauth-clients/:id",
      credentials: true
    });
  };
}
