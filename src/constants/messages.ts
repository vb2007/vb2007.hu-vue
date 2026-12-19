import { Limits } from "@/constants/limits";
import { SITE_LOCALE } from "@/constants/locale";
import { formatWait, type WaitUnits } from "@/scripts/utility/durationUtil";
import type { RateLimitName } from "@/types/api/admin";

/**
 * A notice around an address it shows in bold: the text before the address, the punctuation kept
 * with it (it may be empty), and the rest.
 */
export type AddressNotice = readonly [before: string, punctuation: string, after: string];

/**
 * The site's own texts about API calls, like the API's `Responses`: the API's `{ error }` message is
 * shown when it sends one, these otherwise. A `failure` text is followed by the status
 * (e.g. "Failed to load paste: 500"), see `errorMessageFrom`.
 */
export class Messages {
  /** The request never got an answer: offline, DNS, CORS or the API is down. */
  static readonly connectionError: string = "Error connecting to server";
  /** The caller aborted the request, e.g. a check that newer typing replaced; never shown. */
  static readonly requestAborted: string = "The request was aborted";
  /**
   * A submit key held after a rate limiter's 429 (see `useRetryHold`), counting its `retryAfter`
   * down. The key's own verb would read as a promise ("Delete account in 15 min"), so it says this.
   * `units: "long"` spells the units out for the key's accessible name ("Try again in 15 minutes").
   */
  static tryAgainIn(seconds: number, units: WaitUnits = "short"): string {
    return `Try again in ${formatWait(seconds, SITE_LOCALE, units)}`;
  }
  /**
   * The held key's wait in words, read out with the 429's message ("Try again in 23 hours 45
   * minutes."): the counting key is disabled, so a screen reader would never reach it. It's fixed
   * when the hold starts, so it's only in the message for screen readers, not shown beside the key.
   */
  static tryAgainSpoken(seconds: number): string {
    return `${this.tryAgainIn(seconds, "long")}.`;
  }

  static readonly ShortUrl = class {
    static readonly invalidUrl: string = "Invalid URL / URI format.";
    /** The API answers whitespace with `invalidUrl`'s text; these say where it is and what to do. */
    static readonly edgeWhitespace: string = "Remove the space at the start or end of the URL.";
    static readonly innerWhitespace: string = "A URL can't contain spaces: write each one as %20.";
    /** Names the length too, so a pasted link shows how much has to go. */
    static tooLong(length: number, max: number): string {
      return `This URL is ${length.toLocaleString()} characters; the limit is ${max.toLocaleString()}.`;
    }
    static readonly shortenFailed: string = "Failed to shorten URL";
    /**
     * Under the slip when the API answers a repeat with the user's existing link (a 200, not a
     * 201). The site's own words rather than the API's, since it has to say no new link was made.
     */
    static readonly alreadyShortened: string =
      "You've already shortened this URL, so no new link was made.";
    /** Only logged: the page shows the API's error, or falls back to the API's own redirect. */
    static readonly lookupFailed: string = "Failed to resolve short link";
    static readonly listFailed: string = "Failed to load your short links";
    static readonly deleteFailed: string = "Failed to delete short link";
    /** Announced to screen readers once a link is deleted, since its row and key are gone. */
    static deleted(code: string): string {
      return `Deleted ${code}.`;
    }
  };

  static readonly Pastebin = class {
    static readonly loadFailed: string = "Failed to load paste";
    static readonly invalidLink: string = "That isn't a valid paste link.";
    static readonly languageChangeFailed: string = "Failed to change the language";
    static readonly createFailed: string = "Failed to create paste";
    static readonly listFailed: string = "Failed to load your pastes";
    static readonly deleteFailed: string = "Failed to delete paste";
    static tooShort(min: number): string {
      return `A paste needs at least ${min} characters.`;
    }
    static tooLong(max: number): string {
      return `A paste can be at most ${max} characters.`;
    }
  };

