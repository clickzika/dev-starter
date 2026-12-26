#!/usr/bin/env bash
# ─────────────────────────────────────────────────────
# Dev Starter — Publish Release
# Maintainer only — NOT included in user install/update
#
# Usage:
#   bash scripts/publish.sh 1.2.0 "Short description"
#   bash scripts/publish.sh            ← prompts for version
#
# Remotes:
#   origin  → dev-starter-dev.git  (full dev repo)
#   release → dev-starter.git      (public release repo)
#
# Top-level folders and files excluded from the public release:
EXCLUDE_FROM_RELEASE=("docs" "memory" "settings.json" "settings.local.json" "New folder.zip")
# ─────────────────────────────────────────────────────

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

CURRENT_BRANCH=$(git branch --show-current)

echo ""
echo -e "${CYAN}═══════════════════════════════════════════${NC}"
echo -e "${CYAN}  Dev Starter — Publish Release             ${NC}"
echo -e "${CYAN}═══════════════════════════════════════════${NC}"
echo ""

# ─── Preflight checks ───────────────────────────────
if [ "$CURRENT_BRANCH" != "develop" ]; then
  echo -e "${RED}Error: Must be on 'develop' branch. Currently on '$CURRENT_BRANCH'${NC}"
  exit 1
fi

# Check for uncommitted changes
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo -e "${RED}Error: Uncommitted changes found. Commit or stash first.${NC}"
  git status --short
  exit 1
fi

# Pull latest
echo -e "${CYAN}Pulling latest develop...${NC}"
git pull origin develop 2>/dev/null || true

# ─── Get version ─────────────────────────────────────
CURRENT_VERSION="unknown"
if [ -f "VERSION" ]; then
  CURRENT_VERSION=$(cat VERSION | tr -d '[:space:]')
fi
echo -e "${YELLOW}Current version:${NC} v$CURRENT_VERSION"

if [ -n "${1:-}" ]; then
  NEW_VERSION="$1"
else
  echo ""
  read -p "New version (e.g. 1.1.0): " NEW_VERSION
fi

# Validate version format
if ! echo "$NEW_VERSION" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  echo -e "${RED}Error: Version must be semver format (e.g. 1.1.0)${NC}"
  exit 1
fi

VERSION_PRE_BUMPED=false
if [ "$NEW_VERSION" = "$CURRENT_VERSION" ]; then
  echo -e "${YELLOW}Note: VERSION already at $NEW_VERSION (pre-bumped in release commit — skipping bump step)${NC}"
  VERSION_PRE_BUMPED=true
fi

# ─── Get description ─────────────────────────────────
if [ -n "${2:-}" ]; then
  DESCRIPTION="$2"
else
  read -p "Release description (short): " DESCRIPTION
fi

echo ""
echo -e "${YELLOW}Publishing: v$CURRENT_VERSION → v$NEW_VERSION${NC}"
echo -e "${YELLOW}Description: $DESCRIPTION${NC}"
echo ""
read -p "Continue? (y/n): " CONFIRM
if [ "$CONFIRM" != "y" ]; then
  echo "Cancelled."
  exit 0
fi

# ─── Step 1: Update VERSION file ─────────────────────
echo ""
echo -e "${CYAN}[1/6] Updating VERSION...${NC}"
if [ "$VERSION_PRE_BUMPED" = "true" ]; then
  echo -e "${GREEN}  VERSION already at $NEW_VERSION — skipping bump commit${NC}"
  git push origin develop 2>/dev/null || true
else
  echo "$NEW_VERSION" > VERSION
  git add VERSION
  git commit -m "Bump version to $NEW_VERSION"
  git push origin develop
fi

# ─── Step 2: Merge develop → main (local, full) ──────
echo -e "${CYAN}[2/6] Merging develop → main...${NC}"
git checkout main
git merge develop --no-ff -m "release: v$NEW_VERSION — $DESCRIPTION"
git push origin main

# ─── Step 3: Push clean release (strip dev-only folders) ───
echo -e "${CYAN}[3/6] Building clean release for public repo...${NC}"

# Resolve release repo early (also used in PR fallback and Step 5)
RELEASE_REPO=$(git remote get-url release 2>/dev/null | sed 's|.*github.com[:/]||;s|\.git$||')
if [ -z "$RELEASE_REPO" ]; then
  echo -e "${RED}Error: 'release' remote not found${NC}"
  exit 1
fi

# Fetch release/main so we can build a linear history on top of it
git fetch release 2>/dev/null || true

# Clean up any leftover branch from a previous failed run
git branch -D _release_clean 2>/dev/null || true

# Branch from release/main → new commit has no merge-commit ancestors
# This satisfies "no merge commits" protection without needing --force-with-lease
if git rev-parse --verify release/main > /dev/null 2>&1; then
  git checkout -b _release_clean release/main
  echo -e "  Base: release/main (linear — no force push required)"
else
  git checkout --orphan _release_clean
  git reset --hard
  echo -e "  Base: orphan (first push to release remote)"
fi

