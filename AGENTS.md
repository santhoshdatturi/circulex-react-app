<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# Ask before you assume

Never guess at intent. If a task leaves anything open — which component, what happens on failure, whether this is user-facing — stop and ask. One question up front is cheaper than half a day of work in the wrong direction.

- Ask when the request could reasonably mean two different things.
- Ask before changing a public API shape or anything in core configurations (`vite.config.ts`, `components.json`, `tsconfig.json`).
- Do not invent product decisions, copy, or acceptance criteria.
- Do not widen scope past what was asked. Note the adjacent thing you spotted; don't fix it unprompted.
- If you had to assume something you couldn't resolve, list it explicitly at the top of your summary.

# Think end-to-end

Before implementing UI, state, or API contracts, think in terms of how the feature will be used in the end and how it connects across all parts of the system — store or collect only user-owned inputs and surface dynamic external state on demand. Implement features using standardized approaches, established packages/SDKs, and project conventions and rules rather than ad-hoc custom workarounds.

# The loop

Every change runs through this. A task is not done until it is green.

```bash
vp check       # format, oxlint, and type-aware checks
vp run build   # tsc -b && vp build
```

Rules for the loop:

- Run `vp check` after every meaningful edit, not once at the end.
- Never report success on a red loop. Never disable, skip, or ignore a test/check to get to green.
- Do not start long-running processes (`vp dev`) to "verify" — they never exit. Use the commands above.

# Type checking

- Both TypeScript and React are strict. Type errors are not warnings.
- **Strictly No `any`**: Do not use `any`, `as any`, or `as unknown as Type`. Rely on Zod schema inference (e.g., `z.infer<typeof mySchema>`) for validated form and external payloads. If a type is genuinely unknown, use `unknown` and narrow it properly.
- **Never bypass checks**: Do not use `eslint-disable` or `oxlint-disable` escape hatches to suppress type checking. Fix the actual type.
- **Single Source of Truth**: Shared types, enums, and schemas should be imported from their standard locations rather than loosely redefined.
- No `as` to escape an error, and no non-null `!`. Fix the type or narrow properly.

# Naming & Conventions

Consistency is for the model as much as for us. Pick the existing word, don't coin a new one.

- **Functions/Hooks**: `camelCase` (e.g., `listEvents`, `useSidebar`).
- **React Components**: `PascalCase` (e.g., `EventListView`).
- **Booleans**: Read as assertions: `isPublished`, `hasAccess`, `canEdit`.
- **Routes & URLs**: Use `kebab-case` for route paths, and double-check internal links/navigation paths to prevent duplicate route prefixes.
- **Files**: File names should match their primary exports where possible. Test files sit beside the source (e.g., `utils.ts` → `utils.test.ts`).

# Dependencies

- Code is cheap; maintenance isn't. Prefer a well-established package over rolling your own, and prefer the platform over a package.
- Ask before adding a dependency. Never add one as a side effect of another task.

# Error handling

- **No empty `catch`**: Either handle errors meaningfully or let them propagate.
- **Strict User-Friendly Error Mapping**: Never forward or display raw backend `error.message` strings, `str(exc)` payloads, stack traces, or HTTP/compiler internals in user-facing UI, toasts, or alerts. All API and transport errors must resolve through `src/lib/errors.ts` (`ERROR_MESSAGES` by `AppErrorCode` + `HTTP_STATUS_MESSAGES` by HTTP status) via `getSafeErrorMessage`.
- **No Technical Jargon or Internal IDs in UI**: Never show developer/infrastructure terms (`S3`, `CORS`, `JWT`, `PEM`, `XHR`, `webhook`, `installation_id`) or raw internal database UUIDs/IDs (`fileId`, `repositoryId`, truncated hex IDs) in end-user copy or fallbacks unless the user explicitly asked for an ID field. Always render human labels (`"Attached document"`, `"Connected repository"`).

# Architecture: Where things live

| You need                              | Look in                |
| ------------------------------------- | ---------------------- |
| Managed shadcn/ui primitives          | `src/components/ui/`   |
| App components, wrappers, layouts     | `src/components/`      |
| Utilities, helpers, API clients       | `src/lib/`             |
| Validation schemas (Zod, front-end)   | `src/lib/validations/` |
| Custom React hooks                    | `src/hooks/`           |
| Global styles & Tailwind theme tokens | `src/index.css`        |

# Validation (Zod, Front-End Only)

Use Zod strictly for front-end validation (form inputs, client state, URL/search params, and parsing untrusted API responses at the client boundary).

- **Single Source of Truth & Type Inference**: Always derive TypeScript form and payload types via `z.infer<typeof mySchema>` rather than duplicating interfaces alongside schemas.
- **Derived Schemas**: Derive partial, edit, or step-specific form schemas cleanly using `.partial()`, `.pick()`, `.omit()`, or `.extend()` on a base schema instead of copying field definitions.
- **Naming & Case Consistency**: Use `camelCase` keys across form inputs, UI state, and validation schemas. If an external API returns `snake_case`, normalize it at the schema/client boundary rather than leaking `snake_case` into UI components.
- **Enums & Option Sets**: Define finite option sets once as `const` arrays/tuples and share them between `z.enum(...)` and UI controls (`RadioGroup`, `Select`). Never validate finite options with loose `z.string().min(...)` or duplicate string literals.
- **URL Validation (Zod 4)**: `z.string().url()` is deprecated in Zod 4. Always use top-level `z.url()` for URLs, websites, and links.
- **Custom Issue Codes (Zod 4)**: `z.ZodIssueCode` is deprecated. Use raw string literals (e.g., `code: "custom"`) in `.refine()` / `.superRefine()`.

