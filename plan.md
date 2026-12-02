# Project Plan: B2B Optical Lab Order Configurator & CRM Pipeline (`optical-lab-b2b-portal`)

## 1. Objective & Architecture Overview

Build a production-grade, open-source **B2B Optical Lens Order Configurator & CRM Order Pipeline** using **Angular v21**, **PrimeNG v21**, **Tailwind CSS**, and **Supabase**.

* **Business Workflow:** Replaces fragmented email/phone intake (`cmd@...`) with a structured B2B order intake configurator and a CRM-style state pipeline connecting **Sales Agents** and **Team Leads** through manufacturing dispatch—and exposing an ERP/Invoicing handoff payload (ready to link with modular ERP cores like **VAGA**).
* **Branding Strategy:** Use clean, reusable domain branding (`OptiFlow Lab` / `Optical Lab B2B Portal`) with an optical-grade monochrome + subtle emerald accent aesthetic so the repository remains clean, reusable, and open-source friendly while unmistakably solving an optical lens lab's exact workflow.

---

## 2. Tech Stack & Strict Engineering Constraints

* **Frontend Framework:** **Angular v21** (100% **Standalone Components**, `inject()`, **Signals** (`signal`, `computed`, `effect`), and **Reactive Forms**).
* **Template Syntax:** Strictly **Angular built-in control flow** (`@if`, `@for`, `@switch`, `@defer`). **Zero** legacy structural directives (`*ngIf`, `*ngFor`, `*ngSwitch`).
* **UI Component Library:** **PrimeNG v21** (`@primeng/themes` Aura preset configured in a crisp **Noir / Black & White monochrome theme**, `primeicons`). Use PrimeNG blocks (`p-stepper`, `p-select`, `p-inputnumber`, `p-tag`, `p-drawer`, `p-table`, `p-card`, `p-toast`, `p-confirmdialog`, `p-toolbar`) to accelerate UI delivery.
* **Styling:** **Tailwind CSS v4** (utility-first classes only; **no custom component `.css` files**—keep component `styles` empty and rely solely on Tailwind utilities + PrimeNG Noir theme tokens).
* **Backend & Auth:** **Supabase** (PostgreSQL, Supabase Auth, Row-Level Security (RLS), SQL Migrations, and Seed Data).
* **CI/CD & Hosting:** **GitHub Actions** (lint, typecheck, build, unit tests on PRs + automated production deployment to **Netlify** on merge to `main`).

---

## 3. Role-Based Access Control (RBAC) & Auth Flow

* **Authentication:** Email/Password via Supabase Auth. **No public self-signup.**
* **Pre-Seeded Demo Accounts (via `supabase/seed.sql`):**
  * **Sales Agent 1:** `sarah.sales@optiflow.demo` / `DemoPass123!` (`role: 'sales_agent'`)
  * **Sales Agent 2:** `karim.sales@optiflow.demo` / `DemoPass123!` (`role: 'sales_agent'`)
  * **Team Lead:** `nadia.lead@optiflow.demo` / `DemoPass123!` (`role: 'team_lead'`)
* **1-Click Evaluator Login:** On the `/login` screen, render PrimeNG quick-fill buttons (*"Login as Sales Agent"* / *"Login as Team Lead"*) so reviewers can immediately test RBAC permissions without digging through docs.

### Permission Matrix (Enforced in Angular Guards AND Postgres RLS)

| Capability | `sales_agent` | `team_lead` |
| :--- | :---: | :---: |
| Create & configure new B2B lens orders | Yes | Yes |
| View orders | **Own orders only** (`created_by = auth.uid()`) | **All team orders** |
| Edit `draft` / `changes_requested` orders | Own orders only | All orders |
| Apply commercial discount | Up to `10%` max | Up to `30%` max |
| Submit order for review (`draft` / `changes_requested` $\rightarrow$ `submitted`) | Own orders only | Yes |
| Approve or request changes (`submitted` $\rightarrow$ `approved` / `changes_requested`) | No | **Yes** |
| Advance lab stages (`approved` $\rightarrow$ `in_production` $\rightarrow$ `dispatched`) | No | **Yes** |
| Manage Lens Catalog pricing & active status | Read-only | **Full CRUD** |
| View Team KPIs & ERP JSON Export | Own summary | Full team KPIs + ERP webhook payload |