# Overlay all top-level items from local main, skipping excluded folders
git ls-tree --name-only main | while IFS= read -r ITEM; do
  SKIP=false
  for EXCLUDE in "${EXCLUDE_FROM_RELEASE[@]}"; do
    [ "$ITEM" = "$EXCLUDE" ] && SKIP=true && break
  done
  if [ "$SKIP" = "false" ]; then git checkout main -- "$ITEM"; fi
done

# Safety: strip excluded folders if they appeared
for FOLDER in "${EXCLUDE_FROM_RELEASE[@]}"; do
  git rm -r --cached "$FOLDER" > /dev/null 2>&1 || true
  echo -e "  Excluded: $FOLDER"
done

# Remove files/dirs that exist in _release_clean but NOT in current main
# Uses recursive ls-tree so subdirectory deletions (e.g. skills/update/) are caught
comm -23 \
  <(git ls-tree -r --name-only HEAD | sort) \
  <(git ls-tree -r --name-only main | sort) \
| while read -r DELETED_FILE; do
  git rm --cached "$DELETED_FILE" > /dev/null 2>&1 || true
  echo -e "  Removed (deleted in main): $DELETED_FILE"
done

if ! git diff --cached --quiet; then
  git commit -m "release: v$NEW_VERSION — $DESCRIPTION"
fi

# Direct push (no --force-with-lease — we are strictly ahead of release/main)
# Falls back to PR workflow if the remote requires pull-request-based merges
set +e
PUSH_OUT=$(git push release _release_clean:main 2>&1)
PUSH_CODE=$?
set -e
echo "$PUSH_OUT"

if [ $PUSH_CODE -ne 0 ]; then
  echo -e "${YELLOW}  Direct push blocked — attempting PR workflow...${NC}"
  PR_BRANCH="release-v${NEW_VERSION}"
  set +e
  git push release "_release_clean:${PR_BRANCH}" 2>&1
  PR_PUSH_CODE=$?
  set -e
  if [ $PR_PUSH_CODE -eq 0 ]; then
    gh pr create \
      --repo "$RELEASE_REPO" \
      --title "release: v$NEW_VERSION — $DESCRIPTION" \
      --body "Automated release v$NEW_VERSION — $DESCRIPTION.

See CHANGELOG.md for full details.

> After merging this PR, re-run \`bash scripts/publish.sh $NEW_VERSION \"$DESCRIPTION\"\` to create the tag and GitHub release." \
      --base main \
      --head "$PR_BRANCH" || true
    echo -e "${YELLOW}"
    echo -e "  ⚠️  PR created on ${RELEASE_REPO}."
    echo -e "  Merge the PR, then re-run publish.sh to tag + publish the release."
    echo -e "${NC}"
    git checkout -f main
    git branch -D _release_clean
    exit 0
  else
    echo -e "${RED}  Both direct push and PR branch creation blocked.${NC}"
    echo -e "${RED}  Add a bypass actor to the release/main branch ruleset, then re-run.${NC}"
    git checkout -f main
    git branch -D _release_clean
    exit 1
  fi
fi

git checkout -f main
git branch -D _release_clean

# ─── Step 4: Create tag ──────────────────────────────
echo -e "${CYAN}[4/6] Creating tag v$NEW_VERSION...${NC}"
git tag -a "v$NEW_VERSION" -m "v$NEW_VERSION — $DESCRIPTION"
git push release "v$NEW_VERSION"
git push origin "v$NEW_VERSION"

# ─── Step 5: Create GitHub Release ───────────────────
echo -e "${CYAN}[5/7] Creating GitHub Release...${NC}"

CHANGELOG_SECTION=""
if [ -f "CHANGELOG.md" ]; then
  # Extract the section for this version from CHANGELOG.md
  CHANGELOG_SECTION=$(awk "/^## v$NEW_VERSION/,/^## v[0-9]/" CHANGELOG.md | head -n -1)
fi

if [ -z "$CHANGELOG_SECTION" ]; then
  CHANGELOG_SECTION="## v$NEW_VERSION

$DESCRIPTION

See [CHANGELOG.md](CHANGELOG.md) for details."
fi

gh release create "v$NEW_VERSION" \
  --repo "$RELEASE_REPO" \
  --title "v$NEW_VERSION — $DESCRIPTION" \
  --notes "$CHANGELOG_SECTION

---
**Update:** Run \`bash ~/.claude/update.sh\` to get this version."

# ─── Step 6: Back to develop ─────────────────────────
echo -e "${CYAN}[6/7] Switching back to develop...${NC}"
git checkout develop

# ─── Step 7: Done ────────────────────────────────────
echo -e "${CYAN}[7/7] Verifying...${NC}"
echo ""
echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo -e "${GREEN}  Published: v$NEW_VERSION                  ${NC}"
echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo ""
echo -e "  Tag:     v$NEW_VERSION"
echo -e "  Release: https://github.com/clickzika/dev-starter/releases/tag/v$NEW_VERSION"
echo -e "  Branch:  main (updated)"
echo -e "  Current: develop"
echo ""
echo -e "${YELLOW}Users can update with: bash ~/.claude/update.sh${NC}"
echo ""
