# Release process

**Proposed first stable application version** is `1.0.0`. At the Phase 7 baseline, GitHub had no published releases or Git tags and npm metadata had no version. The package is private, and GitHub releases are the intended channel. The proposed version lives in the changelog and draft notes until approved. If version metadata is added later, update `package.json` and the root metadata in `package-lock.json` together. LocalStorage schema **1** has its own evolution and does not change for a version-only update.

## Compatibility contract

Use [Semantic Versioning](https://semver.org/). Major versions cover incompatible changes to documented player-facing rules and timing, saved-progress compatibility, export contracts or intentionally supported interfaces. Minor versions add compatible behavior. Patch versions fix behavior while retaining compatibility. The stable contract includes local and single-player rules, difficulty and round lifecycle as documented, compatible restoration of established saved data, and the documented JSON fields and CSV columns. Internal ES module layout and QA helpers can evolve independently when observable behavior stays compatible.

## Prepare and verify

1. Confirm scope and proposed version, and update [CHANGELOG.md](../CHANGELOG.md) and the [draft notes](release-notes-v1.0.0.md). Reserve release dates for actual publication.
2. Run local quality checks and open a draft PR against main. Verify all 11 hosted CI jobs, including **Quality gate**, on the final PR head. Complete independent review and resolve conversations.
3. Obtain explicit approval from the owner to squash merge. Use the normal protected-main path, with the PR branch up to date.
4. Record the merge SHA and wait for post-merge CI success for that SHA. Confirm the successful Pages deployment commit, then dispatch and confirm the revision-aware production smoke workflow. The [operations guide](production-operations.md#verify-a-deployment) gives the exact checks. If main advances, verify the deployment and smoke evidence for the revision currently proposed for publication.
5. Resolve failed deployment or smoke using a corrective or revert PR through protected main. Use a new release candidate SHA and repeat verification.
6. Obtain separate owner approval to create the version tag and publish a GitHub release for the fully verified commit. Record the target and the approved release notes.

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
    remote_tag=$(git ls-remote --tags origin "refs/tags/$release_tag" "refs/tags/$release_tag^{}")
    test -z "$remote_tag"
    git tag -a "$release_tag" "$release_sha" -m "Tic-Tac-Toe $release_tag"
    test "$(git rev-parse "$release_tag^{commit}")" = "$release_sha"
    git push origin "refs/tags/$release_tag"
    gh release create "$release_tag" --verify-tag --title "Tic-Tac-Toe $release_tag" --notes-file "$approved_notes"
)
```

Set `release_tag` to the approved label, such as `v1.0.0`, from the written release approval. The example stops if a required verification fails. Confirm the remote annotated tag's peeled commit and the release URL after publication. If tagging succeeded but release creation failed, verify the existing tag and retry the release step only. Leave published versions and tag targets immutable. Correct a defective published version through a new verified release. The private npm package is outside the publication process.
