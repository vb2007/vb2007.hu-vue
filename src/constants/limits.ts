import type { ApiKeyScope } from "@/types/api/apiKeys";

/** The API's limits, checked here too so a request that would fail isn't sent. */
export class Limits {
  /** Mirrors the API's `SHORT_URL_MAX_LENGTH`: the URL as sent, in UTF-16 units (JS `.length`). */
  static readonly ShortUrl = class {
    static readonly maxLength: number = 2000;
  };

  static readonly Paste = class {
    static readonly minLength: number = 2;
    static readonly maxLength: number = 10000;
    /** How many characters (code points) of a paste `GET /admin/pastes` sends as its preview. */
    static readonly previewLength: number = 100;
  };

  /**
   * Counted after trimming: the maximum in UTF-16 units (JS `.length`, emoji joiners and a
   * subdivision flag's tags included), the minimum in characters (code points) other than
   * combining marks (`\p{M}`) and a flag's tags, like the API's `usernameFormatError`.
   */
  static readonly Username = class {
    static readonly minLength: number = 2;
    static readonly maxLength: number = 16;
  };

  /** Counted in characters, not UTF-16 units. */
  static readonly Password = class {
    static readonly minLength: number = 8;
    static readonly maxLength: number = 128;
  };

  /** Counted after trimming and lowercasing, like the API's `isValidEmail`. */
  static readonly Email = class {
    static readonly maxLength: number = 254;
    /** The part before the @. */
    static readonly localPartMaxLength: number = 64;
  };

  /** What the API's 503 for its used-up daily mail limit promises (vb2007/vb2007.hu-api#468). */
  static readonly Mail = class {
    /**
     * The longest wait its 503 can name: `retryAfter` is the seconds until the next UTC midnight,
     * so never more than a day.
     */
    static readonly budgetMaxWaitSeconds: number = 24 * 60 * 60;
  };

  /** The codes the API mails to confirm an address or reset a password. */
  static readonly Code = class {
    static readonly digits: number = 6;
    /** The API mails at most one code a minute per address or account. */
    static readonly cooldownSeconds: number = 60;
    /** How long a code works after it's sent, by what it confirms. */
    static readonly registerValidMinutes: number = 15;
    static readonly emailChangeValidMinutes: number = 15;
    static readonly passwordResetValidMinutes: number = 30;
    /**
     * The token in a mailed reset link (vb2007/vb2007.hu-api#256): the account's 24-hex id, a dot,
     * and a 43-character base64url secret. It works as long as the code.
     */
    static readonly resetLinkToken: RegExp = /^[0-9a-f]{24}\.[\w-]{43}$/;
    /**
     * The window for wrong codes (the API's `FAILED_ATTEMPTS_WINDOW_MS`, vb2007/vb2007.hu-api#254).
     * A longer wait is the daily cap of rejected codes per address, which a new code doesn't lift.
     */
    static readonly failedChecksWindowSeconds: number = 15 * 60;
    /** Wrong codes one account may send within `failedChecksWindowSeconds` (the API's `FAILED_ATTEMPTS_PER_ACCOUNT`). */
    static readonly failedChecksPerAccount: number = 10;
    /** Wrong codes a day for one address, per kind of code, before even the right one is refused (vb2007/vb2007.hu-api#257). */
    static readonly failedChecksPerDay: number = 20;
    /** E-mail change codes mailed for one account in 24 hours, counted from the first (vb2007/vb2007.hu-api#524). */
    static readonly emailChangeCodesPerDay: number = 10;
  };

  static readonly Github = class {
    /**
     * Setting the first password (vb2007/vb2007.hu-api#183) and deleting an account without one
     * (vb2007/vb2007.hu-api#245) need a GitHub login or relink at most this long ago. A delete sent
     * to GitHub to confirm is remembered for as long.
     */
    static readonly reauthMinutes: number = 10;
    /** How long a GitHub login started here can come back (the API's `GITHUB_OAUTH_MINUTES`). */
    static readonly loginMinutes: number = 10;
  };

