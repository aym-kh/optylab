# Changelog

Notable changes to OptyLab are documented here. This changelog follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Add release notes under `[Unreleased]`. To prepare and publish a release, run
`npm run release -- patch`, `minor`, or `major`. The script updates the package
version and changelog, commits and tags the release, then pushes it to trigger
the GitHub Actions Netlify deployment.

## [Unreleased]

## [1.0.1] - 2026-12-02

### Fixed

- Connected the dashboard logout button to Supabase sign-out and redirect to the login page.

## [1.0.0] - 2026-12-02

### Added

- Order configuration and management for optical lens orders.
- A six-stage CRM Kanban pipeline with search, status and agent filters, KPI summaries, and role-gated status transitions.
- An order detail drawer with prescription details, audit history, internal notes, Lab Ticket, and an ERP payload preview.
- An OptyLab dashboard that separates Orders and CRM entry points.

### Changed

- Order notes and change requests display their author and date, with a two-column notes layout and sticky inputs.

