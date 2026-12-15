# Restructure the Monorepo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Pass model "sonnet" to every Agent call.

**Goal:** Move the repository to four product folders (`mobile/`, `ml/`, `backend/`, `web/`) plus `shared/`, `tools/` and `docs/`, without breaking CI, the deploy, the app build or the dataset.

**Architecture:** Three move PRs, each green on its own, after one docs PR (issue and ADR-029). `sst.config.ts` stays at the repository root, so SST keeps its project root, its `.sst/` folder and its resource names. A scratch script rewrites Markdown links before each move. A guard in `just lint` keeps the root clean afterwards.

**Tech Stack:** pnpm workspaces, just, SST 4, dependency-cruiser, oxlint, oxfmt, Python 3 (scratch scripts), uv and pytest (ml), GitHub Actions, Vercel (manual).

**Spec:** the discussion that produced this plan has no separate spec file. The binding sources are `docs/architecture/00-DECISIONS.md` and the new ADR-029 that Task 1 writes. Task 1 contains the decision text.

## Global Constraints

- The final layout is exactly:

  | Old path | New path |
  | --- | --- |
  | `apps/mobile` | `mobile` |
  | `services/sync-api` | `backend/api` |
  | `services/kill-switch` | `backend/kill-switch` |
  | `infra` | `backend/infra` |
  | `site` | `web` |
  | `packages/sudoku-core` | `shared/core` |
  | `packages/sync-contract` | `shared/sync-contract` |
  | `contracts` | `shared/model-contract` |
  | `fixtures` | `shared/fixtures` |
  | `data` | `ml/dataset` |
  | `scripts` | `tools` |
  | `sst.config.ts`, `sst-env.d.ts` | stay at the root |

- Package names do not change, except `@sudoku/site`, which becomes `@sudoku/web`. The `mobile` package name stays `mobile`.
- Obey every `SUD-xx` constraint. SUD-07: `ml/` and the TypeScript side share files only. SUD-08: no training image or private fixture enters git. SUD-04: `@sudoku/core` has no dependencies.
- Do not rename `.github/workflows/deploy-api-dev.yml` or `deploy-api-production.yml`. Do not add a job `environment` to them. The AWS trust policy depends on the file names.
- Do not run `sst deploy`, `sst remove` or any AWS command. The user runs them. Never use an employer AWS profile.
- Do not rewrite the decision text of ADR-001 to ADR-028. Fix only their relative links.
- Do not touch `docs/superpowers/plans/*` (except this file) or `docs/research/*`, except for relative links.
- Write all prose in Simplified Technical English, light (`AGENTS.md`). Do not write TODO, FIXME, XXX or HACK.
- Commits follow Conventional Commits and name the issue: `chore(repo): move infra into backend (#N)`.
- Work in the main checkout `/Users/felix/projects/sudoku`, not in a worktree. A worktree has no copy of the git-ignored images and model file, so `git mv` would not carry them.
- Branch from `origin/develop`. Open each PR against `develop`. `main` is stale.
- Do not commit, push or open a PR before the user allows it. Task 0 asks once. Never merge. The user merges.
- Per `AGENTS.md`, a fresh-context reviewer checks each PR before the user merges it.

## Review Focus

The five failures that are most likely to bite, with the test that pins each. Each owning task has the step.

1. **The architecture rules stop checking.** `.dependency-cruiser.cjs` has regexes with old paths. A wrong path makes a rule match nothing, and `just boundaries` still passes. Pinned by the module count and a deliberate violation (canary) in each move task.
2. **Git tracks the private training images.** An old `.gitignore` entry such as `data/images/` no longer matches after the move. Pinned by `git check-ignore` and `git status --porcelain` in Task 5.
3. **CI skips the changed code.** A workflow path filter with an old path does not run. Pinned by reading the checks of the draft PR in each move task.
4. **The lint overrides stop applying.** `.oxlintrc.json` has overrides for `apps/mobile/**`. Without them the colour rule and the parent-import rule go quiet. Pinned by a colour-literal canary in Task 4.
5. **The dataset root points at an empty folder.** `ml/src/sudoku_ml/data_paths.py` sets `DATA_ROOT`. Pinned by the updated pytest and `just check-data` in Task 5.

---

## File map

Scratch (outside the repository, in `$WORK`, the scratchpad directory of the session):

- `$WORK/relink.py`: rewrites relative Markdown links before a move.
- `$WORK/rewrite_prose.py`: renames old folders in prose and comments.
- `$WORK/pr1.moves.json`, `pr2.moves.json`, `pr3.moves.json`: folder maps for `relink.py`.
- `$WORK/pr1.rules.json`, `pr2.rules.json`, `pr3.rules.json`: patterns for `rewrite_prose.py`.
- `$WORK/baseline/`: outputs before any change.

Repository, created:

- `docs/architecture/adr/adr-029-repository-layout.md`
- `tools/layout/check-layout.mjs`, `tools/layout/check-layout.test.mjs` (Task 6)

Repository, modified by hand (exact edits are in the tasks): `pnpm-workspace.yaml`, `package.json`, `sst.config.ts`, `justfile`, `.gitignore`, `.oxlintrc.json`, `.oxfmtrc.json`, `tsconfig.boundaries.json`, `tsconfig.infra.json`, `.dependency-cruiser.cjs`, `.github/workflows/*.yml`, `.github/actions/aws-guard/action.yml`, `web/package.json`, `web/vercel.json`, the infra tests, `mobile/tsconfig.json`, `mobile/src/scanner/preprocess.test.ts`, `ml/src/sudoku_ml/*.py` and tests, `docs/architecture/05-building-block-view.md`, `00-DECISIONS.md`, `09-architecture-decisions.md`, `12-glossary.md`.

---

### Task 0: Preconditions, backup and baseline

**Files:** none in the repository.

**Produces:** `$WORK/baseline/*.txt`, a user decision on commits, a backup of the dataset.

- [ ] **Step 1: Ask the user three things, once**

  Ask: (a) may you commit and push branches and open PRs? (b) which milestone for the issue (default `M0 Walking skeleton`)? (c) is a Docker daemon running (needed by `just test-api`)? Record the answers. Stop if (a) is no.

- [ ] **Step 2: Check the tree and set variables**

```bash
cd /Users/felix/projects/sudoku
git status --porcelain            # expect: empty output
git fetch origin
git switch develop && git pull --ff-only
export WORK="$TMPDIR/restructure"; mkdir -p "$WORK/baseline"
```
  Use the scratchpad directory from the session instead of `$TMPDIR` if the system prompt names one. Expected: the status output is empty. If it is not, stop and tell the user.

- [ ] **Step 3: Back up the dataset**

  `data/` holds the only copy of the labelled cells (they are not in git, SUD-08).
```bash
ls data/images >/dev/null 2>&1 && echo "images in repo" || echo "images elsewhere (SUDOKU_IMAGES)"
du -sh data
cp -R data "$HOME/sudoku-data-backup-$(date +%Y%m%d)"
ls "$HOME"/sudoku-data-backup-*/cells.csv   # expect: the file is listed
```
  Tell the user where the backup is.

- [ ] **Step 4: Record the baseline**

