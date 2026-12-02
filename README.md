# OpticalLabB2bPortal

An open-source **B2B Optical Lens Order Configurator & CRM Order Pipeline** using **Angular v21**, **PrimeNG v21**, **Tailwind CSS**, and **Supabase**.

## Tech Stack

- **Frontend Framework:** **Angular v21**
- **UI Component Library:** **PrimeNG v21**
- **Styling:** **Tailwind CSS v4**
- **Backend & Auth:** **Supabase**.
- **CI/CD & Hosting:** **GitHub Actions**

## System Architecture

The Angular single-page application is hosted on Netlify and talks directly to
Supabase through its JavaScript client. Supabase Auth issues the user session;
the PostgreSQL API uses that session to enforce row-level security (RLS).

```mermaid
flowchart LR
  User["Sales agent or team lead"] --> Browser["User browser"]
  Browser --> Netlify["Netlify static hosting"]
  Netlify --> SPA["Angular 21 SPA<br/>PrimeNG and Tailwind"]

  subgraph Client["Angular application"]
    SPA --> Router["Angular Router"]
    Router --> Guard["Auth guard"]
    Guard --> AuthStore["AuthStore<br/>session and profile"]
    Router --> Dashboard["Dashboard and OptyLab module routes"]
    Dashboard --> OrderViews["Orders list and configurator"]
    Dashboard --> CRM["CRM Kanban and order detail drawer"]
    OrderViews --> OrdersService["OrdersService"]
    CRM --> OrdersService
    AuthStore --> SupabaseClient["SupabaseService / Supabase JS"]
    OrdersService --> SupabaseClient
  end

  SupabaseClient --> Auth["Supabase Auth"]
  SupabaseClient --> API["Supabase Data API"]
  API --> Database[("PostgreSQL<br/>RLS, constraints, triggers")]

  subgraph Delivery["Delivery and schema changes"]
    GitHub["GitHub repository"]
    ReleaseAction["GitHub Actions<br/>test, production build, deploy"]
    MigrationAction["GitHub Actions<br/>apply Supabase migrations"]
  end
  GitHub -->|"v* release tag"| ReleaseAction
  ReleaseAction --> Netlify
  GitHub -->|"main push changing supabase/**"| MigrationAction
  MigrationAction --> Database
```

### Database Architecture

The CRM is a workflow over the existing order data; it does not have a
separate CRM database. Supabase Auth owns credentials and sessions, while
`public.profiles` stores each application's user name and role.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has profile"
  PROFILES ||--o{ ORDERS : "creates"
  PROFILES o|--o{ ORDERS : "reviews"
  OPTICIANS ||--o{ ORDERS : "receives"
  LENS_CATALOG ||--o{ ORDERS : "selected for"
  ORDERS ||--o{ ORDER_EVENTS : "has history"
  PROFILES o|--o{ ORDER_EVENTS : "acts on"
  ORDERS ||--o{ ORDER_NOTES : "has notes"
  PROFILES o|--o{ ORDER_NOTES : "authors"

  AUTH_USERS {
    uuid id PK
  }
  PROFILES {
    uuid id PK
    text full_name
    text email UK
    text role
    text territory
  }
  OPTICIANS {
    uuid id PK
    text account_code UK
    text name
    text city
    text tier
  }
  LENS_CATALOG {
    uuid id PK
    text sku UK
    text name
    text design_type
    text refractive_index
    numeric base_price_tnd
    integer lead_time_hours
    boolean is_active
  }
  ORDERS {
    uuid id PK
    text order_number UK
    uuid optician_id FK
    uuid created_by FK
    uuid reviewed_by FK
    uuid lens_id FK
    jsonb prescription
    text status
    numeric total_tnd
  }
  ORDER_EVENTS {
    uuid id PK
    uuid order_id FK
    uuid actor_id FK
    text from_status
    text to_status
    text note
    timestamptz created_at
  }
  ORDER_NOTES {
    uuid id PK
    uuid order_id FK
    uuid author_id FK
    text author_name
    text note
    timestamptz created_at
  }
```

`orders` contains the prescription, selected lens and optician, pricing,
production details, and current status. `order_events` records order creation
and status changes; `order_notes` stores internal notes and reviewer comments,
including an author-name snapshot.

PostgreSQL enforces access and workflow rules in addition to the UI:

- Sales agents can read their own orders; team leads can read all orders.
  Event and note visibility follows the same order access.
- Both roles can create drafts. Sales agents can edit their own drafts or
  change-requested orders; only team leads can add internal notes or manage
  the lens catalog.
- Statuses are `draft`, `submitted`, `changes_requested`, `approved`,
  `in_production`, and `dispatched`. Database triggers validate transitions,
  require a note when changes are requested, and record transition history.

### Application Flow

```mermaid
sequenceDiagram
  actor User
  participant SPA as Angular SPA
  participant Guard as Auth guard / AuthStore
  participant Auth as Supabase Auth
  participant API as Supabase Data API
  participant DB as PostgreSQL
  participant Service as OrdersService

  User->>SPA: Open a protected dashboard route
  SPA->>Guard: Check session
  Guard->>Auth: Restore session
  Auth-->>Guard: Session or no session
  alt No session
    Guard-->>SPA: Redirect to login with return URL
    User->>SPA: Submit email and password
    SPA->>Auth: Sign in
    Auth-->>SPA: Authenticated user and session
    SPA->>API: Load matching profile and role
    API->>DB: Select profile for auth.uid()
    DB-->>SPA: Profile
  else Session exists
    Guard->>API: Load matching profile and role
    API->>DB: Select profile for auth.uid()
    DB-->>Guard: Profile
  end

  SPA->>Service: Load orders, notes, or history
  Service->>API: Query using Supabase session
  API->>DB: Execute query with user identity
  DB->>DB: Apply RLS policies
  DB-->>SPA: Authorized records

  User->>SPA: Submit, review, or advance an order
  SPA->>Service: Request status transition
  Service->>API: Update order with expected current status
  API->>DB: Apply RLS and update
  DB->>DB: Validate transition and append order event
  DB-->>SPA: Updated result or error

  User->>SPA: Sign out
  SPA->>Auth: Clear Supabase session
  SPA-->>User: Redirect to login
```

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
