import type { ApiKey } from "@/types/api/apiKeys";
import type {
  BasePagination,
  ListQuery,
  MessageResponse,
  PageQuery,
  Pagination
} from "@/types/api/common";
import type { PasteSortBy } from "@/types/api/pastebin";
import type { OwnShortUrl, ShortUrlSortBy } from "@/types/api/shortener";
import type { Upload, UploadOwner, UploadSortBy } from "@/types/api/uploads";
import type { MfaStatus } from "@/types/api/user";

export type AdminUserSortBy = "usedBytes" | "username" | "createdAt";

/** A user as the admin list returns it (vb2007/vb2007.hu-api#120). */
export interface AdminUser {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  isSuperuser: boolean;
  /** When the user was suspended, or `null` while they aren't (vb2007/vb2007.hu-api#273). */
  suspendedAt: string | null;
  uploads: {
    usedBytes: number;
    count: number;
    quotaBytes: number;
    /** False while the user is on the default quota. */
    hasCustomQuota: boolean;
    /** The largest file the user can upload: their own limit, else the default (vb2007/vb2007.hu-api#623). */
    maxFileSizeBytes: number;
    /** False while the user is on the default file size limit. */
    hasCustomMaxFileSize: boolean;
  };
}

/** `GET /admin/users/:id` (vb2007/vb2007.hu-api#272): one user with their logins and content. */
export interface AdminUserDetails extends AdminUser {
  /** False for an account that only logs in with GitHub. */
  hasPassword: boolean;
  emailVerified: boolean;
  /** The new address while a change waits for its code: null once it expired or its tries ran out. */
  pendingEmail: string | null;
  /** The linked GitHub account's login. */
  githubLogin: string | null;
  /** Which MFA methods are on, like `GET /user`'s (vb2007/vb2007.hu-api#483). */
  mfa: MfaStatus;
  /** How much the user owns; `uploads` is the same as `uploads.count`. */
  counts: { pastes: number; shortUrls: number; uploads: number };
  /** The account's API keys (vb2007/vb2007.hu-api#513), `[]` without any. */
  apiKeys: ApiKey[];
}

/** `GET /admin/users/:id` */
export interface AdminUserResponse {
  user: AdminUserDetails;
}

/** `GET /admin/users` */
export type AdminUserListQuery = ListQuery<AdminUserSortBy> & {
  /** Matches part of the username or the e-mail address, whatever its case. */
  q?: string;
};

/** `GET /admin/users` */
export interface AdminUsersResponse {
  users: AdminUser[];
  pagination: Pagination<AdminUserSortBy>;
}

/** `PATCH /admin/users/:id/upload-quota` (vb2007/vb2007.hu-api#121) */
export interface SetUploadQuotaBody {
  /** Whole bytes, or `null` for the default quota. */
  quotaBytes: number | null;
}

/** `PATCH /admin/users/:id/upload-quota` and `PATCH /admin/users/:id/upload-max-file-size` */
export interface AdminUserUpdateResponse extends MessageResponse {
  user: AdminUser;
}

/** `PATCH /admin/users/:id/upload-max-file-size` (vb2007/vb2007.hu-api#623) */
export interface SetUploadMaxFileSizeBody {
  /** Whole bytes from 1, or `null` for the default limit. */
  maxFileSizeBytes: number | null;
}

/** `PATCH /admin/users/:id` (vb2007/vb2007.hu-api#274): 2 to 16 characters once trimmed. */
export interface RenameUserBody {
  username: string;
}

/** `PATCH /admin/users/:id` */
export interface RenameUserResponse extends MessageResponse {
  user: AdminUser;
}

/** The account an admin action that answers no whole account names. */
export interface AdminUserRef {
  id: string;
  username: string;
}

/**
 * `POST /admin/users/:id/logout` (vb2007/vb2007.hu-api#275): ends the account's session, and so the
 * superuser's own when it's their account. Also a 200 when they weren't logged in. Its API keys
 * keep working (vb2007/vb2007.hu-api#513).
 */
export interface LogoutUserResponse extends MessageResponse {
  user: AdminUserRef;
}

/**
 * `DELETE /admin/users/:id/api-keys` (vb2007/vb2007.hu-api#513): deletes every API key of the
 * account, the superuser's own too, and leaves its session alone.
 */
export interface RevokeApiKeysResponse extends MessageResponse {
  user: AdminUserRef;
  /** How many keys it deleted: 0 when the account had none. */
  revoked: number;
}

/** `PATCH /admin/users/:id/suspension` (vb2007/vb2007.hu-api#273) */
export interface SetSuspensionBody {
  /** `true` suspends the user, ends their session and deletes their API keys; `false` lifts it, deleting them again. */
  suspended: boolean;
}

/** `PATCH /admin/users/:id/suspension` */
export interface SuspensionResponse extends MessageResponse {
  user: AdminUser;
}

