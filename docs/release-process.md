# Release process

**v1.0.0** is the planned first stable application release. The Git tag identifies the application version. The private npm package remains versionless because it configures development tooling and the static app ships through GitHub Pages and GitHub releases. LocalStorage schema **1** evolves independently of the application version.

## Compatibility contract

Use [Semantic Versioning](https://semver.org/). Major versions cover incompatible changes to documented player-facing rules and timing, saved-progress compatibility, export contracts or intentionally supported interfaces. Minor versions add compatible behavior. Patch versions fix behavior while retaining compatibility. The stable contract includes local and single-player rules, difficulty and round lifecycle as documented, compatible restoration of established saved data, and the documented JSON fields and CSV columns. Internal ES module layout and QA helpers can evolve independently when observable behavior stays compatible.

## Prepare and verify

1. Confirm scope and proposed version, and update [CHANGELOG.md](../CHANGELOG.md) and the [draft notes](release-notes-v1.0.0.md). Reserve release dates for actual publication.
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

Have the full verified main SHA and approved notes file ready. Refresh `origin/main`, verify the source is the intended merged commit, and check that the tag and release do not exist. The normal path uses an annotated tag and the GitHub published release that references it.

```sh
(
    set -eu
    git fetch origin main --tags
    test "$(git rev-parse "$release_sha^{commit}")" = "$release_sha"
    git merge-base --is-ancestor "$release_sha" origin/main
    test -r "$approved_notes"
    local_tags=$(git tag --list "$release_tag")
    test -z "$local_tags"
    remote_tag=$(git ls-remote --tags origin "refs/tags/$release_tag" "refs/tags/$release_tag^{}")
    test -z "$remote_tag"
    release_tags=$(gh api --paginate repos/kartheek06hue/TicTacToe/releases --jq '.[].tag_name')
    if printf '%s\n' "$release_tags" | grep -Fxq "$release_tag"; then
        exit 1
    fi
    git tag -a "$release_tag" "$release_sha" -m "Tic-Tac-Toe $release_tag"
    test "$(git rev-parse "$release_tag^{commit}")" = "$release_sha"
    git push origin "refs/tags/$release_tag"
    gh release create "$release_tag" --verify-tag --title "Tic-Tac-Toe $release_tag" --notes-file "$approved_notes"
    remote_sha=$(git ls-remote --tags origin "refs/tags/$release_tag^{}" | cut -f1)
    test "$remote_sha" = "$release_sha"
    gh release view "$release_tag" --json url,tagName,isDraft,isPrerelease,publishedAt
)
```

Set `release_tag=v1.0.0`, `release_sha` to the approved full commit SHA and `approved_notes` to the publication copy. Check that the release is public and stable and that its URL ends in `/releases/tag/v1.0.0`. If tagging succeeded but release creation failed, verify the existing tag and retry the release step only. Use the GitHub `publishedAt` date when recording publication in the changelog. Leave published versions and tag targets immutable. Correct a defective published version through a new verified release.
