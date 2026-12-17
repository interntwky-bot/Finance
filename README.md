# TWKY Finance

Lightweight finance & expense tracker for TWKY, with light and dark themes.
React + TypeScript + Vite + Tailwind CSS v4, Lucide icons, Recharts.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

## Structure

```
src/
  components/
    ui/                 shadcn-style primitives (Button, Input, Select, Dialog, ConfirmDialog, Segmented, Popover, Card)
    layout/             Sidebar, DashboardHeader, AppLayout
    SummaryCard, StatusBadge, TransactionTable, TransactionFilters,
    TransactionModal, QuickAddBar, ReceiptField, ReceiptDialog, ComparisonCard
  pages/                Dashboard, Transactions, Payments, Clients, Reports, Settings, CostComparison, Login
  store/                FinanceContext (data + derived stats), UIContext (modals, toasts)
  services/             FinanceRepository interface + LocalStorageRepository
  lib/                  finance calculations, date helpers, CSV export, utils
  data/                 categories, clients, 2026 income data
```

## Data: Supabase or offline demo

The app picks its storage at startup:

| `.env.local` has Supabase keys? | Mode | Where data lives |
|---|---|---|
| Yes | **Supabase** (sign-in required) | Shared Postgres database + `receipts` Storage bucket, live sync between devices |
| No | **Offline demo** | This browser's `localStorage`, seeded with the 2026 income records |

### Setting up Supabase

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste [`supabase/migrations/20261207000000_init.sql`](supabase/migrations/20261207000000_init.sql) and run it.
   It creates the `transactions` and `finance_settings` tables, row-level security,
   the private `receipts` bucket and realtime.
   Then run [`supabase/migrations/20261208000000_clients_scope_payments.sql`](supabase/migrations/20261208000000_clients_scope_payments.sql)
   (clients table, internal/external expense scope, payment date/method/reference).
   Then run [`supabase/migrations/20261217000000_realtime_settings.sql`](supabase/migrations/20261217000000_realtime_settings.sql)
   (live updates for Settings changes).
   Then run [`supabase/migrations/20261218000000_single_account.sql`](supabase/migrations/20261218000000_single_account.sql)
   (allows exactly **one** login: once it exists, the database refuses any new account)
   and [`supabase/migrations/20261219000000_username_login.sql`](supabase/migrations/20261219000000_username_login.sql)
   (sign in with the username).
   **Shortcut:** [`supabase/setup_all.sql`](supabase/setup_all.sql) contains all of the above plus the
   2026 data in one file — paste it into SQL Editor once and click Run.
   To load the 2026 income records, run [`supabase/seed_2026_income.sql`](supabase/seed_2026_income.sql)
   — or use **Settings → Import 2026 income records** in the app (but not both: running both would create duplicate transactions).
3. **Authentication → Sign In / Providers → Email**: keep "Allow new users to sign up" **on**
   (the single-account migration blocks every sign-up after the first), and turn **off** "Confirm email".
   Also make sure **anonymous sign-ins** are off.
4. Copy `.env.example` to `.env.local` (and add the same two values to your hosting settings) with
   **Project URL** and the **anon / publishable key** from **Project Settings → API**.
   Never use the `service_role` key in this app.
5. Open the site. **The first person to open it creates the login**: a username, a real email
   address they own (Supabase requires a deliverable address; it is only used for password
   recovery) and a password. From then on everyone sees "Sign in" and signs in with the
   **username** and password. Do this step yourself right after deploying.

Access model: one login. Once signed in it can read and edit all finance data. Anonymous requests are
rejected by RLS, and the database refuses a second account.

Forgot the password? In Supabase → **Authentication → Users**, open the user and send a password
reset or set a new password; or delete the user, and the next visitor can create the login again.

### Code

All reads/writes go through the `FinanceRepository` interface
(`src/services/repository.ts`):

- `SupabaseRepository` — `src/services/supabaseRepository.ts`. Receipts are uploaded
  to Storage at `receipts/<transaction-id>/…`; the table keeps only the path, and the
  UI gets 1-hour signed URLs. Replaced/removed receipts are deleted from Storage.
- `LocalStorageRepository` — offline demo; receipts stored as data URLs (max 2 MB).
- `createRepository()` in `src/services/index.ts` chooses between them.

## Live updates between users

Everyone using the same deployed site with Supabase configured sees the same data. When
anyone adds, edits, pays or deletes something, every other open browser updates within
about a second, with no reload needed (Supabase Realtime on `transactions`, `clients` and
`finance_settings`). As a safety net, the app also reloads the data when a tab comes back into
view, when the network reconnects, and once a minute.

The header shows the state: **Live** (connected), **Reconnecting…**, or **This browser only**
(offline mode: nothing is shared between computers, only between tabs of one browser).

For other people to use it, the site must be hosted (e.g. Vercel or Netlify: build command
`npm run build`, output folder `dist`, plus the two `VITE_SUPABASE_*` environment variables).
`localhost` only works on your own computer.

## Login & theme

- There is **one username and password**. Change either at any time in
  **Settings → Login** (the current password is required).
- **Log out**: the account menu (top right) or the **Log out** button at the bottom of the sidebar.
- **Offline mode** (no Supabase keys) only works on `localhost`, for trying the app on your own
  computer. The login is stored in that browser only. A deployed site without Supabase keys shows
  "TWKY Finance isn't connected yet" instead of a login, so visitors cannot create their own logins.
- Forgot the offline password? Clear this site's data in the browser; this also erases the
  offline records, so export a backup first.
- **Theme**: sun/moon button in the header, or **Settings → Appearance**
  (Light / Dark / System). Saved per browser.

## Business rules

- **Balance** = opening balance + paid income − paid expenses
- **Monthly expenses** = all expenses dated in the current month (paid or pending)
- **Budget remaining** = monthly budget − monthly expenses
- **Pending items** = every unpaid transaction; unpaid items older than the
  "overdue after" setting (default 14 days) show an **Overdue** badge
- Budget, opening balance and overdue threshold are editable in **Settings**
- **Internal expense** = TWKY's own running costs (rent, software, salaries…)
- **External expense** = money spent on a specific client's work; it must be linked
  to a client and is subtracted from that client's **Net** (received income − external costs)
- **Receivables** (Payments → To Receive) = unpaid income; **Payables** (To Pay) = unpaid expenses
- **Record Payment** stores the paid date, method and reference; the quick
  "Mark as Paid" button uses today's date with no method
- Clients with transactions can only be **archived**, not deleted, so history is kept
- The retainer tracker shows one cell per month; the worst status in a month wins
  (overdue > pending > paid)

## Regenerating the 2026 data

`scripts/income2026.py` is the single source for the imported sheet data. Running
`python scripts/income2026.py` rewrites both `src/data/income2026.ts` and
`supabase/seed_2026_income.sql`.