/** A paste as `GET /admin/pastes` lists it (vb2007/vb2007.hu-api#277). */
export interface AdminPaste {
  id: string;
  /** A PASTE_LANGUAGES id, or `null` for a paste without one (plain text). */
  language: string | null;
  /** The paste's first 100 characters (code points); the rest stays on `GET /paste/:id`. */
  preview: string;
  addedOn: string;
  /** `null` once the owner's account no longer exists. */
  owner: UploadOwner | null;
}

/** `GET /admin/pastes` */
export type AdminPasteListQuery = ListQuery<PasteSortBy> & {
  /**
   * Matches part of the owner's username or of the language id, whatever its case. The owner part
   * only covers the 100 shortest usernames containing `q` (see `UploadListQuery.q`).
   */
  q?: string;
};

/**
 * `GET /admin/pastes`. Without `q`, `pagination.total` is an estimate from the collection's count
 * metadata, exact apart from right after an unclean database shutdown.
 */
export interface AdminPastesResponse {
  pastes: AdminPaste[];
  pagination: Pagination<PasteSortBy>;
}

/** A short link as `GET /admin/short-urls` lists it (vb2007/vb2007.hu-api#279). */
export interface AdminShortUrl extends OwnShortUrl {
  /** `null` once the owner's account no longer exists. */
  owner: UploadOwner | null;
}

/** `GET /admin/short-urls` */
export type AdminShortUrlListQuery = ListQuery<ShortUrlSortBy> & {
  /**
   * Matches part of the code, the target or the owner's username, whatever its case. The owner part
   * only covers the 100 shortest usernames containing `q` (see `UploadListQuery.q`).
   */
  q?: string;
};

/** `GET /admin/short-urls`. Without `q`, `pagination.total` is an estimate, as on the pastes. */
export interface AdminShortUrlsResponse {
  shortUrls: AdminShortUrl[];
  pagination: Pagination<ShortUrlSortBy>;
}

/** An upload in the admin's site-wide list, with whose it is (vb2007/vb2007.hu-api#280). */
export interface AdminUpload extends Upload {
  /** `null` once the owner's account no longer exists. */
  owner: UploadOwner | null;
}

/**
 * `GET /admin/uploads`: every user's uploads, private ones included. Takes `UploadListQuery`.
 * Without `q` and `visibility`, `pagination.total` is an estimate, as on the pastes.
 */
export interface AdminUploadsResponse {
  uploads: AdminUpload[];
  pagination: Pagination<UploadSortBy>;
}

/** A sign-up waiting for its code (vb2007/vb2007.hu-api#283): only the address is known yet. */
export interface AdminPendingRegistration {
  id: string;
  email: string;
  /** 24 hours after the last `POST /auth/register` for the address. The API lists no later one. */
  expiresAt: string;
}

/** `GET /admin/pending-registrations`: no sort, the newest `expiresAt` first. */
export type PendingRegistrationListQuery = PageQuery & {
  /** Part of the e-mail address. */
  q?: string;
};

/** `GET /admin/pending-registrations` */
export interface PendingRegistrationsResponse {
  pendingRegistrations: AdminPendingRegistration[];
  pagination: BasePagination;
}

/**
 * The API's rate limiters (vb2007/vb2007.hu-api#284), in the order `cleared` lists them: the
 * in-memory ones, then the stored daily counts. Each is keyed by the e-mail, the IP, or both
 * (`loginPerAccount`). The account's own limiters and the stored counts are found through the
 * e-mail only (vb2007/vb2007.hu-api#384): the account's, or a registration waiting for the address.
 * The passkey limiters and the MFA and security-notice counts came with vb2007/vb2007.hu-api#493,
 * the API key one (`apiKeyChecksPerIp`) with vb2007/vb2007.hu-api#514, the e-mail change codes
 * mailed for the account (`emailChangeSends`) with vb2007/vb2007.hu-api#524, the OAuth ones
 * with vb2007/vb2007.hu-api#617: `clientChecksPerIp` keyed by the IP, `authorizationsPerAccount` by
 * the account, and the `…PerClient` ones by the OAuth client's id.
 */
export type RateLimitName =
  | "loginPerIp"
  | "loginPerAccount"
  | "loginPerEmail"
  | "codeChecksPerIp"
  | "codeChecksPerEmail"
  | "resetLinkChecksPerIp"
  | "mailSendsPerIp"
  | "usernameChecksPerIp"
  | "accountCodeChecksPerIp"
  | "accountCodeChecksPerAccount"
  | "passwordChecksPerIp"
  | "passwordChecksPerAccount"
  | "passkeyOptionsPerIp"
  | "passkeyLoginsPerIp"
  | "apiKeyChecksPerIp"
  | "clientChecksPerIp"
  | "accountStatusPerClient"
  | "authorizationsPerAccount"
  | "tokenExchangesPerClient"
  | "inactiveIntrospectionsPerClient"
  | "passwordResetCodeFailures"
  | "emailChangeCodeFailures"
  | "emailChangeSends"
  | "registrationCodeFailures"
  | "mfaCodeFailures"
  | "mfaEmailSends"
  | "securityNotices";

