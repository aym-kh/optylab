# OpticalLabB2bPortal

An open-source **B2B Optical Lens Order Configurator & CRM Order Pipeline** using **Angular v21**, **PrimeNG v21**, **Tailwind CSS**, and **Supabase**.

## Tech Stack

- **Frontend Framework:** **Angular v21**
- **UI Component Library:** **PrimeNG v21**
- **Styling:** **Tailwind CSS v4**
- **Backend & Auth:** **Supabase**.
- **CI/CD & Hosting:** **GitHub Actions**

## Releases

Add release notes under the `## [Unreleased]` heading in [CHANGELOG.md](./CHANGELOG.md).
With a clean working tree, preview or create a release with:

```sh
npm run release -- minor --dry-run
npm run release -- minor
```

Choose `patch`, `minor`, or `major` according to the changes. The release script
runs the tests, bumps `package.json` and `package-lock.json`, moves the
unreleased notes into a dated version section, then commits, tags, and pushes
the current branch and tag. Pushing the `v*` tag triggers GitHub Actions to
build, deploy to Netlify, and create the corresponding GitHub Release.