```bash
pnpm install --frozen-lockfile
pnpm exec sst install --stage felix
just typecheck            2>&1 | tail -20 > "$WORK/baseline/typecheck.txt"
pnpm typecheck:infra      2>&1 | tail -20 > "$WORK/baseline/typecheck-infra.txt"
just lint                 2>&1 | tail -40 > "$WORK/baseline/lint.txt"
just test-ts              2>&1 | tail -60 > "$WORK/baseline/test-ts.txt"
just test-ml              2>&1 | tail -10 > "$WORK/baseline/test-ml.txt"
just check-data           2>&1 | tail -30 > "$WORK/baseline/check-data.txt" || true
just docs-check           2>&1 | tail -10 > "$WORK/baseline/docs-check.txt"
pnpm exec depcruise apps/mobile/index.ts apps/mobile/devChecks.ts apps/mobile/src packages/sudoku-core/src packages/sync-contract/src services/sync-api/src services/kill-switch/src infra sst.config.ts --config .dependency-cruiser.cjs --output-type json \
  | python3 -c "import json,sys; s=json.load(sys.stdin)['summary']; print(s['totalCruised'], s['totalDependenciesCruised'], s['error'])" > "$WORK/baseline/depcruise.txt"
cat "$WORK/baseline/depcruise.txt"   # three numbers; the third must be 0
git ls-files | wc -l > "$WORK/baseline/tracked-files.txt"
```
  Expected: every command passes. `just test-api` needs Docker. Run it if the user said yes, and save its tail to `$WORK/baseline/test-api.txt`. If a baseline command fails on a clean `develop`, stop and tell the user. Do not start the move on a red baseline.

---

### Task 1: The issue, ADR-029 and the decision rows (PR 0, docs only)

**Files:**
- Create: `docs/architecture/adr/adr-029-repository-layout.md`
- Modify: `docs/architecture/00-DECISIONS.md`, `docs/architecture/09-architecture-decisions.md`, `docs/architecture/12-glossary.md`

**Produces:** the issue number `$ISSUE`, used in every commit message later.

- [ ] **Step 1: Show the issue text to the user and wait for approval**

  `AGENTS.md`: do not create an issue without approval. Title: `Move the repository to mobile, ml, backend and web`. Labels `type: chore`, `area: infra`. Milestone from Task 0. Body (use the `.github/ISSUE_TEMPLATE/` section names if a template fits; there is no chore template, so use this):

```markdown
## Why
The repository has 11 top-level folders. The goal was one folder per part: the app, the machine learning and the backend.

## What
Move the folders as ADR-029 describes. Three PRs: backend and web, then mobile, then shared, dataset and tools. A guard in `just lint` keeps the root clean.

## Acceptance criteria
- [ ] ADR-029 is accepted and `00-DECISIONS.md` has SUD-12
- [ ] `backend/` and `web/` are in place, `sst diff --stage dev` shows no replaced resource, the dev deploy passes
- [ ] The Vercel Root Directory is `web` and the site works
- [ ] `mobile/` is in place and an iPhone build runs
- [ ] `shared/`, `ml/dataset/` and `tools/` are in place and `just check-data` passes
- [ ] `just lint` fails on an unexpected root folder
- [ ] No link in the docs is broken
```

  After the user approves:
```bash
gh issue create --title "Move the repository to mobile, ml, backend and web" \
  --label "type: chore" --label "area: infra" --milestone "M0 Walking skeleton" --body-file "$WORK/issue.md"
export ISSUE=<the number that gh prints>
```
  Write the body to `$WORK/issue.md` first. Replace the milestone with the user's answer.

- [ ] **Step 2: Create the branch**

```bash
git switch -c chore/$ISSUE-adr-repository-layout origin/develop
```

- [ ] **Step 3: Write ADR-029**

  Create `docs/architecture/adr/adr-029-repository-layout.md` with this content (the front matter and sections follow the ADR convention in `AGENTS.md`):

````markdown
---
status: DRAFT
---

# ADR-029: Repository layout: one folder per area

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Proposed   |
| Date    | 2026-10-16 |
| Contact | Felix      |

Supersedes the folder layout in [ADR-001](adr-001-polyglot-monorepo.md),
[ADR-008](adr-008-package-boundaries.md) and
[ADR-018](adr-018-one-data-folder-two-tables.md). Their other decisions stay.

## Context

The repository grew to 11 top-level folders: `apps`, `packages`, `services`, `infra`, `site`,
`contracts`, `fixtures`, `data`, `scripts`, `ml` and `docs`. The goal was one folder for the
app, one for the machine learning and one for the backend. A new reader cannot see the three
parts. The backend sits in two folders. The dataset sits next to the code that owns it.

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| Keep `apps/`, `packages/`, `services/` | The usual pnpm and Turborepo names. No move | The product parts are not visible. The backend stays in two folders |
| **One folder per area, plus `shared/`** | The top level shows the parts. Python and TypeScript sit side by side without a fake package | Every path changes once. The names differ from the common convention |
| Add Turborepo or Nx | Task cache and a task graph | `ml/` stays outside it. The repository has few packages. No gain now |

## Decision

1. The root holds these folders: `mobile/`, `ml/`, `backend/`, `web/`, `shared/`, `tools/`, `docs/` and `.github/`.
2. `mobile/` is the Expo app. `web/` is the static site on Vercel. `ml/` is the Python project, with its dataset in `ml/dataset/`.
3. `backend/api/` and `backend/kill-switch/` are the Lambda packages. `backend/infra/` holds the SST code.
4. `sst.config.ts` and its generated `.sst/` folder stay at the root. SST documents the root as the place for them. A move would change handler paths, CI and the state folder, for no gain.
5. `shared/core` (`@sudoku/core`) and `shared/sync-contract` are pnpm packages. `shared/model-contract` and `shared/fixtures` are plain files that Python and TypeScript both read. They are not packages and not in the workspace.
6. `tools/` holds the developer scripts: the oxlint plugin, the icon renderer, the link check and the layout check.
7. The workspace globs are explicit: `mobile`, `web`, `backend/api`, `backend/kill-switch`, `shared/core`, `shared/sync-contract`.
8. SUD-12: the root holds only the entries of decision 1 and the known root files. `just lint` runs `tools/layout/check-layout.mjs` to check it.

## Consequences

- Every path in configs, workflows, docs and tests changes. Package names do not change, except `@sudoku/site`, which becomes `@sudoku/web`.
- The Vercel Root Directory changes from `site` to `web` by hand.
- The SST resource names and the AWS trust policy do not contain a folder path, so a deploy changes only the code of the Lambdas.
- A new top-level folder needs a new ADR, because SUD-12 fails the lint.

## Reassessment Triggers

- A second deployable web or mobile app appears. Then `apps/` may fit again.
- CI time grows past 15 minutes. Then add a task cache.
- SST changes where it expects `sst.config.ts`.
````

- [ ] **Step 4: Add the decision rows**

  In `docs/architecture/00-DECISIONS.md`, add two rows with the same column format as the neighbouring rows. Put the SUD-12 row directly after the SUD-11 row, and the ADR-029 row directly after the ADR-028 row:
```markdown
| SUD-12 | The repository root MUST hold only the folders and files that ADR-029 lists. `just lint` checks it. | Cross-concept | 2026-10-16 | Felix | [ADR-029](adr/adr-029-repository-layout.md) |
| ADR-029 | One folder per area: `mobile`, `ml`, `backend`, `web`, plus `shared`, `tools` and `docs`. `sst.config.ts` stays at the root. Supersedes the folder layout of ADR-001, ADR-008 and ADR-018. | Systemic | 2026-10-16 | Felix | [ADR-029](adr/adr-029-repository-layout.md) |
```
  In `docs/architecture/09-architecture-decisions.md`, add after the ADR-028 row:
