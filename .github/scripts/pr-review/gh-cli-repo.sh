# shellcheck shell=bash
# GitHub Actions does not override GITHUB_REPOSITORY; it always remains the
# workflow repository. Target a different PR repo with GH_REPO (honored by gh)
# or TARGET_REPOSITORY. Never clobber an existing GH_REPO from GITHUB_REPOSITORY.
resolve_gh_repo() {
  if [ -n "${GH_REPO:-}" ]; then
    printf '%s\n' "$GH_REPO"
    return 0
  fi
  if [ -n "${TARGET_REPOSITORY:-}" ]; then
    printf '%s\n' "$TARGET_REPOSITORY"
    return 0
  fi
  if [ -n "${GITHUB_REPOSITORY:-}" ]; then
    printf '%s\n' "$GITHUB_REPOSITORY"
    return 0
  fi
  echo "GH_REPO, TARGET_REPOSITORY, or GITHUB_REPOSITORY is required" >&2
  return 1
}

GH_REPO="$(resolve_gh_repo)"
export GH_REPO