  static readonly Mfa = class {
    /** A login's second step works this long and for this many tries, shared by every method. */
    static readonly challengeMinutes: number = 10;
    static readonly challengeAttempts: number = 5;
    /** Login codes mailed to one account a day. */
    static readonly emailsPerDay: number = 10;
    /** A TOTP setup waits this long and this many tries for its first code. */
    static readonly totpSetupMinutes: number = 10;
    static readonly totpSetupAttempts: number = 5;
    /** An authenticator app shows a new code this often. */
    static readonly totpPeriodSeconds: number = 30;
    static readonly recoveryCodes: number = 10;
    /** Security notice e-mails to one account a day. */
    static readonly securityNoticesPerDay: number = 10;
  };

  /** The name is counted after trimming, in characters (code points), like the API's `passkeyNameError`. */
  static readonly Passkey = class {
    static readonly perAccount: number = 10;
    static readonly nameMaxLength: number = 64;
  };

  /**
   * API keys (vb2007/vb2007.hu-api#511): the API's `API_KEYS_MAX`, `API_KEY_NAME_MAX_LENGTH` (the
   * name counted like a passkey's), `API_KEY_EXPIRY_*` in whole days, and `API_KEY_SCOPES` in its
   * order, the `admin:` ones last.
   */
  static readonly ApiKeys = class {
    static readonly perAccount: number = 10;
    static readonly nameMaxLength: number = 64;
    static readonly expiryMinDays: number = 1;
    static readonly expiryMaxDays: number = 365;
    static readonly expiryDefaultDays: number = 90;
    static readonly scopes = [
      "account:read",
      "account:write",
      "pastes:read",
      "pastes:write",
      "shortUrls:read",
      "shortUrls:write",
      "uploads:read",
      "uploads:write",
      "admin:read",
      "admin:write"
    ] as const satisfies readonly ApiKeyScope[];
  };

  /**
   * The admin's OAuth clients (vb2007/vb2007.hu-api#650), like the API's `oauthClients` checks: an
   * id or scope is a name of lowercase letters, digits and hyphens that starts with a letter or
   * digit, and an id can't be the first part of an API key scope, compared lowercased.
   */
  static readonly OauthClient = class {
    static readonly nameMaxLength: number = 64;
    static readonly namePattern: RegExp = /^[a-z0-9][a-z0-9-]{0,63}$/;
    static readonly reservedIds: readonly string[] = [
      ...new Set(Limits.ApiKeys.scopes.map((scope) => scope.split(":")[0].toLowerCase()))
    ];
    /** Hosts a redirect URI may use plain http on. */
    static readonly loopbackHosts: readonly string[] = ["localhost", "127.0.0.1", "[::1]"];
  };

  static readonly Upload = class {
    /**
     * The API's `UPLOAD_JSON_VALIDATION_MAX_BYTES` (vb2007/vb2007.hu-api#529): a file it would store
     * as `.json` (by its trimmed name) over this many bytes isn't read, and gets the unsupported
     * type's 415.
     */
    static readonly jsonMaxBytes: number = 1024 * 1024;
    /** The smallest file size limit the API takes (`isMaxFileSize`, vb2007/vb2007.hu-api#623). */
    static readonly minMaxFileSizeBytes: number = 1;
    /**
     * Files this big go in chunks (vb2007/vb2007.hu-api#640): Cloudflare refuses request bodies over
     * 100 MB, whatever the account's file size limit, so this stays a margin under that.
     */
    static readonly chunkedFromBytes: number = 90 * 1000 * 1000;
    /**
     * One chunk: the API takes at most 64 MB (`CHUNKED_UPLOAD_CHUNK_MAX_BYTES`) and advises 32 MB
     * or less, so a chunk ends well inside its 5-minute request timeout.
     */
    static readonly chunkBytes: number = 32 * 1024 * 1024;
  };

  /** An upload's display name (the API's `isUploadFileName`), checked after trimming. */
  static readonly FileName = class {
    static readonly minLength: number = 1;
    static readonly maxLength: number = 255;
    /** Slashes and control characters. */
    static readonly forbiddenCharacters: RegExp = /[/\\\u0000-\u001f\u007f]/;
  };

  /**
   * The `q` that searches a list: uploads, short links or, for the admin, users. Counted in UTF-16
   * units, untrimmed, like the input's maxlength.
   */
  static readonly Search = class {
    static readonly maxLength: number = 100;
  };
}