  /** Logging in, registering and resetting a password. */
  static readonly Auth = class {
    static readonly userFailed: string = "Failed to load the user";
    static readonly loginFailed: string = "Failed to log in";
    /** Shown when logging in fails without the API's message. */
    static readonly loginUnknownError: string =
      "An unknown error occurred. Please try again later.";
    static readonly sessionNotKept: string =
      "Login succeeded, but your browser didn't keep the session. Please check that cookies are enabled.";
    /**
     * The API's 429 after too many failed logins (vb2007/vb2007.hu-api#204). Like the other held
     * forms' messages it names no wait: the held Log in key counts it down, and the hold reads it out
     * (`tryAgainSpoken`); without a usable `retryAfter` nothing is held, and "later" is all it knows.
     * GitHub login isn't locked out, but only gets into an account it's linked to.
     */
    static readonly loginLockedOut: string =
      "Too many failed attempts. Try again later, or log in with GitHub below if it's linked to your account.";
    /**
     * The API's 403 to a request without a working session (its `Responses.notLoggedIn`): none was
     * sent, or it ended. Other 403s (a wrong password, not the owner) have their own texts, so only
     * this one tells the page it's logged out (see `onSessionRefused`). The register code check
     * reads it too, without a session: there it means the account it just created is gone
     * (see `isLoggedOutAnswer`).
     */
    static readonly notLoggedIn: string = "You must be logged in to perform this action.";
    /** The API turned away a session the page had: expired, ended by a reset, or replaced. */
    static readonly sessionEnded: string =
      "Your session ended, so you're logged out: it expired, the password was reset, or the account was logged in or out elsewhere. Log in again to see your account.";
    /**
     * GitHub login's `?oauthError=accountSuspended` (vb2007/vb2007.hu-api#273): the GitHub account
     * is linked to a suspended one. A password login gets the API's own 403 text instead.
     */
    static readonly githubAccountSuspended: string =
      "The account linked to this GitHub account is suspended: it can't log in until the superuser lifts the suspension.";
    static readonly logoutFailed: string = "Failed to log out";
    static readonly registerFailed: string = "Failed to register";
    /** Shown when registering fails without the API's message. */
    static readonly registerUnknownError: string = "Registration failed. Please try again.";
    /**
     * Under the 503 for the day's used-up registration mail (`ErrorReason.MailBudget`): a GitHub
     * login makes the account without mailing a code, so it still works.
     */
    static readonly registerWithGithubInstead: string =
      "Registering with GitHub below sends no e-mail, so it works now.";
    static readonly usernameCheckFailed: string = "Failed to check the username";
    /** `GET /auth/username-available` said the typed name is taken. */
    static readonly usernameTaken: string = "That username is taken: pick another one.";
    /**
     * The code step's 409 for a name taken since registering: the code works with another, unless
     * it expired or ran out of tries meanwhile (each confirmation spends one).
     */
    static usernameTakenMeanwhile(minutes: number): string {
      return `That username was taken in the meantime: pick another one. Your code works for up to ${minutes} minutes after it was sent.`;
    }
    /**
     * The code step's 403 `notLoggedIn` (vb2007/vb2007.hu-api#430): the account the code created
     * was deleted before the session started, so the code is used up and nothing is left to retry.
     */
    static readonly registrationAccountRemoved: string =
      "Your account was removed before registration finished, so that code is used up. Register again to get a new code.";
    /*
     * The register code step's notices, around the address the code went to: the text before it,
     * the punctuation kept with it, and the rest, so the form can let a long address wrap. The
     * waiting registration only holds the address and code: confirming it registers the username
     * and password in the form (vb2007/vb2007.hu-api#295), so each names the username it creates.
     * `minutes` is how long a register code works.
     */
    /** Register mailed a code. */
    static registerCodeSent(name: string, digits: number, minutes: number): AddressNotice {
      return [
        `A ${digits}-digit code is on its way to`,
        ".",
        `Enter it to register as ${name}; it works for ${minutes} minutes.`
      ];
    }
    /**
     * After a resend. The API answers it the same whether or not a registration is waiting for the
     * address, and whether it mailed a new code, sent nothing inside the minute or kept the code
     * from before after a failed mail: in every case the latest code to reach it is the one that works.
     */
    static registerCodeResent(name: string): AddressNotice {
      return [
        "If a registration is waiting for",
        ",",
        `only the latest code to reach it works: enter it to register as ${name}.`
      ];
    }
    /** "Enter it" for a code that already arrived: nothing was sent. */
    static registerCodeEarlier(name: string, minutes: number): AddressNotice {
      return [
        "Enter the code that was mailed to",
        ".",
        `It works for ${minutes} minutes after sending, and registers you as ${name} with the password you entered.`
      ];
    }
    /** Register refused with the cooldown: a code went to the address moments ago. */
    static registerCodeRecent(name: string): AddressNotice {
      return [
        "Less than a minute ago, a code went to",
        ".",
        `It still works: enter it to register as ${name}.`
      ];
    }
    /** Back from fixing the form with the code typed before, which still works. */
    static registerCodeKept(name: string, minutes: number): AddressNotice {
      return [
        "Your code for",
        "",
        `works for up to ${minutes} minutes after it was sent: confirm it to register as ${name}.`
      ];
    }
    /**
     * After the resend's 503 for the day's mail budget. The API turns the resend away before it
     * looks at the address, so whether a code waits, and whether it's still fresh, is unknown.
     */
    static registerCodeUnsent(name: string, minutes: number): AddressNotice {
      return [
        "Nothing new was sent to",
        ".",
        `If a code reached it in the last ${minutes} minutes, the latest one still works: enter it to register as ${name}.`
      ];
    }
    /**
     * The code step's 409 for an address that has an account: the waiting registration is gone.
     * GitHub login only reaches an account that uses GitHub; resetting the password works for
     * every account, and gives one made with GitHub a password. The register form shows it with
     * "Log in" and "reset the password" as links, so it comes in pieces around them;
     * `accountExists` is the whole text, as read out and as the form tells it apart.
     */
    static readonly accountExistsStart: string = "An account already uses this address.";
    static readonly accountExistsLogIn: string = "Log in";
    static readonly accountExistsMiddle: string =
      "instead (with GitHub if that's how you signed up), or";
    static readonly accountExistsReset: string = "reset the password";
    static readonly accountExists: string = `${this.accountExistsStart} ${this.accountExistsLogIn} ${this.accountExistsMiddle} ${this.accountExistsReset}.`;
    static readonly resetCodeFailed: string = "Failed to send the code";
    static readonly passwordResetFailed: string = "Failed to reset the password";
    /**
     * Back on an address whose reset code is still recent, with no message of the API's to show
     * again (e.g. after a reload). Worded like the API's `passwordResetSent`, without its "just now",
     * since nothing was asked for.
     */
    static readonly resetCodeRecent: string =
      "If an account uses this address, a password reset code was sent to it in the last minute: use the latest one.";
    /**
     * The API's `passwordResetSent` once its minute is over (the resend countdown ended), when it
     * would no longer be true: a code went out, and a later one may have followed.
     */
    static readonly resetCodeSent: string =
      "If an account uses this address, a password reset code was sent to it: use the latest one.";
    /** A reset link whose token can't be one the API mailed. */
    static readonly resetLinkMalformed: string =
      "This reset link isn't complete or was changed: request a new one.";
    /** The API's 400 for a reset link that's used up (its `invalidPasswordResetLink`). */
    static readonly resetLinkRefused: string =
      "The reset link is wrong, expired or already used: request a new one.";
    /** After the API's 429 on a reset link, which doesn't use the link up. */
    static resetLinkStillWorks(validMinutes: number): string {
      return `The link wasn't used up: it works until ${validMinutes} minutes after it was sent.`;
    }
    static readonly invalidEmail: string = "Enter a valid e-mail address.";
    /** An account's own password left out where it's asked for: logging in, or confirming it's them. */
    static readonly passwordMissing: string = "Enter your password.";
    static emailTooLong(max: number): string {
      return `Your e-mail address can't be longer than ${max} characters.`;
    }
    static emailLocalPartTooLong(max: number): string {
      return `The part of your e-mail address before the @ can't be longer than ${max} characters.`;
    }
    static usernameTooShort(min: number, max: number): string {
      return `The username's too short: it must be between ${min} and ${max} characters.`;
    }
    static usernameTooLong(min: number, max: number): string {
      return `The username's too long: it must be between ${min} and ${max} characters.`;
    }
    /**
     * The API's `usernameInvalidCharacters` (vb2007/vb2007.hu-api#319,
     * vb2007/vb2007.hu-api#470).
     */
    static readonly usernameInvalidCharacters: string =
      "The username has invalid characters: it can't contain invisible or control characters, or whitespace other than spaces. If you pasted it, type it again by hand: a pasted space can be a no-break space.";
    /** The hint under every new-password field, and the admin's new username field. */
    static lengthHint(min: number, max: number): string {
      return `${min} to ${max} characters.`;
    }
    static passwordTooShort(min: number, max: number): string {
      return `The password's too short: it must be between ${min} and ${max} characters.`;
    }
    static passwordTooLong(min: number, max: number): string {
      return `The password's too long: it must be between ${min} and ${max} characters.`;
    }
  };