```markdown
| ADR-029 | One folder per area: `mobile`, `ml`, `backend`, `web`, plus `shared`, `tools` and `docs`. `sst.config.ts` stays at the root. Supersedes the folder layout of ADR-001, ADR-008 and ADR-018 | Proposed | 2026-10-16 | [ADR-029](./adr/adr-029-repository-layout.md) |
```
  In `docs/architecture/12-glossary.md`, add the terms **Area** (a top-level folder that holds one deliverable: `mobile`, `ml`, `backend` or `web`) and **Shared** (the folder for code and files that more than one area uses). Copy the row format of an existing glossary row.

- [ ] **Step 5: Check and commit**

```bash
just docs-check          # expect: no broken link
git add docs && git commit -m "docs(architecture): add ADR-029, the repository layout (#$ISSUE)"
```
  Open the PR only if the user allowed it: `Part of #$ISSUE`, base `develop`. Wait for the user to merge before Task 3.

---

### Task 2: The scratch tools

**Files:** `$WORK/relink.py`, `$WORK/rewrite_prose.py` (outside the repository).

- [ ] **Step 1: Write `$WORK/relink.py`**

```python
#!/usr/bin/env python3
"""Rewrite relative Markdown links before folders move.

Usage: relink.py MOVES.json   (run in the repository root, before git mv)
MOVES.json maps old repo-relative folders to new ones, for example {"infra": "backend/infra"}."""

import json
import os
import re
import subprocess
import sys

LINK = re.compile(r"\]\(([^)#\s]+)(#[^)]*)?\)")


def new_path(rel, moves):
    for old, new in moves:
        if rel == old or rel.startswith(old + "/"):
            return new + rel[len(old):]
    return rel


def main():
    with open(sys.argv[1], encoding="utf-8") as handle:
        moves = sorted(json.load(handle).items(), key=lambda move: -len(move[0]))
    files = subprocess.check_output(["git", "ls-files", "*.md"], text=True).split("\n")
    changed = 0
    for file in filter(None, files):
        with open(file, encoding="utf-8") as handle:
            text = handle.read()
        new_file = new_path(file, moves)

        def fix(match, file=file, new_file=new_file):
            target = match.group(1)
            if target.startswith(("http://", "https://", "mailto:", "/")):
                return match.group(0)
            resolved = os.path.normpath(os.path.join(os.path.dirname(file), target))
            if resolved.startswith("..") or not os.path.exists(resolved):
                return match.group(0)
            new_target = new_path(resolved, moves)
            if new_target == resolved and new_file == file:
                return match.group(0)
            rel = os.path.relpath(new_target, os.path.dirname(new_file) or ".")
            if target.endswith("/"):
                rel += "/"
            return "](" + rel + (match.group(2) or "") + ")"

        updated = LINK.sub(fix, text)
        if updated != text:
            with open(file, "w", encoding="utf-8") as handle:
                handle.write(updated)
            changed += 1
    print(f"relinked {changed} files")


main()
```

- [ ] **Step 2: Write `$WORK/rewrite_prose.py`**

```python
#!/usr/bin/env python3
"""Rename old folders in prose and comments.

Usage: rewrite_prose.py RULES.json FILE...
RULES.json is a list of [regex, replacement] pairs. A pattern matches only when no word
character, dot, slash or hyphen comes before it, so ../infra/ and ml/data/ stay."""

import json
import re
import sys


def main():
    with open(sys.argv[1], encoding="utf-8") as handle:
        rules = json.load(handle)
    for file in sys.argv[2:]:
        with open(file, encoding="utf-8") as handle:
            text = handle.read()
        updated = text
        for pattern, replacement in rules:
            updated = re.sub(r"(?<![\w./-])" + pattern, replacement, updated)
        if updated != text:
            with open(file, "w", encoding="utf-8") as handle:
                handle.write(updated)
            print(file)


main()
```

- [ ] **Step 3: Test the tools on a throw-away copy**

```bash
rm -rf "$WORK/probe" && git worktree list >/dev/null
mkdir -p "$WORK/probe/a" && cd "$WORK/probe" && git init -q .
printf '# A\n[b](../b/B.md) and [self](A2.md)\n' > a/A.md; printf 'x\n' > a/A2.md
mkdir b && printf '# B\n[a](../a/A.md)\n' > b/B.md
git add . && git -c user.email=t@t -c user.name=t commit -qm init
echo '{"a": "z/a"}' > m.json && python3 "$WORK/relink.py" m.json
grep -n "](" a/A.md b/B.md
cd /Users/felix/projects/sudoku
```
  Expected output: `relinked 2 files`, then `a/A.md:2:[b](../../b/B.md) and [self](A2.md)` and `b/B.md:2:[a](../z/a/A.md)`. The links are rewritten for the new place of the folder `a`, which moves to `z/a`. If the output differs, fix the script before you continue.

---

### Task 3: PR 1, `backend/` and `web/`

**Files:** see the steps. Branch `chore/$ISSUE-move-backend-and-web`.

**Interfaces:** consumes `$ISSUE`, `$WORK`. Produces the folders `backend/api`, `backend/kill-switch`, `backend/infra`, `web`.

- [ ] **Step 1: Branch and map files**

```bash
git switch -c chore/$ISSUE-move-backend-and-web origin/develop
cat > "$WORK/pr1.moves.json" <<'EOF'
{"infra": "backend/infra", "services/sync-api": "backend/api", "services/kill-switch": "backend/kill-switch", "site": "web"}
EOF
cat > "$WORK/pr1.rules.json" <<'EOF'
[["infra/", "backend/infra/"], ["services/sync-api", "backend/api"], ["services/kill-switch", "backend/kill-switch"], ["site/", "web/"], ["@sudoku/site\\b", "@sudoku/web"]]
EOF
```

- [ ] **Step 2: Rewrite links and prose, then move**

```bash
python3 "$WORK/relink.py" "$WORK/pr1.moves.json"
git grep -lE "(infra/|services/|site/|@sudoku/site)" -- '*.md' '*.ts' '*.tsx' '*.mjs' '*.py' '*.html' \
  ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' ':!pnpm-lock.yaml' > "$WORK/pr1.files"
xargs python3 "$WORK/rewrite_prose.py" "$WORK/pr1.rules.json" < "$WORK/pr1.files"
mkdir -p backend
git mv infra backend/infra
git mv services/sync-api backend/api
git mv services/kill-switch backend/kill-switch
rmdir services 2>/dev/null || ls -la services
git mv site web
```
  Expected: `services/` is gone. If `ls` lists real files in it, stop and tell the user. Ignored files (`node_modules`, `sst-env.d.ts`, `dist`) move with each folder.

- [ ] **Step 3: Edit the configs by hand**

  Use the Edit tool. Each line is old → new.

  `pnpm-workspace.yaml` (the `packages:` list):
