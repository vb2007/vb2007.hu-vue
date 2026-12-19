# vb2007.hu-vue

The frontend of [vb2007.hu](https://vb2007.hu), the personal site and tools hub of one developer: a URL shortener, a pastebin, file uploads and an admin area for the site's owner. It's a Vue 3 + Vite + TypeScript single-page app (vue-router, history mode).

There is no backend in this repo. The site calls the separate API, [vb2007/vb2007.hu-api](https://github.com/vb2007/vb2007.hu-api), at `VITE_API_BASE_URL`. Locally that value comes from `.env` (copy it from `.env.example`); without it the build has no API address, and every request misses the API. The Docker stack and the releases default to `https://api.vb2007.hu`. Vite bakes the URL into the bundle at build time, so changing it needs a new build.

- [`PRODUCT.md`](PRODUCT.md): what the site is and isn't, who uses it and what it ships today.
- [`DESIGN.md`](DESIGN.md): the visual rules (colours, type, layout).
- [`CLAUDE.md`](CLAUDE.md): the workflow for issues, branches and PRs, and the rules for calling the API.

## Project Setup

The package manager is Yarn 4, pinned in `package.json` (`packageManager`) and run through Corepack, which ships with Node 22:

```sh
corepack enable        # once per machine: puts the pinned yarn on PATH
yarn install
cp .env.example .env   # sets VITE_API_BASE_URL, which the build bakes in
```

### Compile and Hot-Reload for Development

```sh
yarn dev
```

### Type-Check, Compile and Minify for Production

```sh
yarn build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
yarn test:unit       # watch mode
yarn test:coverage   # single run with the coverage gate
```

### Run End-to-End Tests with [Playwright](https://playwright.dev/)

```sh
yarn playwright install chromium  # once, unless CHROMIUM_PATH points at a local Chromium
yarn test:e2e                     # builds the app, serves it with vite preview, runs e2e/
```

Locally (without `CI`), Playwright reuses whatever server already answers on its port (`reuseExistingServer`), which may be another checkout's build. When something else may be serving 4173, pick a free port with `E2E_PORT`, e.g. `E2E_PORT=4321 yarn test:e2e`.

### Lint with [ESLint](https://eslint.org/)

```sh
yarn lint         # fixes what it can
yarn lint:check   # report only, as CI runs it
```

### Format with [Prettier](https://prettier.io/)

```sh
yarn format         # rewrites src/ and e2e/
yarn format:check   # report only, as CI runs it
```

ESLint doesn't check formatting (`eslint-config-prettier` only turns clashing rules off), so `format:check` is its own CI stage.

## Calling the API

The site talks to [vb2007.hu-api](https://github.com/vb2007/vb2007.hu-api) at `VITE_API_BASE_URL`. Every call goes through the same pieces:

- `src/constants/endpoints.ts`: `Endpoints`, one entry per method and path, written like the API's Express routes (`"/paste/:id"`). Each entry also records whether it sends the session cookie.
- `src/types/api/`: the request bodies, queries and responses. Each endpoint carries its own, so a wrong body, a missing `:param` or a misread response is a compile error.
- `src/scripts/api/client.ts`: `apiRequest(Endpoints.Pastebin.get, { params: { id }, failure })` never throws. It returns `{ ok: true, data }` or `{ ok: false, status, error }`, with the error ready to show. It logs a failure once, except a request its caller aborted through `signal` (e.g. a username check that newer typing replaced), which comes back as `{ ok: false, kind: "aborted" }`. `apiErrorOf` gives the API's own message when a caller has its own fallback. `apiUrl` builds hrefs for browser navigations. On the API's logged-out 403 (`Messages.Auth.notLoggedIn`) to a request with the session cookie, `apiRequest` and the upload's XHR run the `onSessionRefused` listener before they return, and `user.ts` uses it to recheck `GET /user` and log the page out.
- `src/constants/messages.ts`, `limits.ts` and `http.ts`: the site's own texts, the API limits checked before sending, and the HTTP methods and statuses. `oauth.ts` holds the GitHub redirects' `?oauthError=` codes (mirroring the API's `Responses.GithubOauth`), and `auth.ts` the login and register status values.

Nothing else may call the API: ESLint rejects `fetch` and `XMLHttpRequest` outside `src/scripts/api/`, apart from the upload, which needs XHR's progress events (`src/scripts/uploads/upload.ts`, still built from `apiUrl` and `errorMessageFrom`). A file of `Limits.Upload.chunkedFromBytes` or more, which Cloudflare's 100 MB request limit would refuse, goes in chunks through [tus-js-client](https://github.com/tus/tus-js-client) to `POST /upload/chunked` instead. A failed one resumes on Retry, or when the same file is picked again with the same visibility. Cancelling it, or taking its failed ticket off the list, deletes its session on the API, since an account can have only 5 unfinished ones.

## Docker

The app ships as a compose stack with two services: `frontend` (the production build served by unprivileged nginx) and `cloudflared` (a Cloudflare Tunnel for remote access). No ports are published on the host; the tunnel reaches the app over the internal compose network.

Besides the SPA, `docker/nginx.conf` answers `/.well-known/matrix/server` and `/.well-known/matrix/client` (Matrix delegation to `matrix.vb2007.hu`, so `@user:vb2007.hu` federates) and `/robots.txt` (empty `200` for bots, `403` for everyone else). These routes must stay above the SPA fallback (`location /`). The 4xx/5xx errors nginx answers itself (a missing file under `/assets/`, the robots `403`, malformed requests) keep their status but get a short plain-text body from the internal `/_plain-error` location instead of nginx's stock HTML page. The one exception is `505`, which `error_page` can't catch.

Every response carries `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy` from `docker/security-headers.conf`. nginx drops server-level `add_header`s in a location that sets its own, so each such block includes that file again.

### Running the stack by hand (Debian)

The server is normally deployed automatically (see [Releases & deployment](#releases--deployment)); this is the manual route, e.g. for a second machine or local testing.

1. Install Docker Engine and the Compose plugin from [Docker's apt repository](https://docs.docker.com/engine/install/debian/).
2. In the Cloudflare dashboard go to **Zero Trust → Networks → Tunnels**, create a tunnel (type *Cloudflared*) and copy its token (the long string after `--token` in the install command).
3. On that tunnel add a **public hostname** (e.g. `vb2007.hu`) with service type `HTTP` and URL `frontend:8080`.
4. Configure the stack:

   ```sh
   git clone https://github.com/vb2007/vb2007.hu-vue.git && cd vb2007.hu-vue
   cp .env.example .env
   # edit .env: set TUNNEL_TOKEN (and VITE_API_BASE_URL if the API isn't https://api.vb2007.hu)
   ```

5. Start it:

   ```sh
   docker compose up -d --build
   ```

### Day to day

```sh
docker compose ps                  # frontend should be "healthy"
docker compose logs -f cloudflared # look for "Registered tunnel connection"
git pull && docker compose up -d --build   # deploy an update
docker compose down                # stop and remove the containers
```

`VITE_API_BASE_URL` is baked into the bundle at build time, so after changing it run `docker compose up -d --build` again. In the stack `VITE_API_BASE_URL` defaults to `https://api.vb2007.hu` (`compose.yaml`); Compose refuses to start if `TUNNEL_TOKEN` is missing. `.env` is gitignored: keep the token out of version control.

## Releases & deployment

`.github/workflows/release.yml` runs on every push to `main` (a merged PR). Every job runs only on the self-hosted runner labelled `prod`, which lives on the production host (vbServer); the PR runners (`pr-worker`) never release. It can also be started from the Actions tab.

| Job | What it does |
|---|---|
| Determine version | `.github/scripts/next-version.mjs` picks the version (see below) |
| Build & push image | Builds the Docker image and pushes `ghcr.io/vb2007/vb2007.hu-vue` as `<version>`, `sha-<commit>` and `latest` |
| Cut release | New versions only: tags `v<version>` and publishes a GitHub release |
| Deploy | Pulls the `sha-<commit>` image and restarts the stack on the host, then smoke-tests the public site |

Deploys run one at a time, and only after the release exists. A failing job stops the pipeline before anything is replaced.

### Versions

- By default every merge to `main` bumps the **patch** of the latest `v*` tag (`v0.0.1` → `v0.0.2`).
- For a **minor or major** release, raise `version` in `package.json` in the PR. A version newer than the latest tag is released as is.
- Re-running the workflow on a commit that is already tagged makes no new release; it just redeploys.

Each release has auto-generated notes, the image digest, the test summary of the merged PR's CI run (when it can be found), and three assets: a `compose.yaml` pinned to that version, `images.json`, and `site-dist-<version>.tar.gz` (the built site, taken from the pushed image).

### Self-hosted runners

| Label | Where | Runs |
|---|---|---|
| `prod` | Production host (vbServer) | Only `release.yml` |
| `pr-worker` | Shared CI host (Optiplex, see [CI](#ci)) | PR checks (`ci.yml`) and `dev-to-main-pr.yml` |

PR workflows run untrusted code, so they must never use `prod`: pin every new one to `[self-hosted, Linux, X64, pr-worker]`.

A PR can change its own workflow's `runs-on`, so that pin alone doesn't keep it off `prod`. The `prod` runner therefore runs [`.github/runner/host-job-guard.sh`](./.github/runner/host-job-guard.sh) as its job-started hook, which refuses any job that isn't a `push` or `workflow_dispatch` on `main` or `dev` of this repo. That covers `release.yml` (pushes to `main`, manual runs, and re-runs of an older `main` run for a rollback); a manual run of `release.yml` from any other branch or tag is refused too. A failing hook alone isn't enough, since the job's `always()`, `failure()` and `!cancelled()` steps still run after it ([actions/runner#2811](https://github.com/actions/runner/issues/2811)), so the guard SIGKILLs the job's `Runner.Worker` and the job fails before any step runs. That kill also drops the job log, so a refused job just shows "Set up runner" never finishing; the reason is in `journalctl -t host-job-guard` on the host.

The guard only stops a PR job once it reaches `prod`. As a second layer, `src/__tests__/workflows.spec.ts` catches a wrong pin in the PR itself: it fails when a workflow triggered by any `pull_request*` event runs a job anywhere but `[self-hosted, Linux, X64, pr-worker]`, so the PR's checks say why instead of showing "Set up runner" never finishing. A wrong pin on the `unit-tests` job of `ci.yml`, which runs that check, still shows only the guard's refusal. The PR can edit the test too, so it only catches mistakes. Limiting `prod` to `release.yml` with a runner group would need an organization.

Install the guard on vbServer, outside the runner directory and not writable by the runner user. The API repo's guard already lives on the same host at `/usr/local/lib/github-runner/host-job-guard.sh` and only allows that repo, so this one goes in its own folder. Run this from a checkout of `dev`; it is safe to run again. A new script takes effect on the next job, and only a changed `.env` needs the runner restart:

A restart kills a running job, so first check that no Release & Deploy run is in progress (`gh run list --workflow release.yml --status in_progress`).

```bash
unit=actions.runner.vb2007-vb2007.hu-vue.vbServer.service
env="$(systemctl show -p WorkingDirectory --value "$unit")/.env"
if [ "$env" = /.env ] || [ ! -f "$env" ]; then
  echo "No .env found for $unit: check the unit name."
else
  sudo install -D -o root -g root -m 0755 .github/runner/host-job-guard.sh /usr/local/lib/github-runner/vb2007.hu-vue/host-job-guard.sh
  [ -z "$(tail -c 1 "$env")" ] || echo >> "$env"
  grep -q '^ACTIONS_RUNNER_HOOK_JOB_STARTED=' "$env" || echo 'ACTIONS_RUNNER_HOOK_JOB_STARTED=/usr/local/lib/github-runner/vb2007.hu-vue/host-job-guard.sh' >> "$env"
  grep '^ACTIONS_RUNNER_HOOK_JOB_STARTED=' "$env"
  sudo systemctl restart "$unit"
fi
```

The last `grep` prints the hook line in effect. If it points anywhere but `/usr/local/lib/github-runner/vb2007.hu-vue/host-job-guard.sh`, fix that line by hand and restart the unit again.

To remove the guard, with the same `unit` and `env` set as above:

```bash
sed -i '/^ACTIONS_RUNNER_HOOK_JOB_STARTED=/d' "$env"
sudo systemctl restart "$unit"
```

Fork PRs must also keep needing approval: Settings → Actions → General → "Require approval for all external contributors" (`all_external_contributors`).

### One-time host setup

The `prod` runner needs Docker access and a deploy directory holding the tunnel token. The workflow copies `compose.yaml` there on every deploy and never touches `.env`.

```sh
mkdir -p /mnt/raid1/vb2007.hu
printf 'TUNNEL_TOKEN=%s\n' '<token>' > /mnt/raid1/vb2007.hu/.env
chmod 600 /mnt/raid1/vb2007.hu/.env
```

The tunnel's public hostname must point at `http://frontend:8080` (see Docker above). Optional repository variables (Settings → Secrets and variables → Actions → Variables):

| Variable | Used for | Default |
|---|---|---|
| `SITE_URL` | Public URL the deploy smoke-tests (`<SITE_URL>/healthz`); skipped when unset | none |
| `VITE_API_BASE_URL` | API URL baked into the released image | `https://api.vb2007.hu` |

To roll back, re-run the workflow on an older commit's run, or on the host run `IMAGE_TAG=<version> docker compose up -d --no-build` in `/mnt/raid1/vb2007.hu`.

## Testing

- **Coverage must stay at 100%** (lines, branches, functions and statements). Every file under `src/` counts, even one no test imports yet, so new code without tests fails CI.
- **Unit and component tests** live next to the code in `__tests__/` folders (`src/**/__tests__/*.spec.ts`) and run in jsdom.
  - `src/__tests__/setup.ts` stubs `matchMedia` and the clipboard. After each test it clears `localStorage`, resets the shared auth state (`authState.ts`) and restores mocks, globals and real timers.
  - `src/__tests__/helpers/` holds the shared helpers:

    | File | Exports |
    |---|---|
    | `fetch.ts` | `mockFetch()` replaces `fetch`, `jsonResponse(status, body)` builds a response, `deferResponse(fetchMock)` holds one until the test answers it |
    | `xhr.ts` | `mockXhr()` and `FakeXhr`, for the upload's XHR (`progress`, `respond`, `fail`) |
    | `mount.ts` | `mountWithRouter()` for components that use router links, `createTestRouter()` |
    | `host.ts` | `mountComposable()` runs a composable inside a tiny component |
    | `uploads.ts` | `anUpload()`, `someUsage()`, `aFile()` |
    | `admin.ts` | `someStats()`, `aMailBudget()`, `anAdminUser()`, `anAdminUserDetails()` |
    | `stops.ts` | `PLANNED_STOP`, and `withPlannedStop(actual)` for `vi.mock("@/constants/stops", …)`, which adds it to the real line (which has no planned stop) |

  - Queue a response for every request the code under test makes (`mockFetch().mockResolvedValueOnce(jsonResponse(...))`): an unqueued one fails as an unhandled rejection.
- **E2E tests** live in `e2e/` and run against the production build in desktop and mobile Chromium.
  - The `api` fixture (`MockApi` in `e2e/fixtures.ts`) answers every API request. Set up state before navigating, e.g.:

    | Area | Setup |
    |---|---|
    | Session | `api.loggedInAs(email, username, { superuser, githubLinked, password, emailVerified })`, `api.loggedOut()`, `api.replacesSession()` |
    | Short links | `api.shortenReturns(code)`, `api.hasShortLink(...)` |
    | Pastes | `api.hasPaste(content, username, language)` |
    | Uploads | `api.hasUpload(name, { fileSize, visibility, owner })`, `api.quotaIs(bytes)` |
    | Admin | `api.hasUser(username, {...})`, `api.hasPendingRegistration(email)`, `api.countsRateLimit(name, key)`, `api.sentMailToday(count)` |
    | Account and mail | `api.hasPendingEmail(email)`, `api.mailsResetLink()`, `api.failsNextMail()` |
    | Time | `api.clockRunsFor(ms)` moves the mock's clock (codes, cooldowns, signed links) |
    | Failures and limits | `api.limitsMailSends()`, `api.locksLogins(retryAfter)`, `api.statsFail()`, and the other fault and limit switches (see the `MockApi` doc comment in `e2e/fixtures.ts`) |

    The endpoints share in-memory stores that tests can also read or change directly: `api.shortLinks`, `api.pastes`, `api.uploads` (with `api.chunkedUploads`, the unfinished tus sessions of `POST /upload/chunked`) and `api.users`. Short links shortened in a test resolve through the mocked lookup endpoint and API redirect.
  - A request to an endpoint the fixture doesn't know fails the test, so add a case to `MockApi.respond` when the app starts calling a new endpoint.
  - `e2e/fixtures.ts` is an independent double of the API, matched by path: don't import `Endpoints` there, or the e2e suite would check the code against itself.

## CI

`.github/workflows/ci.yml` runs on every PR into `main` or `dev`, only on the self-hosted runners labelled `pr-worker`, never on the production host. It can also be started from the Actions tab via "Run workflow" on any branch. `dev-to-main-pr.yml` runs there too.

The `pr-worker` runners share one 4-core host (an Optiplex, which also runs the API repo's runners), so jobs from different runs overlap on it. A job therefore never uses a fixed port or a fixed `/tmp` path: stage logs go to the job's own `$RUNNER_TEMP`, and E2E serves the build on a free port that it picks (`E2E_PORT`; 4173 when unset, as locally). Any runner takes E2E, so several E2E jobs can run at once. They trade speed for reliability instead of timing out: with `CI` set, Playwright allows 120 s per test, 20 s per assertion and two retries, and Vitest 30 s per test. E2E keeps Playwright's default workers (half the cores; `E2E_WORKERS` overrides it). On the Optiplex one E2E job takes about 3 min alone, and six at once took about 16 min each, all passing. Locally the defaults stay, so a real hang still shows up quickly. The host needs a system Chromium (`apt-get install chromium`) for E2E and `gh` for `dev-to-main-pr.yml`.

| Stage | What it checks |
|---|---|
| Typecheck | `vue-tsc --build` |
| Lint | `eslint .` |
| Format | `prettier --check src e2e` |
| Build | `vite build`; its `dist/` is reused by E2E |
| Unit tests | Vitest, plus the 100% coverage gate (reported as its own `coverage` stage) |
| E2E tests | Playwright against the built app, with the API mocked |

Each stage uploads a JUnit file. `Aggregate reports` turns them into HTML, ODS, Markdown and JSON reports, using the scripts in `.github/scripts/`. `Publish summary` then posts the results as the job summary, as a sticky PR comment and as check-run annotations. The run's artifacts also include the browsable coverage report, and e2e traces when e2e fails.

## Opening the dev → main PR

`.github/workflows/dev-to-main-pr.yml` is started by hand from the Actions tab ("Run workflow"). It opens a PR from `dev` to `main` titled `Merge dev To main`, assigned to the owner and labelled `production`, whose description lists every PR merged into `dev` that `main` doesn't have yet, stacked PRs included, with the issues each one resolves (`.github/scripts/dev-to-main-body.mjs` reads them from the `Resolves: #<issue>` lines). Merging that PR closes those issues. If `package.json`'s version on `dev` still equals `main`'s, it comments on the PR and warns that merging releases a patch version (`.github/scripts/version-bump-warning.mjs`), so bump it on `dev` first for a minor or major release. It does nothing if there's nothing new. While the PR is open, every push to `dev` (and a manual run) rewrites its description, so PRs merged after it was opened show up too, and re-applies the `production` label; a push never opens the PR. Each refresh also checks the version again: the warning comment is updated rather than repeated, and deleted once the version is bumped on `dev`, whether by a PR or a direct push.

The workflow only shows up in the Actions tab once it is on `main`. A PR opened with the default `GITHUB_TOKEN` doesn't trigger PR Tests; to get the checks, add a `PR_TOKEN` secret (a fine-grained PAT for this repo with Pull requests: read/write and Contents: read), which the workflow prefers. Without `PR_TOKEN`, the repo setting "Allow GitHub Actions to create and approve pull requests" (Settings → Actions → General) must be on. If neither is in place, the run fails with "GitHub Actions is not permitted to create or approve pull requests" and an error naming both fixes.