  /** The mailed codes that confirm an address. */
  static readonly EmailCode = class {
    static readonly confirmFailed: string = "Failed to confirm the code";
    static readonly resendFailed: string = "Failed to send a new code";
    /**
     * What the site says in place of the cooldown 429's own message (see `ErrorReason.ResendCooldown`),
     * which names its seconds and would freeze next to the countdown.
     */
    static readonly cooldown: string =
      "A code was sent just now. You can send another once the countdown ends.";
    /**
     * Under a code checks' hold longer than their window: the daily cap of wrong codes, which
     * counts per address, so a new code would be refused too (see `Limits.Code.failedChecksWindowSeconds`).
     */
    static readonly capped: string =
      "A new code won't help: no code is accepted for this address until the wait ends.";
    static invalid(digits: number): string {
      return `Enter the ${digits}-digit code from the e-mail.`;
    }
    /**
     * The register step's resend key while it waits. Like the two below, `units: "long"` spells
     * the units out for the key's accessible name ("Resend in 57 minutes").
     */
    static resendIn(seconds: number, units: WaitUnits = "short"): string {
      return `Resend in ${formatWait(seconds, SITE_LOCALE, units)}`;
    }
    /** The change e-mail form's key. */
    static readonly sendCode: string = "Send code";
    /** What follows `sendCode` while the key waits ("in 57 min"), which may wrap under it. */
    static waitIn(seconds: number, units: WaitUnits = "short"): string {
      return `in ${formatWait(seconds, SITE_LOCALE, units)}`;
    }
    /** The change e-mail form's key while it waits. */
    static sendCodeIn(seconds: number, units: WaitUnits = "short"): string {
      return `${this.sendCode} ${this.waitIn(seconds, units)}`;
    }
    /** The password reset's resend key while it waits. */
    static sendAgainIn(seconds: number, units: WaitUnits = "short"): string {
      return `Send again in ${formatWait(seconds, SITE_LOCALE, units)}`;
    }
  };

  /** The logged-in user's account: password, e-mail, GitHub and deleting it. */
  static readonly Account = class {
    static readonly changePasswordFailed: string = "Failed to change password";
    static readonly setPasswordFailed: string = "Failed to set the password";
    /**
     * How the API's 403 starts when GitHub has to confirm it's the user first: before setting a
     * password (vb2007/vb2007.hu-api#183) or deleting an account without one (vb2007/vb2007.hu-api#245).
     */
    static readonly githubReauthPrefix: string = "Confirm it's you first";
    static readonly changeEmailFailed: string = "Failed to change e-mail";
    static readonly confirmEmailFailed: string = "Failed to confirm e-mail";
    /** A rate limiter's 429 without the API's message. */
    static readonly tooManyRequests: string = "Too many requests: try again later.";
    /** Shown when the API's success has no message of its own. */
    static readonly emailUpdated: string = "E-mail address updated.";
    /** Back from linking GitHub to an account with a password (vb2007/vb2007.hu-api#132). */
    static readonly githubLinked: string = "GitHub is linked. You can log in with it from now on.";
    static readonly githubUnlinked: string =
      "GitHub is unlinked. Log in with your password from now on.";
    /** Once an account made with GitHub has set its first password (vb2007/vb2007.hu-api#155). */
    static readonly passwordSet: string =
      "Your password is set. You can log in with it from now on.";
    /** Why GitHub may come first, for an account without a password. */
    static githubReauthNote(minutes: number): string {
      return `Unless you logged in with GitHub or relinked it in the last ${minutes} minutes, GitHub confirms it's you first.`;
    }
    /**
     * Back from GitHub, which confirmed it's the user, before setting the password or changing
     * two-step login (vb2007/vb2007.hu-api#448) or making an API key (vb2007/vb2007.hu-api#511),
     * which take the same confirmation. The relink always comes back to the account page.
     */
    static githubConfirmed(minutes: number): string {
      return `GitHub confirmed it's you. Within ${minutes} minutes, set your password, change two-step login, or create or rotate an API key.`;
    }
    /** Back from GitHub, which confirmed it's the user asking to delete (vb2007/vb2007.hu-api#245). */
    static deleteGithubConfirmed(minutes: number): string {
      return `GitHub confirmed it's you. Delete the account within ${minutes} minutes.`;
    }
    static readonly deleteFailed: string = "Failed to delete the account";
    static readonly githubUnlinkFailed: string = "Failed to unlink GitHub";
    static readonly githubLinkFailed: string = "Failed to start linking GitHub";
    /**
     * A 400 that took the waiting change away: the code expired, its tries ran out (since
     * vb2007/vb2007.hu-api#463 the API drops the change then), or a password change elsewhere
     * dropped it (vb2007/vb2007.hu-api#474). The refresh can't tell which, so it names them all.
     */
    static codeNoLongerWorks(address: string): string {
      return `${address} wasn't confirmed: its code expired or ran out of tries, or a password change cancelled it. Send a new one with Change e-mail.`;
    }
    /** Any other refusal that took the waiting change away. */
    static notConfirmed(address: string, error: string): string {
      return `${address} wasn't confirmed. ${error}`;
    }
    /**
     * After the API's own "password changed" message, which stays the same when `revokeApiKeys`
     * deleted the keys too (vb2007/vb2007.hu-api#597).
     */
    static readonly apiKeysRevoked: string = "Any API keys you had were revoked.";
    /**
     * After the API's own "password changed" message, when a change waited: changing the password
     * drops it, and its code with it (vb2007/vb2007.hu-api#474).
     */
    static emailChangeCancelled(address: string): string {
      return `The change to ${address} was cancelled, so its code no longer works: get a new one with Change e-mail.`;
    }
    /**
     * `PATCH /user/email`'s logged-out 403 while the page is still logged in: the password or the
     * session changed between the API's check and its store (e.g. in another tab), so nothing was
     * kept or mailed (vb2007/vb2007.hu-api#466). The password typed may be the old one now.
     */
    static readonly emailChangeInterrupted: string =
      "No code was sent: your password or session changed in the meantime, maybe in another tab. Try again with your current password.";
    /**
     * In place of the API's 429 for its daily cap on e-mail change codes (`ErrorReason.EmailChangeLimit`),
     * whose "today" would mislead: the 24 hours count from the account's first code.
     */
    static readonly emailChangeLimit: string = `No code was sent: this account has had ${Limits.Code.emailChangeCodesPerDay} codes in the last 24 hours, the most it can get.`;
    /** After `emailChangeLimit` while a change waits: the cap doesn't touch its code. */
    static readonly emailChangeLimitWaiting: string = "The code already sent still works.";
  };