```yaml
packages:
  - apps/*
  - packages/*
  - backend/api
  - backend/kill-switch
  - web
```

  `sst.config.ts`: replace `./infra/` with `./backend/infra/` in all 11 imports, and replace the text `in infra/config.ts` with `in backend/infra/config.ts` in the console message (line 56). The reference line `/// <reference path="./.sst/platform/config.d.ts" />` does not change.

  `backend/infra/` files, from `backend/infra/` upward:
  - `api-on.ts` lines 6-8: `'../services/kill-switch/src/` → `'../kill-switch/src/` (three imports).
  - `kill-switch-settings.ts` line 4: `'../services/kill-switch/src/flag.ts'` → `'../kill-switch/src/flag.ts'`.
  - `storage.ts` line 1: `'../services/sync-api/src/tableDesign.ts'` → `'../api/src/tableDesign.ts'`.
  - `api.ts` line 11: `'services/sync-api/src/handler.handler'` → `'backend/api/src/handler.handler'`. (SST resolves the handler from the root, where `sst.config.ts` is.)
  - `kill-switch.ts` line 51: `'services/kill-switch/src/handler.handler'` → `'backend/kill-switch/src/handler.handler'`.
  - `workflows.test.ts` line 8: `'../.github/'` → `'../../.github/'`.
  - `sst-config.test.ts` line 5: `'../sst.config.ts'` → `'../../sst.config.ts'`.
  - `defaults.test.ts` line 7: `` `../${file}` `` → `` `../../${file}` ``; line 51: `root('infra/api.ts')` → `root('backend/infra/api.ts')`.

  `tsconfig.infra.json`: `"infra/**/*.ts"` → `"backend/infra/**/*.ts"`.

  `tsconfig.boundaries.json` (`include`): `"services/sync-api/src"` → `"backend/api/src"`; `"services/kill-switch/src"` → `"backend/kill-switch/src"`.

  `package.json` (`boundaries` script): replace `services/sync-api/src services/kill-switch/src infra sst.config.ts` with `backend/api/src backend/kill-switch/src backend/infra sst.config.ts`.

  `.dependency-cruiser.cjs`. Keep every rule name. Change only these fields:
  - `adr-027-app-does-not-import-infra`: `to: { path: '^(infra/|sst\\.config\\.ts$)' }` → `to: { path: '^(backend/infra/|sst\\.config\\.ts$)' }`.
  - `adr-027-app-does-not-import-services`: `to: { path: '^services/' }` → `to: { path: '^backend/(api|kill-switch)/' }`.
  - `adr-027-services-do-not-import-the-app`: `from: { path: '^services/' }` → `from: { path: '^backend/(api|kill-switch)/' }`.
  - `adr-027-services-do-not-import-infra`: `from: { path: '^services/' }` → `from: { path: '^backend/(api|kill-switch)/' }` and `to: { path: '^(infra/|sst\\.config\\.ts$)' }` → `to: { path: '^(backend/infra/|sst\\.config\\.ts$)' }`.
  - `adr-027-infra-reads-only-shared-lambda-files`: `from: { path: '^(infra/|sst\\.config\\.ts$)' }` → `from: { path: '^(backend/infra/|sst\\.config\\.ts$)' }`; `path: '^services/'` → `path: '^backend/(api|kill-switch)/'`; `pathNot: ['^services/sync-api/src/tableDesign\\.ts$', '^services/kill-switch/src/']` → `pathNot: ['^backend/api/src/tableDesign\\.ts$', '^backend/kill-switch/src/']`; in the `comment` text, `infra/storage.ts` → `backend/infra/storage.ts`, `infra/api-on.ts` → `backend/infra/api-on.ts` and `services/kill-switch/src` → `backend/kill-switch/src`.

  `justfile`:
  - `test-ts`: `node --test 'infra/*.test.ts'` → `node --test 'backend/infra/*.test.ts'`.
  - `docs-check`: replace the words `infra services site` at the end of the line with `backend web`.
  - `deploy-api`, `api-on`, `diff-api`, `remove-api`: `node infra/` → `node backend/infra/` (every occurrence).
  - `smoke-api`: `node services/sync-api/scripts/smoke.ts` → `node backend/api/scripts/smoke.ts`.
  - Comments: `infra/` → `backend/infra/` where a comment names the folder (the `typecheck-infra` comment).

  `.github/workflows/ci-ts.yml` (`paths`): replace the two lines `- services/**` and `- infra/**` with the single line `- backend/**`. Keep the order of the other lines.

  `.github/workflows/deploy-api-dev.yml` (`paths`): replace `- infra/**` and `- services/**` with `- backend/**`. Keep `- packages/sync-contract/**` (it moves in PR 3).

  `.github/actions/aws-guard/action.yml`: `node infra/check-account.ts` → `node backend/infra/check-account.ts`; `node infra/kill-switch-check.ts "$STAGE"` → `node backend/infra/kill-switch-check.ts "$STAGE"`; in the comment, `infra/config.ts` → `backend/infra/config.ts` and `infra/workflows.test.ts` → `backend/infra/workflows.test.ts`.

  `web/package.json`: `"name": "@sudoku/site"` → `"name": "@sudoku/web"`.
  `web/vercel.json`: `--filter @sudoku/site...` → `--filter @sudoku/web...`.
  Then run `git grep -n "@sudoku/site"`. Expected: no match outside `docs/superpowers` and `docs/research`.

- [ ] **Step 4: Find the paths that remain**

```bash
pnpm install                       # regenerates pnpm-lock.yaml importer paths
git grep -nE "(^|[^/[:alnum:]_.-])(infra|services|site)/" -- . \
  ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' ':!pnpm-lock.yaml' ':!ml/uv.lock'
```
  Expected: no output that names the old folders as paths. Fix every real hit with the Edit tool. These hits are fine: the word "site" or "services" in normal prose, and the `docs/architecture/adr/` files. In `docs/architecture/05-building-block-view.md` the tree still shows the old folders. Task 5 rewrites it. Leave it.

- [ ] **Step 5: Run the checks**

```bash
pnpm exec sst install --stage felix
just typecheck && pnpm typecheck:infra
just lint
just test-ts
just docs-check
```
  Expected: all pass. If Docker runs, `just test-api` passes too.

- [ ] **Step 6: Boundary gate (Review Focus 1)**

```bash
pnpm exec depcruise apps/mobile/index.ts apps/mobile/devChecks.ts apps/mobile/src packages/sudoku-core/src packages/sync-contract/src backend/api/src backend/kill-switch/src backend/infra sst.config.ts --config .dependency-cruiser.cjs --output-type json \
  | python3 -c "import json,sys; s=json.load(sys.stdin)['summary']; print(s['totalCruised'], s['totalDependenciesCruised'], s['error'])"
cat "$WORK/baseline/depcruise.txt"
```
  Expected: the two lines show the same three numbers. (`pnpm boundaries` runs the same command with the new `package.json` paths. The two must agree.) Then the canary:
```bash
printf "import '../../infra/config.ts'\n" > backend/api/src/zz_canary.ts
pnpm boundaries; echo "exit $?"      # expect: exit 1 and the rule adr-027-services-do-not-import-infra
rm backend/api/src/zz_canary.ts
pnpm boundaries; echo "exit $?"      # expect: exit 0
```
  If the canary does not fail, a rule has a wrong path. Fix the regex before you continue.

- [ ] **Step 7: Format gate**

