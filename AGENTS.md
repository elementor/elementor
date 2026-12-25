# Elementor Core — local & agent development

Works for **laptop local development** and **Cursor Cloud / non-interactive agents**. Commands are the same; Cloud-only notes are at the bottom.

**Source of truth:** root [package.json](package.json) scripts (and [composer.json](composer.json) for PHPUnit). Prefer named scripts over raw `npm ci` / `composer` chains.

Longer human onboarding: [CONTRIBUTING.md](.github/CONTRIBUTING.md), Playwright Docker: [tests/test-environment-setup.md](tests/test-environment-setup.md).

## Atomic builder extension skills

`.cursor/skills/` holds Cursor skills for Elementor v4 / atomic-builder extension work (widgets, prop types, dynamic tags, editor packages, variables, CSS converter, interactions). Source of truth remains [docs/atomic-builder/](docs/atomic-builder/README.md) — skills are checklists that link there.

For v4 or atomic extension tasks: load [atomic-builder-extend](.cursor/skills/atomic-builder-extend/SKILL.md) first, then the matching domain skill it routes to.

## Layout (Core + Pro)

Clone as siblings so Pro can see Core at `../elementor`:

```text
parent/
├── elementor/          # this repo
└── elementor-pro/      # Pro mounts ../elementor in wp-playground
```

Cloud paths: `/agent/repos/elementor` and `/agent/repos/elementor-pro`.

## How to do everything (local recipe)

Use Node from [.nvmrc](.nvmrc). From **this repo root**:

### 1. Install dependencies

Node packages, then a full Composer install so PHP dev tools are present:

```bash
npm ci --ignore-scripts --no-audit
composer install
```

`npm run install` is those two commands (`npm ci --ignore-scripts --no-audit && composer install`). Use it on a fresh checkout when you want both. It is not how you put PHP dev packages back after a production Composer install. Composer has no `install` script, so `composer run install` is not a setup step.

### 2. Build once (dev assets)

```bash
npm run start
# = composer:no-dev + build:packages + styles + scripts
```

Full production tree into `./build`:

```bash
npm run build
# = build:packages + scripts/vite/build-all.mjs
```

### 3. Watch while coding

```bash
npm run watch
```

### Composer: production tree vs tests

`npm run start`, `npm run watch`, and `npm run composer:no-dev` finish with `composer install --no-dev`. That removes PHPUnit, PHPCS, and php-scoper from `vendor/` on purpose, so the Composer tree matches what ships.

Anything that needs those packages needs the full install. After a clone, and again after `start`, `watch`, or `composer:no-dev`:

```bash
composer install
```

Check that `vendor/bin/phpunit` exists before PHP tests. Do not restore dev packages with `npm run install`, `npm run start`, or `npm run watch`. `start` and `watch` remove them again.

### 4. Run WordPress (pick one)

| Goal | Command | URL |
|------|---------|-----|
| Quick editor (no Docker) | `npm run wp-playground` | http://127.0.0.1:9400 |
| Core **and** Pro together | from `../elementor-pro`: `npm run wp-playground` | same — mounts Pro + `../elementor` |
| Watch + playground + Playwright UI | `npm run full-e2e-local` | http://127.0.0.1:9400 |
| Playwright CI parity (Docker) | `SKIP_CONFIRMATION=true npm run env:setup` | http://localhost:8888 and :8889 |

Playground login: `admin` / `password`. After asset changes, rebuild (`start`) or keep `watch` running.

### 5. Lint & unit tests

```bash
npm run lint          # ESLint root + packages
npm run test          # all Jest
npm run test:jest     # main Jest only
npm run test:packages # packages Jest only
npm run test:qunit    # QUnit via karma
```

### 6. PHPUnit