  /** Two-step login (vb2007/vb2007.hu-api#448): the login's second step and its settings. */
  static readonly Mfa = class {
    static readonly methodsFailed: string = "Failed to load the second step";
    static readonly emailFailed: string = "Failed to send the login code";
    static readonly verifyFailed: string = "Failed to check the code";
    static readonly linkFailed: string = "Failed to log in with the link";
    /**
     * In place of the cooldown 429's own message (`ErrorReason.ResendCooldown`), which names its
     * seconds. The cooldown is the account's, so the code went out for an earlier login (a new login
     * voids it), and nothing was sent for this one.
     */
    static readonly emailCooldown: string =
      "A login code went out less than a minute ago for an earlier login, and it doesn't work for this one. You can send a new code once the countdown ends.";
    static readonly emailSent: string =
      "A code and a link are on their way to your account's e-mail address. Enter the code, or open the link in this browser: it doesn't work in another one.";
    /** The step's limits, shared by every code, link and method. */
    static stepLimits(minutes: number, tries: number): string {
      return `This step works for ${minutes} minutes after your password or GitHub login, with ${tries} tries in all.`;
    }
    /** A wrong answer's tries left (the API's `attemptsLeft`); at 0 the step or setup is over instead. */
    static triesLeft(left: number): string {
      return left === 1 ? "1 try left." : `${left} tries left.`;
    }
    /** None of the methods the API offers is built here yet. */
    static readonly noMethod: string =
      "Your account's second step uses a method this site can't do yet. Ask the site's admin to reset it, then log in again.";
    /** `/login/mfa` opened without a token in its fragment. */
    static readonly linkIncomplete: string =
      "This login link isn't complete: open it again from the e-mail, or log in again.";
    /** After `triesLeft(1)`, on the step and the link's page: what the last try risks. */
    static readonly lastTry: string = "Another wrong answer ends this login.";
    /**
     * The MFA 403's `reason`s (vb2007/vb2007.hu-api#494), in place of the API's one message.
     * `noChallenge` is a browser without the step's cookie: the mailed link opened in another one,
     * or a GitHub login whose step never reached this browser, so it fits both.
     */
    static readonly noChallenge: string =
      "This browser has no login waiting for its second step: log in again. A mailed login link only works in the browser you logged in from.";
    static stepExpired(minutes: number): string {
      return `This login timed out: its second step works for ${minutes} minutes. Log in again.`;
    }
    static triesUsedUp(tries: number): string {
      return `Too many wrong answers: this login used up its ${tries} tries. Log in again.`;
    }
    static readonly stepEnded: string =
      "This login ended: a newer login replaced it, or it already finished. Log in again.";
    /** In place of the API's "E-mail MFA turned on/off", in the account page's own words. */
    static readonly emailOn: string =
      "E-mail codes are on: each login now also takes a code or link from your inbox.";
    /** With an authenticator app or a passkey, which the login opens on: e-mail is another way. */
    static readonly emailOnBesideOthers: string =
      "E-mail codes are on: each login can now also take a code or link from your inbox.";
    static readonly emailOff: string =
      "E-mail codes are off: logins no longer ask for a mailed code.";
    static readonly emailOnFailed: string = "Failed to turn on e-mail codes";
    static readonly emailOffFailed: string = "Failed to turn off e-mail codes";
    /** An authenticator app (vb2007/vb2007.hu-api#447): its codes, at login and to confirm the setup. */
    static totpCodeInvalid(digits: number): string {
      return `Enter the ${digits}-digit code from your authenticator app.`;
    }
    /** At login. A code works once, so one just used (e.g. at the setup) is refused like a wrong one. */
    static totpHint(digits: number, seconds: number): string {
      return `Enter the ${digits}-digit code your authenticator app shows for vb2007.hu. It changes every ${seconds} seconds, and each works once: if it was just used, wait for the next.`;
    }
    static totpSetupHint(digits: number, minutes: number, tries: number): string {
      return `Enter the ${digits}-digit code your app shows for vb2007.hu. This setup works for ${minutes} minutes, with ${tries} tries.`;
    }
    /** The hint at the setup's last try, which stays while the next code is typed. */
    static totpSetupLastTry(digits: number): string {
      return `Enter the ${digits}-digit code your app shows for vb2007.hu. This is your last try: a wrong code ends this setup.`;
    }
    /**
     * Why a setup ended, from the confirm's 400 (`attemptsLeft` 0, or its `reason`) or the panel's own
     * clock: its minutes, its tries, or no setup waiting for this session any more.
     */
    static totpSetupRanOut(minutes: number): string {
      return `This setup ran out of time: it works for ${minutes} minutes. Start again for a new QR code, and replace what your app added from this one.`;
    }
    static totpSetupTriesUsedUp(tries: number): string {
      return `This setup's ${tries} tries are used up. Start again for a new QR code, and replace what your app added from this one.`;
    }
    static readonly totpSetupGone: string =
      "This setup isn't waiting any more: a newer setup replaced it, maybe from another tab or browser. Start again for a new QR code, and replace what your app added from this one.";
    /** Moving, TOTP is on either way: this setup confirmed elsewhere, or another one replaced it. */
    static readonly totpMoveUnclear: string =
      "This setup isn't waiting any more, and this page can't tell whether the move went through. To be sure, start again, scan the new QR code, and remove the entry this one added.";
    /**
     * In place of the API's wrong-code 400 ("…request a new one"), at login and at the setup: an
     * app's code can't be requested, but the next one comes on its own.
     */
    static readonly totpCodeRefused: string =
      "That code didn't work: check it, or wait for the next one.";
    /** The code checks' 429 holds longer than the setup lives. */
    static readonly totpSetupHeldOut: string =
      "Too many wrong codes for now, and the wait outlasts this setup. Once it's over, start again for a new QR code, and replace what your app added from this one.";
    /** The section's own words, rather than the API's "TOTP MFA turned on". */
    static readonly totpOn: string =
      "Authenticator app is on: each login can now take a code from it.";
    /**
     * TOTP turned on without this page getting the answer: another tab's confirm, this one's lost on
     * the way, or a newer setup's (another secret). Any new recovery codes were in that answer.
     */
    static readonly totpOnElsewhere: string =
      "Authenticator app is on, but this page missed the answer that turned it on (another tab or browser, or a lost connection), so this QR code's entry may not be the one that works. To be sure, use Move to a new app, then remove the entry this page added. If you didn't save new recovery codes, generate new ones first.";
    static readonly totpMoved: string =
      "Moved to your new authenticator app: the old one's codes no longer work.";
    static readonly totpOff: string = "Authenticator app is off: logins no longer take its codes.";
    static readonly totpSetupFailed: string = "Failed to start the authenticator app setup";
    static readonly totpOffFailed: string = "Failed to turn off the authenticator app";
    /** Only an empty one is refused here: the API checks the code's shape (a wrong one uses a try). */
    static readonly recoveryCodeMissing: string = "Enter one of your recovery codes.";
    /** In place of the API's wrong-code 400, whose "request a new one" can't be done at login. */
    static readonly recoveryCodeRefused: string =
      "That code didn't work, or it was already used: each code works once.";
    static readonly recoveryCodesFailed: string = "Failed to make new recovery codes";
  };