```bash
just format && git status --porcelain | grep -v '^R ' | head
```
  Expected: `just format` changes nothing that you did not edit. If it rewrites files you did not touch, an `ignorePatterns` entry is wrong. Investigate.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore(repo): move infra, services and site into backend and web (#$ISSUE)"
```
  The `git mv` and the edits stay in one commit, because the tree must be green in every commit.

- [ ] **Step 9: Ask the user for the deploy checks**

  Tell the user, in this order:
  1. `just aws-login`, then `just diff-api dev`. Expected: the diff shows an in-place update of the Lambda functions (`SyncApiFunction`, the kill switch function). It must show no `Replace`, no `Delete`, and no change to the table, the roles, the API or the budget. Send the output to you.
  2. Change the Vercel Root Directory from `site` to `web` just before the merge. Keep "Include source files outside of the Root Directory" on.
  3. After the merge, the `deploy-api-dev` run must pass. Then `just smoke-api dev <user>` with `CLERK_SECRET_KEY` of the development instance.
  Read the diff the user sends. If it shows a replace or delete, stop. Do not continue to PR 2.

- [ ] **Step 10: Draft PR and CI check (Review Focus 3)**

  If the user allowed it: `git push -u origin HEAD`, then `gh pr create --draft --base develop` with the body `Part of #$ISSUE`, the list of moves, and the gate results. Then:
```bash
gh pr checks --watch
```
  Expected: `ci-ts`, `ci-docs` and `ci-workflows` run and pass. `ci-ml` does not run. If `ci-ts` did not run, the path filter is wrong. Fix it.

- [ ] **Step 11: Fresh reviewer**

  Spawn a Sonnet Agent with only this brief: "Review the diff of this branch against origin/develop. Find any remaining reference to `infra/`, `services/` or `site/` as a path, any rule in `.dependency-cruiser.cjs` whose regex cannot match a real file, and any workflow path filter that misses a moved folder. Report findings. Do not edit." Fix the findings or answer them in the PR. Then wait for the user to merge.

---

### Task 4: PR 2, `mobile/`

**Files:** branch `chore/$ISSUE-move-mobile`, from the updated `origin/develop` after the user merged PR 1.

- [ ] **Step 1: Branch and map files**

```bash
git fetch origin && git switch -c chore/$ISSUE-move-mobile origin/develop
echo '{"apps/mobile": "mobile"}' > "$WORK/pr2.moves.json"
echo '[["apps/mobile", "mobile"]]' > "$WORK/pr2.rules.json"
ls apps          # expect: only "mobile"
```

- [ ] **Step 2: Rewrite links and prose, then move**

```bash
python3 "$WORK/relink.py" "$WORK/pr2.moves.json"
git grep -l "apps/mobile" -- '*.md' '*.ts' '*.tsx' '*.mjs' '*.py' '*.html' \
  ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' > "$WORK/pr2.files"
xargs python3 "$WORK/rewrite_prose.py" "$WORK/pr2.rules.json" < "$WORK/pr2.files"
git mv apps/mobile mobile
rmdir apps
```

- [ ] **Step 3: Edit the configs by hand**

  `pnpm-workspace.yaml`: replace `- apps/*` with `- mobile`.

  `mobile/tsconfig.json`: `"extends": ["../../tsconfig.base.json", "expo/tsconfig.base"]` → `"extends": ["../tsconfig.base.json", "expo/tsconfig.base"]`. (The folder is one level closer to the root.)

  `mobile/src/scanner/preprocess.test.ts` line 6: `'../../../../fixtures/preprocess'` → `'../../../fixtures/preprocess'`. (Fixtures stay at the root until PR 3.)

  `mobile/` other files: `grep -rn "\.\./\.\./" mobile --include=*.ts --include=*.tsx --include=*.js --include=*.json -l` must list nothing that points outside the folder. Check `mobile/metro.config.js`, `mobile/babel.config.js` and `mobile/app.json`: they use `__dirname` and `./assets`, so they need no change.

  Use sed for the config files that only rename the folder (macOS `sed -i ''`):
```bash
sed -i '' 's#apps/mobile/#mobile/#g' tsconfig.boundaries.json .oxlintrc.json .oxfmtrc.json
sed -i '' 's#apps/mobile#mobile#g' justfile package.json scripts/icons/glyph.mjs scripts/icons/render.mjs
sed -i '' 's#^apps/mobile/#mobile/#' .gitignore
sed -i '' 's#apps/mobile#mobile#g' .github/workflows/ci-ts.yml
```
  Then fix by hand what sed cannot know:
  - `tsconfig.boundaries.json`: the `paths` entries become `"@/*": ["./mobile/src/*"]` and `"@assets/*": ["./mobile/assets/*"]`. The `include` entry `mobile/App.tsx` stays as it is (the file does not exist today, and the entry is harmless).
  - `.github/workflows/ci-ts.yml`: the filter line `- apps/**` becomes `- mobile/**`. (The sed above does not match `apps/**`.) The `touch` line must now read `touch mobile/assets/models/cell-classifier.tflite`.
  - `justfile`: `ios-dev`, `ios-release`: `cd apps/mobile` → `cd mobile` (sed did it; confirm). `install-model`: `../apps/mobile/assets/models` → `../mobile/assets/models`. `bundle`: `test -f mobile/assets/models/cell-classifier.tflite`.
  - `.dependency-cruiser.cjs`:
```bash
sed -i '' "s#\^apps/mobile/#^mobile/#g" .dependency-cruiser.cjs
```
    Then edit these by hand:
    - `from: { path: '^(apps|packages)/' }` → `from: { path: '^(mobile|packages)/' }` (two rules).
    - In `adr-027-services-do-not-import-the-app`: `to: { path: '^apps/' }` → `to: { path: '^mobile/' }`.
    - `exclude: { path: '^apps/[^/]+/(dist|\\.expo)/' }` → `exclude: { path: '^mobile/(dist|\\.expo)/' }`.
    - The comment `copied from apps/mobile/tsconfig.json` → `copied from mobile/tsconfig.json`.
    - Check that no `apps` is left: `grep -n "apps" .dependency-cruiser.cjs` must print nothing.
  - `package.json` `boundaries` script: it must now read `depcruise mobile/index.ts mobile/devChecks.ts mobile/src packages/sudoku-core/src ...`.
  - `.oxlintrc.json` overrides now read `mobile/**`, `mobile/**/*.ts` and `mobile/src/theme/**`. `.oxfmtrc.json` reads `mobile/ios/**`, `mobile/android/**`, `mobile/assets/models/**`.

- [ ] **Step 4: Find the paths that remain, then rebuild local state**

```bash
git grep -n "apps/" -- . ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' ':!pnpm-lock.yaml'
pnpm install
rm -rf mobile/.expo mobile/dist
```
  Expected: the grep shows no path use of `apps/`. Fix real hits. `pnpm install` relinks `mobile/node_modules`.

- [ ] **Step 5: Run the checks**

```bash
just typecheck
just lint
just test-ts
just docs-check
just bundle          # the local model file moved with the folder; if it is missing, run: touch mobile/assets/models/cell-classifier.tflite
```
  Expected: all pass.

- [ ] **Step 6: Gates (Review Focus 1 and 4)**

  Boundary count:
```bash
pnpm exec depcruise mobile/index.ts mobile/devChecks.ts mobile/src packages/sudoku-core/src packages/sync-contract/src backend/api/src backend/kill-switch/src backend/infra sst.config.ts --config .dependency-cruiser.cjs --output-type json \
  | python3 -c "import json,sys; s=json.load(sys.stdin)['summary']; print(s['totalCruised'], s['totalDependenciesCruised'], s['error'])"
cat "$WORK/baseline/depcruise.txt"
```
  Expected: same three numbers. Then the canaries:
```bash
printf "import '../scanner/index'\n" > mobile/src/game/zz_canary.ts
pnpm boundaries; echo "exit $?"     # expect: exit 1 and the rule sud-03-game-does-not-use-scanner
rm mobile/src/game/zz_canary.ts
printf "export const colour = '#ff0000'\n" > mobile/src/zz_canary.ts
pnpm lint; echo "exit $?"           # expect: exit 1 and sudoku/no-colour-literal
rm mobile/src/zz_canary.ts
just lint; echo "exit $?"           # expect: exit 0
just format && git status --porcelain | grep -v '^R ' | head   # expect: only files you edited
```
  If a canary passes, an override or a rule has a wrong path. Fix it.

- [ ] **Step 7: Commit, draft PR, CI, reviewer**

```bash
git add -A && git commit -m "chore(repo): move apps/mobile to mobile (#$ISSUE)"
```
  Push, open the draft PR with `Part of #$ISSUE`, and run `gh pr checks --watch`. Expected: `ci-ts`, `ci-docs` and `ci-workflows` run and pass. Spawn the same kind of Sonnet reviewer as in Task 3, with the focus: remaining `apps/` paths, the lint overrides, the tsconfig depth.

- [ ] **Step 8: Ask the user for the iPhone test**

  Tell the user to run `just ios-dev <device>` (find the UDID with `xcrun devicectl list devices`), then open the app, play a game and scan a sudoku. The build runs `expo prebuild --clean`, so the old `ios/` folder is rebuilt. Wait for the user's result. A passed iPhone test is the user's signal to merge. Do not run the build yourself.

---

### Task 5: PR 3, `shared/`, `ml/dataset/` and `tools/`

**Files:** branch `chore/$ISSUE-move-shared-dataset-tools`, from `origin/develop` after PR 2.

- [ ] **Step 1: Branch, back up again and map files**

```bash
git fetch origin && git switch -c chore/$ISSUE-move-shared-dataset-tools origin/develop
du -sh data && ls "$HOME"/sudoku-data-backup-*/cells.csv    # the backup from Task 0 exists
cat > "$WORK/pr3.moves.json" <<'EOF'
{"packages/sudoku-core": "shared/core", "packages/sync-contract": "shared/sync-contract", "contracts": "shared/model-contract", "fixtures": "shared/fixtures", "data": "ml/dataset", "scripts": "tools"}
EOF
cat > "$WORK/pr3.rules.json" <<'EOF'
[["packages/sudoku-core", "shared/core"], ["packages/sync-contract", "shared/sync-contract"], ["contracts/", "shared/model-contract/"], ["fixtures/", "shared/fixtures/"], ["data/", "ml/dataset/"], ["scripts/", "tools/"]]
EOF
```

- [ ] **Step 2: Rewrite links and prose**

```bash
python3 "$WORK/relink.py" "$WORK/pr3.moves.json"
git grep -lE "(packages/|contracts/|fixtures/|data/|scripts/)" -- '*.md' '*.ts' '*.tsx' '*.mjs' '*.py' '*.html' \
  ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' ':!pnpm-lock.yaml' \
  ':!ml/src/sudoku_ml/migrate_layout.py' ':!ml/tests/test_migrate_layout.py' > "$WORK/pr3.files"
xargs python3 "$WORK/rewrite_prose.py" "$WORK/pr3.rules.json" < "$WORK/pr3.files"
git diff --stat | tail -3
```
  Then read `git diff` of the changed `.py`, `.html` and `.ts` files. The rewriter renames `data/` to `ml/dataset/`. Check that the new wording is true, and fix these by hand:
  - `ml/src/sudoku_ml/data_paths.py` docstring: `The tables live in ml/dataset/ at the repository root.` → `The tables live in `ml/dataset/`.`
  - `ml/src/sudoku_ml/label_page.html` line 1084: `git add data` → `git add ml/dataset`; and `or data/work/.` → `or ml/dataset/work/.`
  - `ml/src/sudoku_ml/migrate_layout.py` lines 6-7 and 198: the lines that name the new location read `ml/dataset/cells.csv`, `ml/dataset/sudoku-photos.csv`, `ml/dataset/kind-checks.jsonl`. Keep `<old>/data/` as it is (the old layout).
  - `ml/src/sudoku_ml/train.py` line 154: `the repository's data/` → `ml/dataset/`.

- [ ] **Step 3: Move**

```bash
mkdir -p shared
git mv packages/sudoku-core shared/core
git mv packages/sync-contract shared/sync-contract
rmdir packages
git mv contracts shared/model-contract
git mv fixtures shared/fixtures
git mv data ml/dataset
git mv scripts tools
```
  `git mv data ml/dataset` moves the git-ignored images and `work/` with the folder. Expected: `packages/` is gone. If `rmdir` fails, run `ls packages` and tell the user.

- [ ] **Step 4: Fix `.gitignore` before anything else (Review Focus 2)**

  Edit `.gitignore`:
  - `data/images/` → `ml/dataset/images/`
  - `data/work/` → `ml/dataset/work/`
  - `data/*.part` → `ml/dataset/*.part`
  Keep `ml/data/` and `ml/artifacts/` as they are.
```bash
git add -A
git status --porcelain | grep -vE '^R ' | head -40
git check-ignore -v ml/dataset/images ml/dataset/work ml/dataset/test.part
```
  Expected: no `A ` or `??` line for any file under `ml/dataset/images/` or `ml/dataset/work/`. The three `check-ignore` lines show the `.gitignore` rules. If an image file shows as added, run `git reset` at once, fix the ignore rule and repeat. Never commit an image.

- [ ] **Step 5: Edit the configs by hand**

  `pnpm-workspace.yaml` final content of `packages:`
```yaml
packages:
  - mobile
  - web
  - backend/api
  - backend/kill-switch
  - shared/core
  - shared/sync-contract
```
  (`packages/*` is gone. `shared/model-contract` and `shared/fixtures` are not packages.)

  `tsconfig.boundaries.json` `include`: `"packages/sudoku-core/src"` → `"shared/core/src"`; `"packages/sync-contract/src"` → `"shared/sync-contract/src"`.

  `package.json` `boundaries` script: `packages/sudoku-core/src packages/sync-contract/src` → `shared/core/src shared/sync-contract/src`.

  `.dependency-cruiser.cjs`:
```bash
sed -i '' 's#\^packages/sudoku-core#^shared/core#g; s#\^packages/sync-contract#^shared/sync-contract#g; s#packages/sudoku-core/#shared/core/#g; s#packages/sync-contract/#shared/sync-contract/#g' .dependency-cruiser.cjs
sed -i '' "s#\^(mobile|packages)/#^(mobile|shared)/#g" .dependency-cruiser.cjs
```
  Check the rules `sud-04-core-stays-in-its-package` (`pathNot: '^shared/core/'`) and `sync-contract-stays-in-its-package` after the sed.

  `.oxlintrc.json`: `"./scripts/oxlint/sudoku-plugin.mjs"` → `"./tools/oxlint/sudoku-plugin.mjs"`.
  `.oxfmtrc.json`: `"fixtures/**"` → `"shared/fixtures/**"`.

  `justfile`:
  - `test-ts`: `scripts/oxlint` → `tools/oxlint` and `scripts/icons` → `tools/icons` (two lines).
  - `icons`: `node scripts/icons/render.mjs` → `node tools/icons/render.mjs`.
  - `docs-check` becomes:
    `python3 tools/check_links.py docs AGENTS.md README.md mobile shared backend web tools ml/README.md ml/LABELLING.md ml/DATA_SOURCES.md ml/dataset/README.md`
  - `preprocess-fixtures`: `../fixtures/preprocess` → `../shared/fixtures/preprocess`.
  - Comments that name `data/cells.csv`, `data/work/suspects.csv` and `data/`: `data/` → `ml/dataset/` (recipes `dataset-manifest`, `relabel`, `suspects`, `label-cells`, `check-data`, `migrate-layout`). In `migrate-layout` keep `<old_ml_root>/datasets and data/` for the old layout, and change only the target: `into ml/dataset/ and the image store`.

  `.github/workflows/ci-ts.yml`: `- packages/**` → `- shared/**`.
  `.github/workflows/ci-ml.yml`: `- contracts/**` → `- shared/model-contract/**`; `- fixtures/**` → `- shared/fixtures/**`.
  `.github/workflows/ci-docs.yml`: `- scripts/check_links.py` → `- tools/check_links.py`.
  `.github/workflows/deploy-api-dev.yml`: `- packages/sync-contract/**` → `- shared/sync-contract/**`.

  `mobile/src/scanner/preprocess.test.ts` line 6: `'../../../fixtures/preprocess'` → `'../../../shared/fixtures/preprocess'`.

  Python:
  - `ml/src/sudoku_ml/data_paths.py` line 10: `DATA_ROOT = REPO_ROOT / "data"` → `DATA_ROOT = ML_ROOT / "dataset"`. `REPO_ROOT` stays: a relative `SUDOKU_IMAGES` still starts at the repository root.
  - `ml/tests/test_data_paths.py`: import `ML_ROOT` too (`from sudoku_ml.data_paths import DATA_ROOT, IMAGES_ENV, ML_ROOT, REPO_ROOT, DataPaths`) and replace the last test with:
```python
def test_the_dataset_folder_is_inside_ml():
    assert DATA_ROOT == ML_ROOT / "dataset"
    assert (REPO_ROOT / "AGENTS.md").exists()
```
  - `ml/src/sudoku_ml/export.py` line 138: `Path(__file__).parents[3] / "fixtures" / "preprocess"` → `Path(__file__).parents[3] / "shared" / "fixtures" / "preprocess"`.
  - `ml/tests/test_export.py` line 25 and `ml/tests/test_fixtures.py` line 12: `ROOT / "fixtures" / "preprocess"` → `ROOT / "shared" / "fixtures" / "preprocess"`.

  `tools/` scripts: `tools/icons/glyph.mjs` and `render.mjs` use `../../mobile/assets/...` and the depth is unchanged (`tools/icons`). Check that `tools/check_links.py` needs no edit (it takes paths as arguments).

  The generic `ml/uv.lock`, `ml/pyproject.toml` need no edit.

- [ ] **Step 6: Find the paths that remain, then rebuild**

```bash
pnpm install
git grep -nE "(^|[^/[:alnum:]_.-])(packages|contracts|fixtures|data|scripts)/" -- . \
  ':!docs/superpowers' ':!docs/research' ':!docs/architecture/adr' ':!pnpm-lock.yaml' ':!ml/uv.lock' \
  ':!ml/src/sudoku_ml/migrate_layout.py' ':!ml/tests/test_migrate_layout.py'
```
  Expected: no hit that names an old root folder as a path. The folders `backend/api/test/fixtures` (a test folder) and `ml/data/` (the old image location) are fine. Fix every real hit.

- [ ] **Step 7: Rewrite chapter 05 and AGENTS.md by hand**

  In `docs/architecture/05-building-block-view.md`, replace the tree in section 5.1 with the new tree. Keep the existing comment style and the `src/` sub-lines of `mobile/` (rename `apps/` + `mobile/` to one `mobile/` line and adjust the indentation):
```
sudoku/
├── mobile/                  # Expo / React Native app: game UI, scan UI, local storage
│   ├── src/app/ ...         # (keep every sub-line of the old apps/mobile entry)
│   └── assets/models/       # promoted model files + manifest.json (committed)
├── ml/                      # Python (uv): training, evaluation, export, promote
│   ├── src/
│   ├── dataset/             # the real dataset (ADR-018): cells.csv, sudoku-photos.csv, kind-checks.jsonl, STATUS.md
│   │   ├── images/          # NOT in git, or SUDOKU_IMAGES
│   │   └── work/            # labelling journal, NOT in git
│   └── artifacts/           # one folder per training run, gitignored
├── backend/
│   ├── api/                 # Lambda: POST /v1/sync, DELETE /v1/account (ADR-027)
│   ├── kill-switch/         # Lambda that stops a stage at the budget (ADR-027)
│   └── infra/               # SST infrastructure, one file per area (ADR-027)
├── web/                     # static site on Vercel: home page, privacy policy
├── shared/
│   ├── core/                # @sudoku/core: board, rules, generator, solver, hints. Pure TS
│   ├── sync-contract/       # zod schemas of the sync API, shared by the app and the Lambda
│   ├── model-contract/      # model contract and data formats shared by ml/ and the app (plain files)
│   └── fixtures/            # public-safe photos, true grids, preprocess references (plain files)
├── tools/                   # oxlint plugin, icon renderer, link check, layout check
├── docs/                    # this documentation
├── sst.config.ts            # SST app: stages, defaults, imports backend/infra/
├── package.json             # pnpm workspaces
└── justfile                 # one command list for both toolchains
```
  Also rename the block names in the table 5.3 and the diagram in 5.2 where they say `apps/mobile` (the prose rewriter did most of it). In `AGENTS.md`, check the "Where to look first" table and rule 3 read `shared/model-contract/` and `shared/fixtures/`. Add one row to the table: `| Where each folder lives | docs/architecture/adr/adr-029-repository-layout.md |`.
  In ADR-029, change `| Status  | Proposed   |` to `| Status  | Accepted   |` and `status: DRAFT` stays. In `09-architecture-decisions.md`, change the ADR-029 row status `Proposed` to `Accepted`.

- [ ] **Step 8: Run the checks**

```bash
just docs-check
just typecheck && pnpm typecheck:infra
just lint
just test-ts
just test-ml
just check-data
just bundle
```
  Expected: all pass. `just check-data` must print the same report as `$WORK/baseline/check-data.txt` (same counts). Compare:
```bash
just check-data 2>&1 | tail -30 | diff - "$WORK/baseline/check-data.txt" && echo SAME
```

- [ ] **Step 9: Gates (Review Focus 1, 2 and 5)**

```bash
pnpm exec depcruise mobile/index.ts mobile/devChecks.ts mobile/src shared/core/src shared/sync-contract/src backend/api/src backend/kill-switch/src backend/infra sst.config.ts --config .dependency-cruiser.cjs --output-type json \
  | python3 -c "import json,sys; s=json.load(sys.stdin)['summary']; print(s['totalCruised'], s['totalDependenciesCruised'], s['error'])"
cat "$WORK/baseline/depcruise.txt"
printf "import 'node:fs'\n" > shared/core/src/zz_canary.ts
pnpm boundaries; echo "exit $?"      # expect: exit 1 and the rule sud-04-core-has-no-dependencies
rm shared/core/src/zz_canary.ts
pnpm boundaries; echo "exit $?"      # expect: exit 0
git ls-files ml/dataset | head       # expect: only cells.csv, sudoku-photos.csv, kind-checks.jsonl, README.md, STATUS.md
git ls-files | wc -l; cat "$WORK/baseline/tracked-files.txt"   # same number as the baseline, plus the files Task 1 and Task 6 add
```
  The three depcruise numbers equal the baseline.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore(repo): move packages, contracts, fixtures, data and scripts into shared, ml and tools (#$ISSUE)"
```
  Do not commit before Task 6 if you plan the guard in the same PR. Task 6 adds a second commit.

---

### Task 6: The layout guard (SUD-12), in the same branch as PR 3

**Files:**
- Create: `tools/layout/check-layout.mjs`, `tools/layout/check-layout.test.mjs`
- Modify: `justfile`

**Interfaces:** Produces `unexpectedEntries(trackedPaths: string[]): string[]`, exported from `tools/layout/check-layout.mjs`.

- [ ] **Step 1: Write the failing test**

  `tools/layout/check-layout.test.mjs`:
```javascript
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { unexpectedEntries } from './check-layout.mjs'

test('accepts the folders and files of ADR-029', () => {
  const paths = ['mobile/App.tsx', 'ml/README.md', 'backend/api/src/handler.ts', 'web/build.mjs', 'justfile']
  assert.deepEqual(unexpectedEntries(paths), [])
})

test('reports a folder that the ADR does not list', () => {
  assert.deepEqual(unexpectedEntries(['apps/mobile/App.tsx', 'mobile/App.tsx']), ['apps'])
})

test('reports a stray root file', () => {
  assert.deepEqual(unexpectedEntries(['notes.txt']), ['notes.txt'])
})

test('reports each entry once, in sorted order', () => {
  assert.deepEqual(unexpectedEntries(['zeta/a', 'zeta/b', 'alpha/c']), ['alpha', 'zeta'])
})
```

- [ ] **Step 2: Run the test and see it fail**

  Run: `node --test tools/layout/check-layout.test.mjs`
  Expected: FAIL with `Cannot find module './check-layout.mjs'`.

- [ ] **Step 3: Write the minimal implementation**

  `tools/layout/check-layout.mjs`:
```javascript
// SUD-12: the root holds only the entries that ADR-029 lists.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const FOLDERS = new Set(['.github', 'backend', 'docs', 'ml', 'mobile', 'shared', 'tools', 'web'])
const FILES = new Set([
  '.dependency-cruiser.cjs',
  '.envrc',
  '.gitignore',
  '.npmrc',
  '.nvmrc',
  '.oxfmtrc.json',
  '.oxlintrc.json',
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'justfile',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'sst.config.ts',
  'tsconfig.base.json',
  'tsconfig.boundaries.json',
  'tsconfig.infra.json',
])

export function unexpectedEntries(trackedPaths) {
  const entries = new Set(trackedPaths.filter(Boolean).map((path) => path.split('/')[0]))
  return [...entries].filter((entry) => !FOLDERS.has(entry) && !FILES.has(entry)).sort()
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n')
  const bad = unexpectedEntries(tracked)
  if (bad.length > 0) {
    console.error(`Unexpected root entries: ${bad.join(', ')}. Write an ADR first (SUD-12, ADR-029).`)
    process.exit(1)
  }
}
```

- [ ] **Step 4: Run the test and see it pass**

  Run: `node --test tools/layout/check-layout.test.mjs`
  Expected: PASS, 4 tests.

- [ ] **Step 5: Wire it into the justfile**

  In `justfile`:
  - In `test-ts`, add the line `    node --test 'tools/layout/*.test.mjs'` after the `tools/icons` line.
  - Change `lint: lint-ts boundaries lint-ml` to `lint: lint-ts boundaries lint-ml check-layout`.
  - Add a recipe after `boundaries`:
```
# SUD-12: the root holds only the folders and files of ADR-029
check-layout:
    node tools/layout/check-layout.mjs
```
  - Update the `lint` comment if it lists the checks.

- [ ] **Step 6: Prove the guard on the real tree**

```bash
just check-layout; echo "exit $?"                       # expect: exit 0
mkdir zz_canary && echo x > zz_canary/a && git add zz_canary
just check-layout; echo "exit $?"                       # expect: exit 1 and "Unexpected root entries: zz_canary"
git rm -rqf zz_canary && rm -rf zz_canary
just lint; echo "exit $?"                               # expect: exit 0
```

- [ ] **Step 7: Format, commit, draft PR, CI, reviewer**

```bash
just format && just lint-ts
git add -A && git commit -m "chore(repo): fail the lint on an unexpected root folder (#$ISSUE)"
```
  Push, open the draft PR. The PR body says `Closes #$ISSUE` (this PR meets the last criterion). Run `gh pr checks --watch`. Expected: `ci-ts`, `ci-ml`, `ci-docs` and `ci-workflows` run and pass. Spawn a Sonnet reviewer with the focus: any `.gitignore` rule that no longer matches, any `data/`, `fixtures/` or `contracts/` path left in code, the pytest changes. Fix the findings.

---

### Task 7: After the merges, the hand-off to the user

**Files:** none.

- [ ] **Step 1: Give the user this checklist (the agent cannot do these)**

  1. Vercel: Root Directory `web`, "Include source files outside of the Root Directory" on. Open the production site and the privacy policy URL.
  2. `just aws-login`, `just diff-api dev` before PR 1 merges, and `just smoke-api dev <user>` after the dev deploy.
  3. If `.env` sets a relative `SUDOKU_IMAGES`, it still starts at the repository root. An absolute path needs no change.
  4. Every other worktree: rebase on `develop`, then `pnpm install` and `just install-model <run>`. Branches that touch old paths conflict. Run `rm -rf` on stale `apps/`, `services/` leftovers (only ignored files remain there).
  5. Regenerate local state: `pnpm install`, `pnpm exec sst install --stage felix`, delete `mobile/.expo` and `mobile/dist`, run the iPhone build, clear the Metro cache.
  6. Check editor and shell settings outside the repository (VS Code workspace files, aliases, `.claude/` settings) for the old paths.
  7. Optional: update the descriptions of the labels `area: app` and `area: scanner` (they name `apps/mobile`): `gh label edit "area: app" --description "mobile/ UI and storage"` and `gh label edit "area: scanner" --description "mobile/src/scanner"`. Ask first.
  8. Delete the backup `~/sudoku-data-backup-*` after one week of normal use.

- [ ] **Step 2: Close the issue criteria**

  Tick each acceptance criterion in the issue as it is met (`gh issue edit`, or the web page). Do not close the issue by hand. The merge of PR 3 closes it.

- [ ] **Step 3: Final proof on `develop`**

  After PR 3 merges:
```bash
git switch develop && git pull --ff-only
pnpm install --frozen-lockfile && pnpm exec sst install --stage felix
just lint && just test-ts && just test-ml && just docs-check && just check-data
ls -a | sed -n 1,40p
```
  Expected: every command passes. The root listing shows only the entries of ADR-029 plus ignored folders (`node_modules`, `.sst`, `.superpowers`, `.claude`, `.git`).

---

## Self-review

- **Spec coverage.** Layout table: Tasks 3 to 5. ADR and decision rows: Task 1. Root `sst.config.ts`: Tasks 1 and 3 (handler strings). Vercel, deploy, iPhone, worktrees: Tasks 3, 4, 7. Layout guard: Task 6. Review Focus 1 to 5 each have a gate: Tasks 3-5 step "Gates" and Task 5 step 4.
- **Placeholders.** `$ISSUE`, `$WORK` and `<user>` are values that the agent or user supplies at run time. Each has a step that defines it. No step says "TBD".
- **Names.** The scripts and files have one name each across tasks: `relink.py`, `rewrite_prose.py`, `check-layout.mjs`, `unexpectedEntries`, `$WORK/baseline/depcruise.txt`.
- **Known limits.** The agent cannot run the SST diff, the Vercel change, the dev deploy smoke test or the iPhone build. Tasks 3, 4 and 7 hand these to the user and stop if the result is bad. The `just test-api` step needs Docker. If Docker does not run, CI covers it.
