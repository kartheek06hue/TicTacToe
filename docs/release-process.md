# Release process

TicTacToe published its first stable release on December 13, 2026. The Git tag identifies the application version. The private npm package remains versionless because it configures development tooling and the static app ships through GitHub Pages and GitHub releases. LocalStorage schema **1** evolves independently of the application version.

## First stable release record

- **Version and publication** — v1.0.0, published on December 13, 2026 at 09:33:18 UTC. [GitHub release](https://github.com/kartheek06hue/TicTacToe/releases/tag/v1.0.0)
- **Annotated tag** — `v1.0.0`, object `644bdba07e2402f8a9a9bb991475ac37f32e79b2`, points to commit `5001f58ba9da20718f1f6a141a036b9971c52032`.
- **Verification** — all three workflows succeeded for that commit. [Post-merge CI](https://github.com/kartheek06hue/TicTacToe/actions/runs/49091020265) · [Quality gate](https://github.com/kartheek06hue/TicTacToe/actions/runs/49091020265/job/151008034852) · [Pages deployment](https://github.com/kartheek06hue/TicTacToe/actions/runs/49091018737) · [Production smoke test](https://github.com/kartheek06hue/TicTacToe/actions/runs/49092333666)

## Compatibility contract

Use [Semantic Versioning](https://semver.org/). Major versions cover incompatible changes to documented player-facing rules and timing, saved-progress compatibility, export contracts or intentionally supported interfaces. Minor versions add compatible behavior. Patch versions fix behavior while retaining compatibility. The stable contract includes local and single-player rules, difficulty and round lifecycle as documented, compatible restoration of established saved data, and the documented JSON fields and CSV columns. Internal ES module layout and QA helpers can evolve independently when observable behavior stays compatible.

## Prepare and verify

1. Confirm the release scope and proposed semantic version. Update the [changelog](../CHANGELOG.md) and prepare draft notes for the proposed version. Reserve release dates for actual publication.
2. Run local quality checks and open a draft PR against main. Verify all 11 hosted CI jobs, including **Quality gate**, on the final PR head. Complete independent review and resolve conversations.
3. Obtain explicit approval from the owner to squash merge. Use the normal protected-main path, with the PR branch up to date.
4. Obtain the squash commit for the release-preparation PR from GitHub and verify it on `origin/main`. Wait for successful post-merge CI and Pages deployment for that SHA, then dispatch and confirm revision-aware production smoke for that same SHA. Repeat verification if the intended release revision changes. [Deployment checks](production-operations.md#verify-a-deployment)
5. Resolve failed deployment or smoke using a corrective or revert PR through protected main. Use a new release candidate SHA and repeat verification.
6. Prepare a publication copy of the draft notes. Replace the draft wording with the verified main SHA and links to its CI, Pages deployment and production smoke runs. Confirm the version tag and release are available, then obtain separate owner approval for the exact SHA and final notes. Use the actual publication date when recording the release.

```mermaid
flowchart LR
    Branch["Feature branch"] --> PR["Draft pull request"]
    PR --> CI["GitHub Actions and Quality gate"]
    CI --> Review["Independent review"]
    Review --> Merge["Owner-authorized squash merge"]
    Merge --> Main["Protected main"]
    Main --> PostCI["Post-merge CI for exact SHA"]
    Main --> Pages["GitHub Pages deployment"]
    Pages --> Smoke["Revision-aware production smoke"]
    PostCI --> Approve["Separate owner publication approval"]
    Smoke --> Approve
    Approve --> Release["Tag verified main SHA and publish GitHub release"]
```

Pages and post-merge CI run independently. Publication requires evidence for the same commit across both jobs and the smoke run.

## Publish after approval

Set `release_tag` to the approved version tag, `release_sha` to the approved full commit SHA, `approved_title` and `approved_notes` to the approved title and notes file, and `smoke_run_id` to the successful production smoke run for that SHA. Use the canonical repository as `origin`. The example assumes a main-based Pages deployment and the post-merge checks above have passed.

```sh
(
    set -eu
    repo=kartheek06hue/TicTacToe
    tag_ref="refs/tags/$release_tag"
    git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
    test "$(git rev-parse refs/remotes/origin/main)" = "$release_sha"
    test "$(git rev-parse "$release_sha^{commit}")" = "$release_sha"
    test -r "$approved_notes"
    git check-ref-format "$tag_ref"

    verify_production_revision() {
        main_ref=$(git ls-remote --exit-code origin refs/heads/main)
        test "${main_ref%%[[:space:]]*}" = "$release_sha"
        pages_sha=$(gh api "repos/$repo/pages/builds/latest" --jq 'select(.status == "built") | .commit')
        test "$pages_sha" = "$release_sha"
    }

    smoke_sha=$(gh api "repos/$repo/actions/runs/$smoke_run_id" --jq '
        select(.path == ".github/workflows/deployment-smoke.yml" and
            .head_branch == "main" and .conclusion == "success") | .head_sha')
    test "$smoke_sha" = "$release_sha"

    if git show-ref --verify --quiet "$tag_ref"; then
        echo "Local tag already exists: $release_tag" >&2
        exit 1
    fi
    remote_refs=$(git ls-remote --tags origin "$tag_ref" "$tag_ref^{}")
    test -z "$remote_refs"
    release_tags=$(gh api --paginate "repos/$repo/releases" --jq '.[].tag_name')
    if printf '%s\n' "$release_tags" | grep -Fxq -- "$release_tag"; then
        echo "GitHub Release already exists: $release_tag" >&2
        exit 1
    fi

    verify_remote_tag() {
        remote_refs=$(git ls-remote --tags origin "$tag_ref" "$tag_ref^{}")
        remote_tag_object=$(printf '%s\n' "$remote_refs" | awk -v ref="$tag_ref" '$2 == ref {print $1}')
        remote_release_sha=$(printf '%s\n' "$remote_refs" | awk -v ref="$tag_ref^{}" '$2 == ref {print $1}')
        test "$remote_tag_object" = "$tag_object"
        test "$remote_release_sha" = "$release_sha"
    }

    verify_production_revision
    git tag -a -m "$approved_title" -- "$release_tag" "$release_sha"
    test "$(git cat-file -t "$tag_ref")" = tag
    test "$(git rev-parse "$tag_ref^{commit}")" = "$release_sha"
    tag_object=$(git rev-parse "$tag_ref")
    printf 'Annotated tag object %s\n' "$tag_object"
    git push --no-follow-tags origin "$tag_ref:$tag_ref"

    verify_remote_tag
    verify_production_revision
    gh release create "$release_tag" --repo "$repo" --verify-tag --title "$approved_title" --notes-file "$approved_notes"
    verify_remote_tag
    gh release view "$release_tag" --repo "$repo" --json url,tagName,isDraft,isPrerelease,publishedAt
)
```

Verify the published title and body against the approved copy, the tag name and URL against the intended version, and the draft and prerelease flags against the intended stable status. Use GitHub's `publishedAt` date when recording publication in the changelog.

### Recover a partial publication

1. Inspect the local and remote tag refs and list GitHub Releases for the version, including drafts. If a release already exists, verify it against the approved tag, title, notes and stable status. Stop for owner review if any of those differ.
2. If publication is incomplete, recheck the approved SHA against remote main, the current Pages build and the successful smoke run. If the revision changed, pause for fresh verification and owner approval.
3. Match any existing tag against the recorded annotated tag object and verify it peels to the approved SHA. If the tag exists only locally and there is no release, push that same ref without force, then verify the remote object and peeled SHA. If the remote tag already matches and there is no release, run only the GitHub Release creation and final verification steps. Stop for owner review on any conflicting tag.

Keep published versions and tag targets immutable. Correct a defective published version through a new verified release.
