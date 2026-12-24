# Changesets

This folder is managed by [Changesets](https://github.com/changesets/changesets).

When a PR changes `svgriddle` in a way that should ship, run:

```sh
npm run changeset
```

Pick the bump (patch, minor or major) and write a short summary, which becomes the changelog entry. Commit the generated file with the PR. Changes to docs, tests or tooling don't need one.

When changesets land on `main`, the Release workflow opens or updates a "chore: release packages" PR that bumps the version and writes `CHANGELOG.md`. Merging that PR publishes to npm.
