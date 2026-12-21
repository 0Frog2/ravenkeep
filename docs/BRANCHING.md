# Branches and pull requests

| Branch | Purpose |
| --- | --- |
| `main` | What is released. Only updated from `release/*` or `hotfix/*` pull requests. |
| `develop` | Integration branch. Every feature is merged here first and tested together. |
| `feature/<name>` | One feature or change, branched from `develop`, merged back with a pull request. |
| `fix/<name>` | A bug fix, branched from `develop`. |
| `release/<version>` | Final checks and version bump before merging into `main`. |
| `hotfix/<name>` | Urgent fix branched from `main`, merged into `main` and `develop`. |

Rules:

- Never commit straight to `main` or `develop`.
- Keep pull requests focused on one thing, with a short description of what changed and how to test it.
- Bump the version numbers (see README) in the release branch, not in feature branches.