  /** Passkeys (vb2007/vb2007.hu-api#446, #484): managing them, and logging in with one. */
  static readonly Passkeys = class {
    static readonly listFailed: string = "Failed to load your passkeys";
    /** Any of the three options requests, before the browser's prompt. */
    static readonly optionsFailed: string = "Failed to start the passkey";
    static readonly addFailed: string = "Failed to add the passkey";
    static readonly renameFailed: string = "Failed to rename the passkey";
    static readonly deleteFailed: string = "Failed to delete the passkey";
    static readonly loginFailed: string = "Failed to log in with the passkey";
    /** In place of the passkey keys, where the browser lacks WebAuthn's JSON methods. */
    static readonly unsupported: string = "This browser can't use passkeys.";
    /** `create()`'s `InvalidStateError`: the authenticator holds one of the account's passkeys. */
    static readonly alreadyOnDevice: string =
      "This device or password manager already has a passkey for your account.";
    /** The browser's prompt failed other than by being cancelled. */
    static readonly browserFailed: string =
      "Your browser couldn't use the passkey. Try again, or use another device.";
    /**
     * A refused prompt right after its options loaded: a cancel, or a browser (Safari) that took
     * the wait as the click's end. Another click has the options ready.
     */
    static readonly noPrompt: string = "If no prompt appeared, try again.";
    static readonly nameMissing: string = "Give the passkey a name.";
    /** The API's wording: the name goes into a security notice e-mail. */
    static readonly nameInvalidCharacters: string =
      "The passkey name can't contain line breaks or invisible formatting characters.";
    static nameTooLong(max: number): string {
      return `The name can be at most ${max} characters long.`;
    }
    /** In place of "Add a passkey" once the account has the API's maximum. */
    static atCap(max: number): string {
      return `You have ${max} passkeys, the most an account can have: delete one to add another.`;
    }
  };

  /** API keys (vb2007/vb2007.hu-api#511): listing, creating, rotating and deleting them. */
  static readonly ApiKeys = class {
    static readonly listFailed: string = "Failed to load your API keys";
    static readonly createFailed: string = "Failed to create the API key";
    static readonly rotateFailed: string = "Failed to rotate the API key";
    static readonly deleteFailed: string = "Failed to delete the API key";
    /**
     * A key whose app scopes all went with their OAuth client (vb2007/vb2007.hu-api#651): it allows
     * no route.
     */
    static readonly noScopes: string = "No scopes left: it can't call anything.";
    static readonly nameMissing: string = "Give the API key a name.";
    /** The API's wording: the name goes into a security notice e-mail. */
    static readonly nameInvalidCharacters: string =
      "The API key name can't contain line breaks or invisible formatting characters.";
    static nameTooLong(max: number): string {
      return `The name can be at most ${max} characters long.`;
    }
    static readonly scopesMissing: string = "Pick at least one scope.";
    static lifetimeInvalid(min: number, max: number): string {
      return `Enter a whole number of days from ${min} to ${max}.`;
    }
    /** Back from GitHub, which "Confirm with GitHub" on this page sent the user to. */
    static githubConfirmed(minutes: number): string {
      return `GitHub confirmed it's you. Create or rotate the API key within ${minutes} minutes.`;
    }
    /** In place of "Create an API key" once the account has the API's maximum. */
    static atCap(max: number): string {
      return `You have ${max} API keys, the most an account can have: delete one to create another.`;
    }
    /**
     * On a form the deep link filled in: the scopes it asked for that it can't tick, those safe to
     * show by name, then how many more.
     */
    static scopesLeftOut(named: string[], more: number): string {
      if (!named.length) {
        return more === 1
          ? "The link asked for a scope it can't set, so it's left out."
          : `The link asked for ${more} scopes it can't set, so they're left out.`;
      }
      if (named.length === 1 && !more) {
        return `The link asked for a scope it can't set, so it's left out: ${named[0]}.`;
      }
      return `The link asked for scopes it can't set, so they're left out: ${named.join(", ")}${more ? `, and ${more} more` : ""}.`;
    }
    /**
     * The `count` apps the deep link names that couldn't be looked up (not an unknown app's `404`),
     * out of the `apps` it names.
     */
    static appsUnchecked(count: number, apps: number): string {
      if (count > 1) {
        return `Couldn't check ${count} of the link's apps right now, so their scopes are left out: reload to try again.`;
      }
      return `Couldn't check ${apps === 1 ? "the link's app" : "one of the link's apps"} right now, so its scopes are left out: reload to try again.`;
    }
  };

