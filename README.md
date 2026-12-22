<p align="center">
  <img src="public/logo.jpg" alt="Manoj Chinese Corner Logo" width="120" style="border-radius: 16px;" />
</p>

<h1 align="center">Manoj Chinese Corner — Weekly Expense & Revenue System</h1>

<p align="center">
  A modern, mobile-friendly web application to replace manual spreadsheets for tracking weekly fixed costs, variable expenses, daily revenue (Cash &amp; UPI/Online), itemized Full/Half sales, and Profit/Loss.
</p>

<p align="center">
  <strong>Live App:</strong> <a href="https://manoj-chinese-corner.netlify.app/">manoj-chinese-corner.netlify.app</a>
</p>

---

## Features

- **Weekly Balance Sheet Dashboard (`/`)**
  - Defaults automatically to the **current IST Sunday–Saturday week**.
  - Top KPI strip: **Fixed Cost**, **Variable Cost** (with Food Cost %), **Total Cost**, **Total Revenue** (Online vs. Cash split), and **Profit / Loss** with break-even indicator.
  - **Previous Week Average & Comparison** card comparing daily/weekly revenue, variable spend, and profit against the previous week.
  - Interactive charts for **Daily Revenue Breakdown** (stacked Online vs. Cash) and **Top Expense Categories**.
  - **Open / Closed Week Lock** — closing a week locks it as read-only and automatically prepares the following week.
  - **Auto-Create Weekly Rollover** — automatically creates the new week in MongoDB whenever the calendar rolls into a new Sunday (IST).
  - **One-Click Back Navigation & Cancel** — `← Back to Overview` button on every edit tab and inline `×` Cancel controls on edited rows.

- **Daily Revenue Tracking**
  - Switchable entry modes: **Total & Online → Auto Cash** or **Cash & Online → Auto Total**.
  - Highlights today's row with a **`TODAY`** badge and shows per-day itemized sales totals beside entered revenue.

- **Daily Items Sold (Full & Half)**
  - **Quick Counter View** (`− / +` tap counters for mobile & tablet, defaulting to **today's date**).
  - **Weekly Grid View** (spreadsheet-style matrix across `CR`, `CN`, `LP`, `CH`, `ER`, `EN`, `VR`, `VN` with automatic `TOTAL ITEMS` and `TOTAL PRICE` footers).
  - Menu prices are **snapshotted per week** so future price changes never rewrite historical reports.

- **Expenses & Fixed Costs**
  - **Auto-Adding Variable Expenses** — inline **`+ Add`** button on every category row (e.g., enter `1200` on `CHICKEN` `₹800` → automatically updates to **`₹2,000`** with live math preview) plus a full dated expense form and log.
  - **Fixed Cost Templates & Per-Week Overrides** — pre-populated from Monthly (prorated `÷ 4`), Daily (`× 7`), and Weekly templates with one-click reset to defaults.
  - **Fixed Cost Payments & Notes** — click **`+ Pay`** on any fixed cost row (e.g., record `₹2,000` advance given to Master today) to track **Paid vs. Remaining** balance with dates and notes without double-counting the weekly fixed cost total.

- **Weekly Reports & Comparisons (`/reports`)**
  - Multi-week **Revenue vs. Total Cost** bar chart and **Profit / Loss** trend line.
  - **Weekly P&L Summary Table** with an automatic **`AVERAGE / WEEK`** footer row.
  - **Menu Item Performance** ranking across all weeks.

- **Menu, Templates & Backups (`/settings`)**
  - Add/edit/toggle active menu items and Half/Full prices.
  - Configure Monthly, Daily, and Weekly Fixed Cost templates and Variable Expense categories.
  - One-click **CSV Report** and **Full JSON Backup** exports.

- **MongoDB-Persisted Undo / Redo**
  - Stores the last **20 snapshots per week** directly in MongoDB with a bottom confirmation toast (`Undo`) and keyboard shortcuts (`⌘/Ctrl + Z`, `⌘/Ctrl + Shift + Z`).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **UI & Styling:** Tailwind CSS v4, Lucide Icons
- **Charts:** Recharts
- **Database:** MongoDB Atlas + Mongoose
- **Validation:** Zod
- **Hosting:** Netlify (`@netlify/plugin-nextjs`)

---

## Local Development

1. **Install dependencies**
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Configure MongoDB Atlas**
   Copy `.env.example` to `.env.local` and set your connection string:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/manoj_chinese_corner?retryWrites=true&w=majority
   ```
   > **Note:** If `MONGODB_URI` is left blank, the app runs in **Local Preview Mode** backed by `.data/local-store.json`. Once `MONGODB_URI` is set, it automatically connects to MongoDB Atlas and seeds the initial week, menu, and templates on first run.

3. **Run the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Typecheck & Production Build**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## Project Structure

```text
├── public/logo.jpg                 # Brand logo (navbar, footer, favicon)
├── netlify.toml                    # Netlify build & Next.js plugin config
├── next.config.ts                  # Next.js config (serverExternalPackages: mongoose)
└── src/
    ├── app/
    │   ├── page.tsx                # Weekly Balance Sheet (defaults to current IST week)
    │   ├── loading.tsx             # Route transition skeleton loader
    │   ├── reports/page.tsx        # Weekly Reports & Comparisons
    │   ├── settings/page.tsx       # Menu, Fixed Cost Templates & Backups
    │   └── api/
    │       ├── weeks/              # List & create weeks
    │       ├── weeks/[weekId]/     # Revenue, item sales, expenses, payments, undo/redo
    │       ├── settings/           # Menu, templates & categories
    │       └── export/             # CSV report & full JSON backup export
    ├── components/                 # Client UI components & Recharts visualizations
    └── lib/                        # MongoDB connection, Mongoose models, Zod schemas, helpers
```

---

## Deploying to Netlify

1. In **MongoDB Atlas → Security → Network Access**, allow **`0.0.0.0/0`** so Netlify serverless functions can connect.
2. Import this repository in **Netlify** (build settings are auto-detected from `netlify.toml`).
3. Add the environment variable **`MONGODB_URI`** in **Project configuration → Environment variables**.
4. Deploy — and optionally adjust **General → Visitor access → Project visibility** (`Private` requires Netlify login; `Public` opens directly).
