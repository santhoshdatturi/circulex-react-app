# Circulex Frontend

Linear-style web workspace for managing regulatory circulars, team access, connected bank repositories, and automated compliance workflows.

## Tech Stack

- **Runtime & Build**: [Vite+](https://viteplus.dev/) (`vp`), React 19, TypeScript (strict)
- **Styling & UI**: Tailwind CSS v4, [shadcn/ui](https://ui.shadcn.com/) (`base-luma` on `@base-ui/react`), Lucide icons
- **Authentication & Teams**: Clerk (`@clerk/react` + `@clerk/themes` `shadcn` theme + custom `Team` localization)
- **Routing & State**: React Router, TanStack Query, React Hook Form, Zod

## Prerequisites

- [Bun](https://bun.sh/) (`>= 1.4.5`)
- Running instance of `circulex-backend`
- Clerk application with Organizations enabled and custom roles (`org:admin`, `org:analyst`, `org:reviewer`, `org:member`)

## Getting Started

1. **Install dependencies**

   ```bash
   bun install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

   Update `.env` to match your Clerk project and backend API prefix (e.g. `http://localhost:8000/v1` or `http://localhost:8000/api/v1` matching `API_V1_STR` in `circulex-backend`):

   ```env
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
   VITE_API_BASE_URL=http://localhost:8000/v1
   ```

3. **Start the dev server**

   ```bash
   bun run dev
   ```

## Scripts

| Command                                           | Description                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `bun run dev`                                     | Start Vite+ development server                                                   |
| `bun run build`                                   | Type-check (`tsc -b`) and create production build in `dist/`                     |
| `bun run check`                                   | Run Oxfmt format check and Oxlint type-aware checks                              |
| `bunx vp test run`                                | Run Vitest unit tests                                                            |
| `bun run generate:logo` / `npm run generate:logo` | Interactive Circulex SVG/PNG/ICO/Apple icon generator (outputs to `.generated/`) |

## Application Flows

- **`/`**: Shows Clerk `<SignIn />` when signed out, `<OrganizationList hidePersonal />` until a team is selected, and redirects straight to `/circulars` once authenticated with an active team.
- **`/circulars` & `/circulars/:circularId`**: Search, filter by workflow status, upload regulatory PDFs/documents via presigned URLs targeting selected connected repositories, edit metadata, download documents, and inspect per-repository pull request progress.
- **`/repositories` & `/github/callback`**: Install and connect the Circulex GitHub App (`org:admin`), browse accessible installation repositories, connect target repos, and update base branches.
- **Sidebar Team & User Controls**: Uses Clerk's `<OrganizationSwitcher hidePersonal />` (including team creation and member/role management) and `<UserButton />` alongside a 3-state (`system` / `light` / `dark`) theme toggle.

  Copy `.env.example` to `.env`:

  ```bash
  cp .env.example .env
  ```

  Update `.env` to match your Clerk project and backend API prefix (e.g. `http://localhost:8000/v1` or `http://localhost:8000/api/v1` matching `API_V1_STR` in `circulex-backend`):

  ```env
  VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
  VITE_API_BASE_URL=http://localhost:8000/v1
  ```

3. **Start the dev server**

   ```bash
   bun run dev
   ```

## Scripts

| Command                                           | Description                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `bun run dev`                                     | Start Vite+ development server                                                   |
| `bun run build`                                   | Type-check (`tsc -b`) and create production build in `dist/`                     |
| `bun run check`                                   | Run Oxfmt format check and Oxlint type-aware checks                              |
| `bunx vp test run`                                | Run Vitest unit tests                                                            |
| `bun run generate:logo` / `npm run generate:logo` | Interactive Circulex SVG/PNG/ICO/Apple icon generator (outputs to `.generated/`) |

## Application Flows

- **`/`**: Shows Clerk `<SignIn />` when signed out, `<OrganizationList hidePersonal />` until a team is selected, and redirects straight to `/circulars` once authenticated with an active team.
- **`/circulars` & `/circulars/:circularId`**: Search, filter by workflow status, upload regulatory PDFs/documents via presigned URLs targeting selected connected repositories, edit metadata, download documents, and inspect per-repository pull request progress.
- **`/repositories` & `/github/callback`**: Install and connect the Circulex GitHub App (`org:admin`), browse accessible installation repositories, connect target repos, and update base branches.
- **Sidebar Team & User Controls**: Uses Clerk's `<OrganizationSwitcher hidePersonal />` (including team creation and member/role management) and `<UserButton />` alongside a 3-state (`system` / `light` / `dark`) theme toggle.