  /**
   * First-party apps (vb2007/vb2007.hu-api#575): the API key form's app scopes, and the `/authorize`
   * page, where they sign users in.
   */
  static readonly OAuth = class {
    static readonly clientFailed: string = "Failed to load the app";
    static readonly authorizeFailed: string = "Failed to answer the app's sign-in";
    /** `?error=invalid_client`, no `client_id`, or the client lookup's 404. */
    static readonly invalidClient: string =
      "This sign-in link is for an app vb2007.hu doesn't know, so it stops here. Go back to the app and try again.";
    /** `?error=invalid_redirect_uri`: the app would get the answer somewhere it didn't register. */
    static readonly invalidRedirectUri: string =
      "This sign-in link would send you somewhere the app didn't register, so it stops here. Go back to the app and try again.";
    /**
     * A parameter missing, or the API's `400`: its texts are for the app's developer, and a request
     * it won't vet can't be retried from here, so no answer goes to the app.
     */
    static readonly invalidRequest: string =
      "This sign-in link isn't valid, so nothing was sent to the app. Go back to the app and sign in again.";
    /** The client lookup failed without an answer about the client (offline, a 500). */
    static readonly clientUnavailable: string =
      "Couldn't load which app is asking. Reload the page to try again.";
    /** The `429` (30 answers a minute per account), in the page's words: the API says "authorization". */
    static readonly tooManyRequests: string =
      "Too many sign-in answers from this account: try again later.";
    /** What `POST /oauth/token` gives the app: `sub`, `email`, `email_verified`, `username`, `isSuperuser`. */
    static consentNote(app: string): string {
      return `${app} learns your account's id, username and e-mail address, whether the address is confirmed, and whether you're the site's admin. Never your password.`;
    }
    /** Another account logged in meanwhile (another tab): the question shows it now, unanswered. */
    static readonly accountChanged: string =
      "You're logged in as another account now, maybe from another tab, so nothing was sent. Check the account shown, then answer again.";
    static loginLead(app: string): string {
      return `Log in to continue to ${app}.`;
    }
    /** The session ended while the page waited, e.g. at the answer's `403`: the login takes over. */
    static sessionEnded(app: string): string {
      return `Your session ended, so nothing was sent to ${app}. Log in again to continue.`;
    }
  };

  /** The ShareX page (vb2007/vb2007.hu-api#573): its key's failures are `ApiKeys`'. */
  static readonly Sharex = class {
    /** Logged by `apiRequest`; the page shows `filesUnavailable` whatever the reason. */
    static readonly filesFailed: string = "Failed to load the ShareX files";
    static readonly filesUnavailable: string =
      "Couldn't load the ShareX files, so no key was created. Try again later.";
    /** A file without `Sharex.tokenPlaceholder`: checked before the key is created, so none is. */
    static readonly placeholderMissing: string =
      "The ShareX files have no place for the token, so no key was created. Try again later.";
    /** Back from GitHub, which "Confirm with GitHub" on this page sent the user to. */
    static githubConfirmed(minutes: number): string {
      return `GitHub confirmed it's you. Set up ShareX within ${minutes} minutes.`;
    }
    /** The key's lifetime: the API's default, as the page sends none. */
    static keyLifetime(days: number): string {
      return `The key works for ${days} days. After that, set ShareX up again here and delete the old key under API keys.`;
    }
  };

  static readonly Uploads = class {
    static readonly listFailed: string = "Failed to load your uploads";
    static readonly usageFailed: string = "Failed to load your storage";
    static readonly renameFailed: string = "Failed to rename upload";
    static readonly visibilityFailed: string = "Failed to change visibility";
    static readonly deleteFailed: string = "Failed to delete upload";
    static readonly uploadFailed: string = "Upload failed";
    /** A finished upload's private link couldn't be signed again. */
    static readonly renewLinkFailed: string = "Failed to renew the link";
    /** On a queue ticket whose file is gone, so no new link will come. */
    static readonly linkFileDeleted: string = "This file was deleted, so its link no longer works.";
    /** On a queue ticket the API won't renew a link for any more, e.g. after the session ended. */
    static readonly linkNotRenewed: string =
      "This link couldn't be renewed. Copy it from Your uploads instead.";
    /** The user stopped the upload; not shown as an error. */
    static readonly cancelled: string = "Cancelled";
    static readonly emptyFile: string = "This file is empty.";
    static readonly unsupportedType: string = "This file type isn't supported.";
    static readonly quotaExceeded: string = "This upload would go over your storage quota.";
    /** The API's own 409 reads the same, with the number unformatted (vb2007/vb2007.hu-api#589). */
    static tooManyUploads(max: number): string {
      return `An account can have at most ${max.toLocaleString()} uploads: delete one first.`;
    }
    /** `limit` is already formatted, e.g. "1 MB". The API's own 415 reads as an unsupported type. */
    static jsonTooLarge(limit: string): string {
      return `JSON files can be at most ${limit}. Zip this one to upload it.`;
    }
    /** `limit` is already formatted exactly, e.g. "10 MB" or "1,500,000 bytes". */
    static tooLarge(limit: string): string {
      return `The file is over the limit of ${limit}.`;
    }
    static invalidFileName(min: number, max: number): string {
      return `File names must be ${min}–${max} characters, without slashes or control characters.`;
    }
  };