---

## 4. CRM Order Pipeline (6-Stage State Machine)

Every order moves through a strict state machine enforced by a Postgres `BEFORE UPDATE` trigger and logged into `order_events`:

1. `draft` (**Intake / Quote**) — Configurable by creator; editable.
2. `submitted` (**Pending TL Review**) — Locked for agent edits; enters Team Lead approval queue.
3. `changes_requested` (**Returned to Agent**) — TL attaches a required review note; unlocks order for agent revision.
4. `approved` (**Validated / Lab Queue**) — Ready for manufacturing; generates structured Lab Work Order & ERP JSON payload.
5. `in_production` (**Surfacing & Coating**) — Active lab floor processing.
6. `dispatched` (**Ready for Invoicing**) — Completed order ready for courier dispatch and ERP billing sync (VAGA integration point).

---

## 5. Supabase Database Schema & Migrations

Create versioned SQL migrations under `supabase/migrations/`:

1. **`202611290001_init_schema.sql`**
   * `profiles`: `id` (UUID PK $\rightarrow$ `auth.users`), `full_name` (text), `email` (text), `role` (`'sales_agent' | 'team_lead'`), `territory` (text), `created_at`.
   * `opticians`: `id` (UUID PK), `account_code` (text unique, e.g., `OPT-SFX-01`), `name` (text), `city` (text), `tier` (`'standard' | 'silver' | 'gold'`), `email` (text).
   * `lens_catalog`: `id` (UUID PK), `sku` (text unique), `name` (text, e.g., *AeroPro Single Vision*, *Rodenstock FreeForm*, *MyopiaControl Kids*, *Digital BlueCut*), `design_type` (`'single_vision' | 'progressive' | 'bifocal' | 'myopia_control'`), `refractive_index` (`'1.50' | '1.60' | '1.67' | '1.74'`), `base_price_tnd` (numeric), `lead_time_hours` (int), `is_active` (boolean).
   * `orders`: `id` (UUID PK), `order_number` (text unique, e.g., `ORD-2026-1001`), `optician_id` (FK), `created_by` (FK `profiles`), `reviewed_by` (FK `profiles` nullable), `prescription` (jsonb: `{ od: { sph, cyl, axis, add, pd }, os: { sph, cyl, axis, add, pd } }`), `lens_id` (FK), `coatings` (text[]), `frame_type` (`'full_rim' | 'semi_rimless' | 'rimless'`), `discount_pct` (numeric default 0), `subtotal_tnd` (numeric), `total_tnd` (numeric), `status` (text check constraint for 6 states), `lab_notes` (text), `created_at`, `updated_at`.
   * `order_events`: `id` (UUID PK), `order_id` (FK cascade), `actor_id` (FK `profiles`), `from_status` (text), `to_status` (text), `note` (text), `created_at`.
2. **`202611290002_rls_and_state_machine.sql`**
   * Enable RLS on all tables.
   * Policies enforcing role visibility (`sales_agent` sees own orders; `team_lead` sees all).
   * Trigger `enforce_order_transition()` validating allowed status transitions per role and max discount (`<= 10%` for `sales_agent`).
3. **`supabase/seed.sql`**
   * Seed 3 auth users + profiles, 6 Tunisian optician B2B accounts (Sfax, Tunis, Sousse), 8 realistic optical lens SKUs, and 8 sample orders across all 6 pipeline stages with event history so the Kanban board looks alive immediately.

---

## 6. Angular v21 Application Structure