/** `DELETE /admin/rate-limits`: at least one of the three. */
export interface ClearRateLimitsBody {
  email?: string;
  ip?: string;
  /** A registered OAuth client's id, else `400`. */
  clientId?: string;
}

/** `DELETE /admin/rate-limits` */
export interface ClearRateLimitsResponse extends MessageResponse {
  /** The limiters that were counting for the key and are emptied now; empty when none was. */
  cleared: RateLimitName[];
}

/**
 * `GET /admin/stats` (vb2007/vb2007.hu-api#281): the site's totals and its upload settings. The
 * `users`, `pastes` and `shortUrls` totals are estimates from the collections' count metadata,
 * exact apart from right after an unclean database shutdown.
 */
export interface AdminStatsResponse {
  /** Every account, the superuser's included. */
  users: number;
  pastes: number;
  shortUrls: number;
  uploads: {
    total: number;
    public: number;
    /** Uploads without a stored visibility count as private, like everywhere else. */
    private: number;
    /** The sum of every upload's file size. */
    storedBytes: number;
  };
  /** Sign-ups waiting for their e-mail code whose registration hasn't expired yet. */
  pendingRegistrations: number;
  settings: AdminSettings;
}

/**
 * The site's upload defaults in force (vb2007/vb2007.hu-api#620, #621): the superuser's, else the
 * API's `UPLOAD_USER_QUOTA_MB` and `UPLOAD_MAX_FILESIZE`. Never `null`, and nothing says which.
 */
export interface AdminSettings {
  /** The quota of users without one of their own. */
  defaultUploadQuotaBytes: number;
  /** The largest file of users without their own limit (vb2007/vb2007.hu-api#623). */
  maxFileSizeBytes: number;
}

/**
 * `PATCH /admin/settings`: either key or both; one left out keeps its value, and `null` goes back
 * to the API's own default. Nothing is stored when either value is refused.
 */
export type UpdateSettingsBody = { [Key in keyof AdminSettings]?: number | null };

/** `PATCH /admin/settings`: the settings in force after it. */
export interface UpdateSettingsResponse extends MessageResponse {
  settings: AdminSettings;
}

/**
 * `GET /admin/mail-budget` (vb2007/vb2007.hu-api#282): today's mail as this API process counts it,
 * since the last UTC midnight or its last restart, whichever is later.
 */
export interface MailBudgetResponse {
  sentToday: number;
  /** At it, every mail is refused. */
  dailyLimit: number;
  /** From it, the API logs a warning, once a day. */
  warningAt: number;
  /**
   * From it, registration codes and their resends are refused; password reset codes go on until
   * `passwordResetStopsAt`, other mail to existing accounts up to the limit.
   */
  registrationStopsAt: number;
  /**
   * From it, password reset codes are refused too (vb2007/vb2007.hu-api#322); e-mail change codes
   * and the notices go on. It's the limit less a tenth, at or after `registrationStopsAt`.
   */
  passwordResetStopsAt: number;
  /** The next UTC midnight, when `sentToday` starts again from 0. */
  resetsAt: string;
}

/**
 * Where an OAuth client is registered (vb2007/vb2007.hu-api#650): `database` ones are managed here,
 * `env` ones come from the API's environment and are read-only (`409` to every change).
 */
export type OauthClientSource = "database" | "env";

/**
 * An OAuth client as the admin routes answer it: never its secret or hash. Unlike the public
 * `OauthClient`, its `scopes` are bare names (`submit`); a key holds them as `<id>:<scope>`.
 */
export interface AdminOauthClient {
  id: string;
  name: string;
  /** Matched exactly by the authorization flow. May be empty, for a server-to-server client. */
  redirectUris: string[];
  scopes: string[];
  /** Whether it may look up any account's status. */
  accountStatus: boolean;
  source: OauthClientSource;
  /** `null` for an `env` client. */
  createdAt: string | null;
  updatedAt: string | null;
}

/** `GET /admin/oauth-clients`, sorted by id. */
export interface AdminOauthClientsResponse {
  clients: AdminOauthClient[];
}

/** `PATCH /admin/oauth-clients/:id`: any of these, never an empty body (`400`). */
export type UpdateOauthClientBody = Partial<
  Pick<AdminOauthClient, "name" | "redirectUris" | "scopes" | "accountStatus">
>;

/** `POST /admin/oauth-clients`: `409` when the id is taken. */
export interface CreateOauthClientBody extends UpdateOauthClientBody {
  id: string;
  name: string;
}

/** `PATCH /admin/oauth-clients/:id`. */
export interface OauthClientResponse {
  client: AdminOauthClient;
}

/** `POST /admin/oauth-clients/:id/secret`: a new secret, the only time the API shows it. */
export interface OauthClientSecretResponse {
  secret: string;
}

/** `POST /admin/oauth-clients`: the client with its secret, shown this once. */
export interface CreateOauthClientResponse extends OauthClientResponse, OauthClientSecretResponse {}