Requires a full `composer install` (`vendor/bin/phpunit`). If that binary is missing, run `composer install` first. See [Composer: production tree vs tests](#composer-production-tree-vs-tests).

Fast, no WordPress/MySQL (only for pure PHP subjects):

```bash
tests/phpunit/run-unit.sh tests/phpunit/elementor/.../test-something.php
```

Full suite (CI-like: MySQL + WordPress test lib):

```bash
# once: MySQL + bin/install-wp-tests.sh (see "Full PHPUnit suite" below)
composer run test
# or filtered:
vendor/bin/phpunit --filter '<Test_Class_Name>'
```

### 7. Working with Pro day-to-day

From **elementor-pro** (after both repos `npm run install` + at least one `npm run start`):

```bash
npm run watch:with-core   # watch Core + Pro together
npm run wp-playground     # WordPress with both plugins
# or all-in-one:
npm run full-e2e-local    # watch:with-core + playground + Playwright UI
```

Details live in Pro [AGENTS.md](../elementor-pro/AGENTS.md).

## Script cheat sheet

| Goal | Script |
|------|--------|
| Deps (npm + full Composer) | `npm run install` |
| PHP dev packages (PHPUnit, PHPCS, php-scoper) | `composer install` |
| CI deps | `npm run install:ci` then `npm run composer:no-dev` |
| Dev one-shot build | `npm run start` |
| Production build (`./build`) | `npm run build` |
| Dev watch | `npm run watch` |
| Lint | `npm run lint` |
| Jest | `npm run test` |
| QUnit | `npm run test:qunit` |
| Playground | `npm run wp-playground` |
| Watch + playground + Playwright UI | `npm run full-e2e-local` |
| DDEV per-worktree site | `npm run env:ddev` (install once: `env:ddev:install:mac` / `env:ddev:install:linux`); assets watch without host PHP: `npm run watch:assets` |
| Playwright Docker setup | `SKIP_CONFIRMATION=true npm run env:setup` |
| Playwright run | `npm run test:playwright` |
| PHPUnit (CI-like) | `composer run test` |
| PHPUnit (docker-compose) | `npm run test:php` |
| Fast DB-less PHPUnit | `tests/phpunit/run-unit.sh <file…>` |

## WordPress environments

| Runtime | When | URL |
|---------|------|-----|
| **WP Playground** (`npm run wp-playground`) | No Docker; WordPress in WASM; quick editor checks | http://127.0.0.1:9400 |
| **wp-lite-env** (`env:setup`) | Docker parity with Playwright CI (`.github/workflows/playwright.yml`) | :8888 and :8889 |
| **wp-env** (`npm run wp-env`, [.wp-env.json](.wp-env.json)) | Alternative Docker `@wordpress/env` | after `wp-env start` |
| **DDEV** (`npm run env:ddev`, [.ddev/](.ddev/config.yaml)) | Persistent per-worktree site with MySQL; Core + Pro mounted live; no admin rights | `http://<worktree-dir>.ddev.site:<port>` (printed) |

### DDEV per-worktree site

Each worktree (Orca or `git worktree`) gets its own DDEV project, named after its folder, with its own database and URL. Requires a running Docker provider (Docker Desktop, OrbStack, or Colima).

```bash
npm run env:ddev:install:mac    # once per machine: brew install ddev/ddev/ddev
npm run env:ddev:install:linux  # once per machine (Linux / Cursor Cloud): official DDEV install script
npm run start                   # Core must be built (or keep `npm run watch` running)
npm run env:ddev                # start + install WordPress on first run; prints the wp-admin URL (admin / password)
npm run env:ddev:destroy        # delete containers, database and the generated .ddev-wp/
```

- The worktree is mounted live as the `elementor` plugin; `.ddev-wp/` holds WordPress and is gitignored.
- Pro is mounted only from a **built** checkout (`elementor-pro.php` plus `assets/js`). Set `ELEMENTOR_PRO_PATH` to that directory if auto-discovery misses it. Discovery order: `ELEMENTOR_PRO_PATH`, Orca `elementor-pro` on the same branch, any built Orca Pro worktree, then `../elementor-pro`.
- Every `npm run env:ddev` run reapplies the debug constants; the theme and the permalink structure are only set when the theme is missing or inactive and the structure is still the default (safe to rerun after a partial first install).
- `WP_DEBUG`, `SCRIPT_DEBUG` and `ELEMENTOR_SHOW_HIDDEN_EXPERIMENTS` are on; errors go to `.ddev-wp/wp-content/debug.log`, not the page.
- Hosts without PHP: run `npm run start` once where PHP is available, or build assets another way; for ongoing edits use `npm run watch:assets` (skips `composer:no-dev`). Run `ddev composer install` inside DDEV when PHP dependencies are needed in the container.
- PHPUnit in DDEV: `ddev composer install` (dev deps), then once per worktree `ddev exec "WP_TESTS_DIR=/var/www/html/tmp/wordpress-tests-lib WP_CORE_DIR=/var/www/html/tmp/wordpress/ bash bin/install-wp-tests.sh wordpress_test root root db latest"` (needs `subversion` in the web image — see `.ddev/config.yaml`), then `ddev exec vendor/bin/phpunit --filter '<Class>'`.
- WP-CLI: `ddev wp <command>`. Stop without deleting: `ddev stop`.
- If PHP in the container reports parse errors for files that are valid on the host, restart to refresh Docker file sharing: `ddev restart`.

Playground uses [tests/playwright/blueprints/local.json](tests/playwright/blueprints/local.json), so PHP/WordPress versions may differ from [tests/playwright/.playwright-wp-lite-env.json](tests/playwright/.playwright-wp-lite-env.json). For CI-style mounted build output use `npm run wp-playground:ci` (expects `./build`).

`SKIP_CONFIRMATION=true npm run env:setup` installs deps, builds, downloads Hello Elementor, runs `start-local-server` (8888 **and** 8889), then `test:setup:playwright`. Do not start only 8888 and then run `test:setup:playwright` alone — [package.json](package.json) expects both ports. Admin: http://localhost:8888/wp-admin/ (`admin` / `password`).

If playground SQLite corrupts (`database disk image is malformed`): kill the playground PIDs, `rm -rf /tmp/node-playground-cli-site-*`, restart. Long-lived instances on the default 6 workers corrupt their SQLite file; appending `--workers=1` to the CLI command (the CLI warns about deadlocks, but it survives editor sessions) avoids it. Never leave two instances running against the same repo — the second one silently picks a random port.

## Fast DB-less PHPUnit

`tests/phpunit/run-unit.sh` runs a small set of PHPUnit files **without WordPress or MySQL** for a quick inner loop. It uses `tests/phpunit/unit-bootstrap.php`, which only defines `ABSPATH` and registers an `Elementor\` autoloader (same name->path transform as `includes/autoloader.php`), and ignores the project `phpunit.xml`. Pass any number of `test-*.php` files plus optional pass-through args like `--filter`.

```bash
tests/phpunit/run-unit.sh tests/phpunit/elementor/modules/atomic-widgets/css-converter/test-css-converter.php
tests/phpunit/run-unit.sh tests/phpunit/.../test-css-converter.php --filter test_convert
```

Only works for tests whose subjects don't touch WordPress at load/run time. Tests needing WordPress/MySQL (e.g. REST endpoints with `act_as_admin`/`WP_REST_Server`, or anything pulling `Style_Schema`) must use the full suite below.

## Full PHPUnit suite (MySQL)

Matches `.github/workflows/phpunit-runner.yml`.

```bash
# MySQL (example container name used in the Cloud snapshot)
docker start wp-mysql   # or create:
# docker run --name wp-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_ROOT_HOST=% \
#   -p 3306:3306 -d --restart unless-stopped mysql:8.0 \
#   --default-authentication-plugin=mysql_native_password

WP_TESTS_DIR="$PWD/tmp/wordpress-tests-lib" WP_CORE_DIR="$PWD/tmp/wordpress/" \
  bash bin/install-wp-tests.sh wordpress_test root root 127.0.0.1:3306 latest

composer run test
```

`phpunit.xml` → `WP_TESTS_DIR=./tmp/wordpress-tests-lib`. DB: `wordpress_test`, `root`/`root`, `127.0.0.1:3306`.

Do not pass raw `test-*.php` paths to PHPUnit; use `--filter <Class>`.

## PR conventions (CI-enforced)

`PR Linter` runs commitlint on the **PR title** with [commitlint.config.js](commitlint.config.js), and `PR Jira Ticket Check` needs an `ED-XXXXX` key in the title, branch, or body. So the title must be:

```text
Internal: Sentence case description [ED-XXXXX]
```

Allowed types: `Feature`, `CI`, `New`, `Tweak`, `Fix`, `Experiment`, `Deprecate`, `Deprecated`, `Revert`, `Internal` (sentence case, header <= 100 chars). Conventional-commit style like `docs(agents): …` fails. Both checks only re-run on push, and GitHub skips them entirely while the PR has merge conflicts — merge `main` to get them running again.

Local agents do not write `## Visual proof` on `elementor/elementor` pull requests (`gh`, the GitHub UI, or any other PR body). CI `visual-proof-author.yml` adds that section when the PR is opened or marked ready for review and it is still missing. Leave it out unless a person already wrote it, and do not ask the user to fill it in. Screenshot capture follows those Steps; it does not author them.

## Gotchas

- Prefer package.json script names; do not invent ad-hoc install/build chains.
- `npm run lint` runs ESLint at the repo root and in the `elementor-packages` workspace (`npm run lint -w elementor-packages`); both must pass.
- PHPCS may report warnings without errors; treat policy from maintainers, not only the exit summary.
- `composer install` post-install can run php-scoper (Twig prefixing); dev dependency `humbug/php-scoper` must be present for a full dev install.
- For a production-like plugin tree under `./build`, many flows use `composer install --no-scripts --no-dev` first, then `npm run build`. Restore dev dependencies afterward with `composer install`.
- The build runs on Vite/Rolldown (see [scripts/vite/README.md](scripts/vite/README.md)). Grunt and Webpack are gone, but Babel is still in the pipeline for ES5 downleveling, and `webpack` remains a devDependency because the published plugins under `packages/packages/tools/` declare it as a peer.
- [package.json](package.json) `engines` and `.nvmrc` define the Node version; keep them aligned.

## Cursor Cloud specific instructions

Same commands as local. Extra context for this VM only:

| Layer | What |
|-------|------|
| **Snapshot** | Node (`.nvmrc` via nvm), PHP 8.3 + mysqli, Composer, svn, Docker; both repos already ran `npm run install` + `npm run start`, so `vendor/` may have no dev packages; MySQL `wp-mysql` + Core `tmp/` from `bin/install-wp-tests.sh` |
| **Update script (every session)** | `npm run install` in Core and Pro only. No builds, no service starts. Before PHPUnit or PHPCS, run `composer install` and confirm `vendor/bin/phpunit` exists |

- `/exec-daemon/node` may shadow nvm — confirm `which node` matches `.nvmrc`.
- Prefer shell cwd `/agent` (wp-playground chroots under `/tmp/node-playground-cli-site-*` break `/bin/bash`).
- If `docker info` fails: `sudo bash -c 'nohup dockerd >/tmp/dockerd.log 2>&1 &'` then `sudo chmod 666 /var/run/docker.sock` (disposable env), then `docker start wp-mysql`.
- Nested Docker: `fuse-overlayfs` + `containerd-snapshotter: false` already in the snapshot daemon.json.