```text
src/
├── app/
│   ├── core/
│   │   ├── auth/          # AuthStore (Signals), authGuard, roleGuard
│   │   ├── models/        # Strict TS interfaces (Order, Prescription, LensItem, OrderEvent)
│   │   └── services/      # SupabaseService, OrdersService, CatalogService
│   ├── features/
│   │   ├── auth/          # LoginPageComponent (PrimeNG Card + 1-click Demo Login)
│   │   ├── pipeline/      # PipelineBoardComponent (Kanban + Table toggle, KPI strip)
│   │   ├── configurator/  # OrderConfiguratorComponent (4-step PrimeNG Stepper + Live Summary)
│   │   └── catalog/       # CatalogManagerComponent (TL editable pricing table, Agent read-only)
│   ├── shared/
│   │   ├── components/    # OrderDetailDrawerComponent (Timeline + ERP JSON/Lab Ticket preview)
│   │   └── pipes/         # DiopterFormatPipe (+1.25 / -2.50 / 0.00)
│   ├── app.config.ts      # providePrimeNG with Noir Aura preset, provideRouter
│   └── app.routes.ts      # Lazy-loaded standalone feature routes
```

---

## 7. Key UI Screens (PrimeNG v21 Noir + Tailwind Only)

1. **Top Navigation Shell (`p-toolbar`):** Brand mark, route tabs (*Pipeline*, *New Order*, *Lens Catalog*), current user role `p-tag` (`SALES AGENT` vs `TEAM LEAD`), and Sign Out button.
2. **CRM Order Pipeline (`/pipeline`):**
   * Top KPI strip (4 monochrome cards: *Active Orders*, *Pending Review*, *In Lab Production*, *Pipeline Value TND*).
   * Filter bar (search by order # / optician, filter by agent for TL, toggle between **Kanban Board** and **PrimeNG `p-table`**).
   * Kanban columns for the 6 states; clicking any card opens the **Order Detail `p-drawer`** with prescription grid, audit timeline (`order_events`), role-gated transition buttons, and **Lab Ticket / ERP JSON Payload** tabs.
3. **Interactive Lens Configurator (`/orders/new` & `/orders/:id/edit`):**
   * **Left (2/3):** PrimeNG `p-stepper` (1. Optician & Frame $\rightarrow$ 2. OD/OS Prescription with `"Copy OD → OS"` & `"Load Preset"` helpers $\rightarrow$ 3. Lens SKU & Coatings with smart refractive-index hints $\rightarrow$ 4. Discount & Lab Notes).
   * **Right (1/3 sticky):** Live monochrome receipt summary showing formatted diopters, lead time, discount guardrails, and *Save Draft* / *Submit for Review* actions.

---

## 8. Git Workflow & GitHub Actions CI/CD (`.github/workflows/`)

Execute development across clean, atomic Pull Requests into `main`:
* **PR #1 (`feat/project-setup-and-theme`):** Angular v21 standalone scaffold, Tailwind CSS, PrimeNG v21 Noir preset, folder structure.
* **PR #2 (`feat/supabase-schema-rbac`):** SQL migrations, RLS policies, state-machine trigger, seed data, and Supabase client/auth store.
* **PR #3 (`feat/lens-configurator`):** Multi-step B2B lens configurator, diopter validation, live pricing & ERP payload preview.
* **PR #4 (`feat/crm-pipeline-and-catalog`):** 6-stage Kanban/Table pipeline, Order Detail drawer with transition actions + audit timeline, and Catalog page.
* **PR #5 (`ci/github-actions-netlify`):**
  * `.github/workflows/ci.yml`: Runs on every PR (`npm ci`, `ng lint`, `npx tsc --noEmit`, `ng test --watch=false --browsers=ChromeHeadless`, `ng build`).
  * `.github/workflows/deploy.yml`: Deploys production `dist/` to Netlify via `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` on merge to `main`.

---

## 9. README & Portfolio Polish

Include a concise `README.md` covering:
* Architecture diagram (Angular v21 Signals $\rightarrow$ Supabase RLS/State Machine $\rightarrow$ ERP/Invoicing Webhook Readiness).
* Demo credentials & 1-click login instructions.
* Local setup (`supabase start` + `npm start`).
* Note explaining how the `dispatched` order JSON schema maps directly to modular ERP/invoicing engines (such as **VAGA**) for automated B2B billing.