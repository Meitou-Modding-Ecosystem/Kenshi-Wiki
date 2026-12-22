# Checks and publishing

PR checks run on every pull request into `beta` or `main`, including documentation-only changes.

| Change | Validation |
| --- | --- |
| Repository documentation | Registry, identity and structural tests. No site build. |
| Registered article | Production build, affected routes and inbound links, provenance, category, search and sitemap consistency, and the relevant browser tests. |
| Shared layouts, scripts, styles, dependencies or uncertain impact | Every current-state catalog and browser test, a package dry run and the local-editing checks. |

The frozen conversion report runs only in **Exhaustive audits**. New test files join the inventories automatically. Unknown impact always gets broad checks.

Deployment is described in the [workflow guide](../.github/workflows/README.md). The `beta` package carries a noindex header; the `main` package does not.