  static readonly Admin = class {
    static readonly usersFailed: string = "Failed to load the users";
    static readonly userFailed: string = "Failed to load the account";
    /** `GET /admin/users/:id`'s 400: the link's ID can't be anyone's. */
    static readonly userInvalidId: string =
      "This link doesn't lead to an account: its ID isn't valid.";
    /** `GET /admin/users/:id`'s 404. */
    static readonly userNotFound: string =
      "There's no account with this ID. It may have been deleted.";
    static readonly quotaFailed: string = "Failed to change the quota";
    static readonly maxFileSizeFailed: string = "Failed to change the file size limit";
    static readonly settingFailed: string = "Failed to change the upload setting";
    static readonly sizeNotANumber: string =
      "Enter the size in plain digits, with a decimal point if needed.";
    static readonly sizeNotWholeBytes: string = "Enter a whole number of bytes.";
    /** `min` is already formatted, e.g. "1 byte". */
    static sizeBelow(min: string): string {
      return `Enter a size of ${min} or more.`;
    }
    static readonly sizeTooLarge: string = "That's more than the API can store.";
    static readonly renameFailed: string = "Failed to rename the account";
    static renamed(name: string): string {
      return `Renamed to ${name}.`;
    }
    static readonly logoutFailed: string = "Failed to log the account out";
    static loggedOut(name: string): string {
      return `${name} is logged out everywhere. They can log in again, and their API keys keep working.`;
    }
    static readonly revokeApiKeysFailed: string = "Failed to revoke the account's API keys";
    /**
     * `revoked` is how many keys the API deleted: 0 when the account had none (left). Without
     * `name`, they were the admin's own. The security notice isn't claimed: the API mails it after
     * answering, and not once the account's daily notices are used up.
     */
    static apiKeysRevoked(revoked: number, name?: string): string {
      if (revoked === 0) return `${name ?? "You"} had no API keys, so nothing was revoked.`;
      const keys = revoked === 1 ? "API key" : `${revoked.toLocaleString()} API keys`;
      return `Revoked ${name ? `${name}'s` : "your"} ${keys}.`;
    }
    static readonly deleteFailed: string = "Failed to delete the account";
    /** On the Users list, once the account's page deleted it. */
    static userDeleted(name: string): string {
      return `${name}'s account is deleted, with its pastes, short links and uploads.`;
    }
    static readonly mfaResetFailed: string = "Failed to reset the account's MFA";
    static mfaReset(name: string): string {
      return `${name}'s MFA is off, their API keys are deleted and their session ended. They log in without a second step (password, GitHub or a passkey) and can turn MFA on again.`;
    }
    /** Why the superuser's own page has no Reset MFA key: the API answers it with 409. */
    static readonly superuserMfaNotResettable: string =
      "Your own MFA is managed from your Account page.";
    /** In place of the API's word, which leaves out the API keys. */
    static suspended(name: string): string {
      return `${name} is suspended: their session ended and their API keys are deleted.`;
    }
    static unsuspended(name: string): string {
      return `${name}'s suspension is lifted: they can log in again.`;
    }
    static readonly suspendFailed: string = "Failed to suspend the account";
    static readonly unsuspendFailed: string = "Failed to lift the suspension";
    /** Why the superuser's own page has no Suspend key: the API answers it with 409. */
    static readonly superuserNotSuspendable: string = "The admin's own account can't be suspended.";
    /** `name` is the account's username, when it's known. */
    static userUploadsFailed(name?: string): string {
      return name ? `Failed to load ${name}'s uploads` : "Failed to load this user's uploads";
    }
    static readonly pastesFailed: string = "Failed to load the pastes";
    static readonly shortLinksFailed: string = "Failed to load the short links";
    static readonly uploadsFailed: string = "Failed to load the uploads";

    static readonly pendingRegistrationsFailed: string = "Failed to load the pending registrations";
    static readonly removePendingRegistrationFailed: string =
      "Failed to remove the pending registration";
    static readonly clearRateLimitsFailed: string = "Failed to clear the rate limits";
    /** The API wants an e-mail, an IP, a client id or several; it says so too, but nothing is sent without one. */
    static readonly rateLimitTargetMissing: string =
      "Enter an e-mail address, an IP, an OAuth client id or several of them.";
    static readonly invalidIp: string = "That isn't an IPv4 or IPv6 address.";
    /**
     * What each of the API's rate limiters counts, for the notice of what was cleared. A cap's
     * figure and unit are joined by no-break spaces, so a narrow notice doesn't split them.
     */
    static readonly rateLimitNames: Record<RateLimitName, string> = {
      loginPerIp: "Failed log-ins from the IP",
      loginPerAccount: "Failed log-ins to the address from the IP",
      loginPerEmail: "Failed log-ins to the address from anywhere",
      codeChecksPerIp:
        "Wrong sign-up and password reset codes, and MFA codes, links and passkeys, from the IP",
      codeChecksPerEmail: "Wrong sign-up and password reset codes for the address",
      resetLinkChecksPerIp: "Refused password reset links from the IP",
      mailSendsPerIp: "E-mails requested from the IP",
      usernameChecksPerIp: "Username checks from the IP",
      accountCodeChecksPerIp: "Wrong e-mail change and authenticator setup codes from the IP",
      accountCodeChecksPerAccount: `Wrong e-mail change and authenticator setup codes for the account, ${Limits.Code.failedChecksPerAccount}\u00a0in\u00a0${Limits.Code.failedChecksWindowSeconds / 60}\u00a0min`,
      passwordChecksPerIp: "Wrong passwords on the account page from the IP",
      passwordChecksPerAccount: "Wrong passwords on the account page, per account",
      passkeyOptionsPerIp: "Passkey requests from the IP",
      passkeyLoginsPerIp: "Failed passkey log-ins from the IP",
      apiKeyChecksPerIp: "Rejected API keys from the IP",
      clientChecksPerIp: "Rejected OAuth client credentials from the IP",
      accountStatusPerClient: "Account status lookups by the OAuth client",
      authorizationsPerAccount: "App sign-in approvals by the account",
      tokenExchangesPerClient: "Failed token exchanges by the OAuth client",
      inactiveIntrospectionsPerClient: "Inactive token checks by the OAuth client",
      passwordResetCodeFailures: `Wrong password reset codes for the account, ${Limits.Code.failedChecksPerDay}\u00a0a\u00a0day`,
      emailChangeCodeFailures: `Wrong e-mail change codes for the account, ${Limits.Code.failedChecksPerDay}\u00a0a\u00a0day`,
      emailChangeSends: `E-mail change codes mailed for the account, ${Limits.Code.emailChangeCodesPerDay}\u00a0a\u00a0day`,
      registrationCodeFailures: `Wrong sign-up codes for the waiting registration, ${Limits.Code.failedChecksPerDay}\u00a0a\u00a0day`,
      mfaCodeFailures: `Wrong MFA codes, links and passkeys for the account, ${Limits.Code.failedChecksPerDay}\u00a0a\u00a0day`,
      mfaEmailSends: `MFA log-in e-mails to the account, ${Limits.Mfa.emailsPerDay}\u00a0a\u00a0day`,
      securityNotices: `Security notice e-mails to the account, ${Limits.Mfa.securityNoticesPerDay}\u00a0a\u00a0day`
    };
    /** A limiter's plain name, or the API's own one for a limiter added after this list. */
    static rateLimitName(name: string): string {
      return Messages.Admin.rateLimitNames[name as RateLimitName] ?? name;
    }
    /** `target` names what was cleared, e.g. "anna@example.com, 203.0.113.7 and spotdl". */
    static rateLimitsCleared(target: string): string {
      return `Cleared for ${target}:`;
    }
    static nothingCleared(target: string): string {
      return `Nothing was counting for ${target}, so there was nothing to clear.`;
    }
    static readonly oauthClientsFailed: string = "Failed to load the OAuth clients";
    static readonly createOauthClientFailed: string = "Failed to create the OAuth client";
    static readonly updateOauthClientFailed: string = "Failed to save the OAuth client";
    static readonly rotateOauthClientSecretFailed: string = "Failed to rotate the client secret";
    static readonly deleteOauthClientFailed: string = "Failed to delete the OAuth client";
    /** The id field's hint and its problem, like the API's check. */
    static readonly oauthClientIdHint: string = `Up to ${Limits.OauthClient.nameMaxLength} lowercase letters, digits or hyphens, starting with a letter or digit. It can't be changed later.`;
    static readonly oauthClientIdInvalid: string = `Use 1 to ${Limits.OauthClient.nameMaxLength} lowercase letters, digits or hyphens, starting with a letter or digit.`;
    static oauthClientIdReserved(id: string): string {
      return `${id} is taken by the API key scopes: pick another id.`;
    }
    static readonly oauthClientNameMissing: string = "Enter the name users see.";
    static readonly oauthRedirectUrisHint: string =
      "One per line, matched exactly: https, or http on localhost, 127.0.0.1 or [::1], without a #fragment. Leave it empty for a server-to-server client.";
    static oauthRedirectUriInvalid(uri: string): string {
      return `${uri} isn't https (or http on localhost, 127.0.0.1 or [::1]) without a #fragment.`;
    }
    static readonly oauthScopesHint: string = `Separated by spaces or new lines, up to ${Limits.OauthClient.nameMaxLength} lowercase letters, digits or hyphens each. A key holds each as <id>:<scope>.`;
    static oauthScopeInvalid(scope: string): string {
      return `${scope} isn't a scope name: use 1 to ${Limits.OauthClient.nameMaxLength} lowercase letters, digits or hyphens, starting with a letter or digit.`;
    }
    static oauthScopeRepeated(scope: string): string {
      return `${scope} is listed twice.`;
    }
    /** Under the account status toggle. */
    static readonly oauthAccountStatusHint: string =
      "Lets the client look up any account's status. Only give it to a client whose secret lives on a production server.";
    /** `scopes` are the app scopes an edit removes, as `<id>:<scope>`. */
    static oauthScopesRemoved(scopes: string[]): string {
      return `Saving removes ${scopes.join(", ")} from every API key that holds ${scopes.length === 1 ? "it" : "them"}.`;
    }
    static oauthClientSaved(name: string): string {
      return `${name} is saved.`;
    }
    /** The secret panel's note, under the client's name. */
    static readonly oauthClientSecretNote: string =
      "Put it in the client's configuration, beside its id.";
    static readonly statsLoading: string = "Loading the site's totals…";
    static readonly statsFailed: string = "Failed to load the site's totals";
    static readonly mailBudgetLoading: string = "Loading today's mail…";
    static readonly mailBudgetFailed: string = "Failed to load today's mail";
    /**
     * `resetsAt` is the reader's local time of the next UTC midnight. The API's count also starts
     * again when it restarts, since it lives in the process's memory.
     */
    static mailLimitReached(resetsAt: string): string {
      return `Today's mail limit is used up: no mail goes out until midnight UTC (${resetsAt} your time) or the API's next restart.`;
    }
    /**
     * `passwordResetStopsAt` is the count from which password reset codes stop too, `dailyLimit`
     * the number of mails a day, past which nothing is sent.
     */
    static registrationMailStopped(passwordResetStopsAt: number, dailyLimit: number): string {
      return `Sign-up codes have stopped until midnight UTC or the API's next restart. Password reset codes still go out until today's count reaches ${passwordResetStopsAt.toLocaleString()}, other mail to existing accounts until it reaches ${dailyLimit.toLocaleString()}.`;
    }
    /** `dailyLimit` is the number of mails a day, past which nothing is sent. */
    static passwordResetMailStopped(dailyLimit: number): string {
      return `Sign-up and password reset codes have stopped until midnight UTC or the API's next restart. E-mail change codes and notices still go out until today's count reaches ${dailyLimit.toLocaleString()}.`;
    }
  };
}
