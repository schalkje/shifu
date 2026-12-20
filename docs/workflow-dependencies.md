# Workflow dependencies

Part of the [Shifu documentation](../README.md#documentation).

Shifu's own workflow, `.github/workflows/app-ci.yml`, runs three GitHub
Actions from outside this repository. Each is pinned to a commit SHA, so an
upstream change cannot alter how pull requests are checked without a reviewed
pull request here. The cost is that fixes upstream are not picked up
automatically; every update is a deliberate pull request through the
[Gimli lifecycle](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/lifecycle.md).

The other workflows, `claude.yml`, `claude-code-review.yml` and `ci.yml`, are
written by Gimli's setup, pinned by Gimli, and updated by
`/gimli:setup --ref <tag>` ([`gimli-adoption.md`](gimli-adoption.md)). What
they pin and load, including what the AI review loads and may post, is in
[Gimli's workflow dependencies](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/workflow-dependencies.md).

One of them is not pinned. The AI review, `claude-code-review.yml`, installs
the `code-review@gimli` plugin from Gimli's marketplace at Gimli's default
branch, not at the release in `.claude/settings.json`
([Gimli's installing guide](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/installing.md#what-the-target-workflows-do),
[ADR 0010](adr/0010-run-the-lifecycle-from-the-gimli-plugin.md#consequences)).
A change to that plugin in Gimli therefore changes how Shifu's pull requests
are reviewed, with the review's token, without a pull request here. Setup owns
the workflow, so pinning it is a change to Gimli, not to this file.

## What is pinned

| Dependency | Where | Pinned to |
|---|---|---|
| `actions/checkout` | `app-ci.yml` | Commit SHA, version in a trailing comment |
| `actions/setup-node` | `app-ci.yml` | Commit SHA, version in a trailing comment |
| `actions/upload-artifact` | `app-ci.yml` | Commit SHA, version in a trailing comment |

## Update an action pin

1. Resolve the tag to a commit SHA, and find the exact version that commit
   carries. `--paginate` matters: some actions have more than 100 tags.

   ```sh
   gh api repos/actions/checkout/commits/v7 --jq .sha
   gh api --paginate "repos/actions/checkout/tags?per_page=100" --jq '.[] | select(.commit.sha == "<sha>") | .name'
   ```

   If no exact version tag points at that commit, pin the newest release
   within the same major version instead. List the releases with
   `gh api --paginate "repos/<owner>/<repo>/releases?per_page=100" --jq '.[].tag_name'`,
   take the newest `v7.*` tag, and resolve it with
   `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`. Do not use
   `releases/latest`, which can be a new major version. The trailing comment
   always names a tag that points at the pinned SHA.

   Repeat for each action in the table: `actions/checkout`,
   `actions/setup-node` and `actions/upload-artifact`, each with `v7`. For a
   new major version, read its release notes first; that is a change in what
   the workflow does, not only a pin.
2. Replace the SHA and the trailing version comment in `app-ci.yml`:

   ```yaml
   - uses: actions/checkout@<sha> # v7.0.1
   ```

   Gimli's workflows pin `actions/checkout` on their own; keep it on the same
   major version when Gimli's pin moves, so every workflow uses the current
   major version.
3. Open a pull request. Record the `gh api` output in its evidence.
