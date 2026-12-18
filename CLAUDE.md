# CLAUDE.md

## Project Overview

Zenn content repository for lacolaco's articles. Articles written in Notion reach here through the blog-contents CMS: `tools/cms-sync` reads the CMS Content API (`GET https://cms.lacolaco.dev/content/zenn/articles`) and writes the Zenn article files and their images. A few articles in `articles/` are written by hand in this repository.

## Toolchain

- Package manager: `pnpm` (version from `packageManager` in `package.json`). Never use npm or yarn.
- Node.js: the `engines.node` range in `package.json`. TypeScript in `tools/` runs directly on Node (type stripping), so use only erasable syntax.

## Commands

```bash
pnpm start       # Zenn CLI preview server
pnpm typecheck   # tsc over tools/
pnpm test        # node:test unit tests (tools/**/*.test.ts)
pnpm cms:sync    # write the CMS's Zenn articles and images into this checkout
```

`pnpm cms:sync` authenticates to Cloudflare Access with `CMS_ACCESS_CLIENT_ID` and `CMS_ACCESS_CLIENT_SECRET` (a service token, used in CI), or locally with `CMS_ACCESS_TOKEN=$(cloudflared access token -app=https://cms.lacolaco.dev)`.

## Structure

```
/
├── articles/                 # Zenn articles: CMS-synced and hand-written
├── images/<slug>/            # Article images
├── books/                    # Zenn books (currently empty)
├── cms-sync.manifest.json    # Files owned by tools/cms-sync
└── tools/cms-sync/           # CMS to Zenn sync
    ├── client.ts             # Content API client (Access headers, timeout, schema validation)
    ├── sync.ts               # Ownership, path safety, writes and deletions
    ├── resize.ts             # Shrinks downloaded images over 2 MB
    └── main.ts               # Entry point
```

## CMS sync

- `.github/workflows/cms-sync.yml` runs on the CMS's `cms_publish` event (publish, update, unpublish, and a scheduled publish time passing) and on manual dispatch. It opens a PR from the `cms-sync` branch; `ci.yml` auto-merges it because it changes only content paths.
- The CMS returns only published articles whose publish time has passed. This repository is public, so a future-dated article must not appear here early.
- The sync owns only the files listed in `cms-sync.manifest.json`. It deletes an owned file the CMS no longer returns and refuses to overwrite a file it does not own, so hand-written articles are never touched. While `notion-sync.manifest.json` (written by the former Notion sync) exists, its files count as owned; the first sync deletes it.
- Article slugs and image file names must be single path segments (`[A-Za-z0-9_-]`, plus `.` inside image names); anything else fails the sync. A response with zero articles fails instead of deleting everything.
- Image files are named by the CMS media key (a content hash). An image already on disk is not downloaded again.

## Dependency Investigation

npmパッケージの情報（CHANGELOG、README、API）を調べるとき、`node_modules` 内のファイルを直接Readする。`npm view` やWeb検索はインストール前・未公開時のフォールバック。

## Repository Settings

### Merge Configuration

- Squash merge only (`allow_squash_merge: true`, others disabled)
- Auto-delete branches on merge (`delete_branch_on_merge: true`) → `--delete-branch` 不要
- Branch protection: なし

### Merge Command

```bash
gh pr merge <PR#> --squash
```

`--delete-branch` は指定しない（リポジトリ設定で自動削除される）。

## Development Guidelines

### Impact Scope Pre-verification

**Apply when**: Code changes, renames, migrations, refactoring

Before executing changes, investigate full impact scope across 3 axes:

1. **Addition**: What to add/change (names, paths, configs)
2. **Deletion**: What to remove/deprecate (old names, obsolete configs, unused files)
3. **Dependency**: What depends on it (CI/CD, docs, type definitions, tool configs)

Investigation checklist:
- Use Grep to find all references to old/new names
- Check CI/CD workflows for hardcoded values
- Verify documentation (CLAUDE.md, README, etc.)
- Check type definitions and configuration files
- Identify obsolete files for deletion

Complete all changes in a single atomic operation after investigation.

**Ex**: Renaming `notion-fetch` → `notion-sync`:
- Grep for `notion-fetch` (finds workflow, docs, .prettierignore)
- Check env vars in code (finds NOTION_DATABASE_ID is unused)
- Plan: Update 5 locations + delete 2 items → Execute all at once
