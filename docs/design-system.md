# DataLeak Radar — Enterprise UI Design System Specification

## 1. Visual Direction & Principles

DataLeak Radar follows an intentionally restrained dark enterprise security console aesthetic inspired by high-signal engineering and security platforms (Linear, Vercel, Sentry, Stripe Dashboard, Datadog) without copying their branding.

- High-contrast neutral dark surfaces with crisp `1px` borders (`#26344B`) instead of heavy shadows, glow effects, or decorative gradients.
- Meaning-driven status colors only: cyan/blue for primary interactive actions and focus, red/orange/amber/green strictly reserved for severity and system health semantics.
- Tabular numeric alignment (`tabular-nums`) for counts, risk scores, timestamps, and identifiers.
- Zero emoji icons; uniform stroke icons via `lucide-react`.

---

## 2. Colour Tokens

| Token               | Hex       | Usage                                                  |
| ------------------- | --------- | ------------------------------------------------------ |
| `canvas`            | `#0B1020` | Application shell background                           |
| `sidebar`           | `#0E1527` | Left navigation sidebar and sticky top bar             |
| `surface`           | `#121C30` | Cards, panels, tables, form containers                 |
| `elevated`          | `#18243A` | Hover rows, dropdown menus, modals, active nav items   |
| `accent.primary`    | `#4F8CFF` | Primary buttons, focus rings, active indicators        |
| `accent.secondary`  | `#38BDF8` | Telemetry highlights, secondary chart series           |
| `ink.primary`       | `#E8EDF5` | Headings, table cell values, primary labels            |
| `ink.secondary`     | `#94A3B8` | Metadata, secondary labels, helper copy                |
| `ink.muted`         | `#64748B` | Placeholders, disabled text, empty dividers            |
| `border.subtle`     | `#26344B` | Card, table, input, and layout dividers                |
| `severity.critical` | `#EF4444` | Critical findings, destructive actions, offline errors |
| `severity.high`     | `#F97316` | High-risk findings, degraded states                    |
| `severity.medium`   | `#EAB308` | Medium-risk findings, pending warnings                 |
| `severity.low`      | `#22C55E` | Low-risk findings, healthy/verified states             |

---

## 3. Typography & Scale

- **Font Family**: `Inter` (`font-sans`), `JetBrains Mono` / system monospace (`font-mono`) for IDs, hashes, tokens, and file paths.
- **Scale**:
  - Page title: `text-lg font-semibold tracking-tight` (`18px`)
  - Section heading: `text-sm font-semibold` (`14px`)
  - Card metric value: `text-2xl font-semibold tabular-nums` (`24px`)
  - Body / table cell: `text-sm` (`14px`) or `text-[13px]`
  - Table header / micro-label: `text-xs font-medium uppercase tracking-wider` (`12px`)

---

## 4. Spacing, Radius & Elevation

- **Spacing Grid**: `4px` base unit (`gap-2`, `gap-3`, `gap-4`, `p-4`, `p-5`, `p-6`).
- **Border Radius**: `6px` (`rounded-md`) for surfaces, buttons, inputs, and modals; `4px` (`rounded`) for compact badges.
- **Shadows**: Controlled subtle border separation; modals use `shadow-2xl shadow-black/50` with a `1px` `#26344B` border and dimmed backdrop (`bg-black/60`).

---

## 5. Core Components

- **Sidebar & Top Navigation**: `240px` expanded / `64px` collapsed desktop sidebar with responsive mobile slide-over drawer; `56px` top bar containing breadcrumbs, organization switcher, global command search, notification popover, and user menu.
- **Buttons**: `primary` (`#4F8CFF`), `secondary` (`#18243A` + border), `outline`, `ghost`, and `danger` (`#EF4444` tint), all `h-9` (`36px`) standard or `h-8` (`32px`) compact with built-in loading spinner and disabled contrast.
- **Forms**: Unified label, optional hint, validation error message, and focus-ring inputs (`bg-canvas border-border-subtle focus:border-accent-primary`).
- **Tables**: Full-width responsive horizontal scroll wrapper, `12px` uppercase muted column headers, `44px` compact rows, loading skeleton rows, and centered empty states.
- **Badges**: Compact semantic pills (`border` + `10%` tinted background + high-contrast text) for severities, roles, and statuses.
- **Modals & Confirmation Dialogs**: Accessible dialog container with ESC dismissal, backdrop click close, explicit cancel/confirm buttons, and destructive confirmation support.
- **Charts**: Recharts containers inside fixed-height (`240px`–`280px`) surface cards using muted `#26344B` gridlines, `#94A3B8` axis ticks, and honest empty overlays when zero data records exist.