# Component Rules (shadcn/ui & Base UI)

- Use shadcn/ui components wherever appropriate.
- **Never modify primitive shadcn UI components** in `src/components/ui/`. These are managed by the shadcn CLI (`base-luma` style on `@base-ui/react`) and must stay in sync with upstream. Build wrapper components in `src/components/` instead if customization is needed.
- **Form Controls & Base UI `<SelectValue>`**:
  - Prefer `RadioGroup` over `Select` for small/binary option sets.
  - **Base UI `<SelectValue>`**: Never self-close `<SelectValue />` as it prints raw enum/value strings. Always pass formatted text or a lookup such as `{options.find((o) => o.value === val)?.label}` inside it.
- **Table Bottom Divider**: In tables with trailing card space, override the default `[&_tr:last-child]:border-0` on `TableBody` with `[&_tr:last-child]:border-b [&_tr:last-child]:border-border`.

# UI & Design Guidelines

- **Aesthetic & Vibe**: Modern, technical, minimal, clean developer-first platform (comparable to Vercel, Supabase, Clerk, Stripe, Neon, Raycast). Capture high polish, clear hierarchy, whitespace, subtle motion, and visual quality without copying them directly.
- **What to Avoid**:
  - No large text paragraphs.
  - No generic feature cards.
  - No emojis.
  - No gradients everywhere (use them very sparingly for accents).
  - No loud or harsh colors.
  - No excessive borders.
  - No overused glassmorphism.
- **Loading States (No `...`)**: Never use `...` (ellipsis) in loading text (e.g., `Submitting...`). Always use an animated spinner icon with plain text (`Submitting`).
- **Icons**: Use `lucide-react` (configured as `iconLibrary: "lucide"` in `components.json`). Do not mix in other icon libraries.
- **Typography**:
  - **Sans-Serif (`Figtree Variable` / `font-sans`)**: Use `font-sans` (configured in `src/index.css`) as the default for UI elements and body text. For large headings (H1/H2/H3), use `font-sans font-bold tracking-tighter`.
  - **Monospace (`font-mono`)**: Use `font-mono` strictly for code blocks and terminals, small uppercase "eyebrow" labels (`font-mono text-xs uppercase tracking-widest`), small technical badges/tags, and numbers/stats (`font-mono tabular-nums`).
- **Punctuation & Separators**:
  - Avoid em-dashes (`—`). Use standard dashes, bullets, or layout spacing.
  - Avoid colons (`:`) and semicolons (`;`) in UI labels, badges, and track headers; use `•`, commas, or dedicated badges instead.
- **Visual Alignment & Theming**:
  - Use CSS Grid (e.g., `grid grid-cols-[auto_1fr]`) to align sequential labels and values.
  - Rely exclusively on theme variables defined in `src/index.css` (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `bg-primary`, `border-border`, etc.) rather than hardcoding hex colors or generic Tailwind palette colors.

# Layout & Navbar Guidelines

When building or modifying navbars for layouts with sidebars (e.g., dashboards):

- **Sidebar Header Vertical Alignment**: shadcn's internal `SidebarHeader` component applies `flex-col` by default. If you need to vertically center elements inside it using `items-center`, you **must** explicitly add `flex-row` to override the default column layout (e.g., `<SidebarHeader className="flex flex-row items-center h-16 px-6">`).
- **Dynamic Centering**: Do not apply `max-w-6xl mx-auto` statically to a dashboard navbar if the sidebar is outside the main content area. The sidebar's width will cause the navbar to center within the remaining space, breaking alignment with the landing page. Instead, conditionally apply it only when the sidebar is collapsed: `className={cn(..., state === "collapsed" && "mx-auto max-w-6xl")}`.
- **Perfect Logo Alignment**: To ensure a dashboard logo aligns cleanly with a landing page logo when the sidebar is collapsed, offset the width of the `SidebarTrigger` and its margins (e.g., apply a negative left margin when the sidebar is collapsed so it is pulled into the left gutter and doesn't push the logo out of position).

# UI & End-to-End Testing

A green typecheck/lint run tells you nothing about whether the screen looks right.

- Screenshot every screen you touch, at least once, and look at it before you say it's done.
- Check dark mode (`.dark`).
- Look specifically for clipped or truncated text, overlapping views, content under safe areas, missing empty states, and missing loading states.
- Exercise interactive flows end to end including unhappy paths (validation failures, failed requests), and report honestly if any step failed.

# Keeping this file current (Failure Log)

This section is a failure log, not a wishlist. Every line below exists because it went wrong at least once. When you make a mistake, get corrected, or discover something about this codebase that wasn't written down, add one line to the failure log below, in the imperative, describing the correct behaviour.

## Failure log

- Using `any`, `as any`, or lint-disable comments created brittle code. Use strict inferences and proper library types instead.
- Self-closing Base UI `<SelectValue />` printed raw enum values instead of display labels. Always pass formatted text or a label lookup inside `<SelectValue>...</SelectValue>`.
- Static `SidebarHeader` vertical alignment broke because shadcn's `SidebarHeader` defaults to `flex-col`. Always add `flex-row` when centering items horizontally/vertically on one row.
- Forwarding raw backend error messages and infrastructure terms (`S3`, `CORS`, `private key`, `installation_id`, raw UUIDs) leaked implementation details into user alerts. Always map errors on the client via `AppErrorCode` / HTTP status codes in `src/lib/errors.ts` and keep copy strictly non-technical and ID-free.
- Designing forms or persistent state for dynamic third-party capabilities causes drift. Collect only user-owned settings and surface externally discovered state on demand per standard product usage.
