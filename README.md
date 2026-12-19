<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
  <img alt="pos-frontend: the till and back office of SimpleBash POS" src="docs/readme/hero-light.svg" width="100%">
</picture>

<h1>SimpleBash POS: open-source point of sale and billing app for repair and retail shops</h1>

[![CI](https://github.com/simplebash-official/pos-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/simplebash-official/pos-frontend/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Mantine](https://img.shields.io/badge/Mantine-9-339af0?logo=mantine&logoColor=white)

**[Screenshots](#-a-look-around)** ·
**[How it works](#-how-it-works)** ·
**[Run it](#-run-it-locally)** ·
**[Configuration](#-configuration)** ·
**[Project layout](#-project-layout)** ·
**[Contributing](#-contributing)**

</div>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/frontend-showcase-dark.png">
  <img alt="The billing screen in a browser window, with the dashboard on a phone beside it" src="docs/readme/frontend-showcase-light.png" width="100%">
</picture>

The cashier and back-office app for **SimpleBash POS**, a point-of-sale system
for repair and retail shops. Ring up a sale, check in a broken phone, receive
stock, print a receipt, see how the week went. Built with React 19, TypeScript,
Vite and [Mantine](https://mantine.dev).

SimpleBash POS is free, open-source POS and billing software (AGPL-3.0) with
inventory management, repair job tracking and sales reports. It is made in
Sri Lanka, works in English and Sinhala, and prices in Sri Lankan rupees (LKR).
The hosted version runs at [pos.simplebash.com](https://pos.simplebash.com).

One codebase, two targets:

- **Web**: a Progressive Web App served by nginx, used in any browser. Build it
  for a single shop, or for many shops on one server (sign-in with a shop code).
- **Desktop**: compiled into the [desktop app](https://github.com/simplebash-official/pos-desktop),
  where it talks to a local backend on `127.0.0.1` and works offline.
  Desktop-only screens (backup, updates, activity log) are hidden on the web.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/stats-dark.svg">
  <img alt="30+ feature areas, 350+ test files, 4,400+ Sinhala strings, 3 layout tiers, 2 build targets" src="docs/readme/stats-light.svg" width="100%">
</picture>

## 🧩 The SimpleBash POS family

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/family-dark.svg">
  <img alt="The four SimpleBash POS repositories, with pos-frontend highlighted" src="docs/readme/family-light.svg" width="100%">
</picture>

| Repository | What it is |
| --- | --- |
| **pos-frontend** (this repo) | The cashier & back-office UI: React / Vite / Mantine |
| [pos-backend](https://github.com/simplebash-official/pos-backend) | REST API: Rust / Axum, SQLite or MongoDB |
| [document-server](https://github.com/simplebash-official/document-server) | Renders invoices, receipts, reports and labels to PDF: Rust / Typst |
| [pos-desktop](https://github.com/simplebash-official/pos-desktop) | Windows / macOS / Linux app (Tauri) that bundles all three |

## ✨ What's inside

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/features-dark.svg">
  <img alt="Feature overview: billing, repairs and print jobs, inventory, reports, documents, English and Sinhala, responsive layouts, WebAssembly totals, PWA or desktop" src="docs/readme/features-light.svg" width="100%">
</picture>

<details>
<summary><b>The full list, in words</b></summary>

- **Billing screen** built for speed: barcode scanning, keyboard shortcuts,
  held sales, split payments, discounts, credit sales, returns and credit notes.
  Two layouts to pick from: *Classic* (product cards to tap) and *Counter* (a big
  scan box and the bill as a table).
- **Jobs**: repairs and print jobs on one screen, from intake to pickup, billed
  straight into a sale, with job slips and warranties.
- **Inventory**: products, stock adjustments and history, serial numbers,
  bundles, low-stock alerts, categories, labels, and Excel / CSV import with a
  preview step.
- **Customers, suppliers, purchases, quotations, employees and user accounts.**
- **Money**: cash shifts, expenses, income, dues, cash and bank accounts.
- **Reports & dashboards**: sales, profit, payment mix, busiest days, staff
  commissions, warranties and outstanding balances, with charts.
- **Invoices & receipts**: A4, A5 and thermal (58 / 80 mm) PDFs previewed in
  the app and sent to the printer.
- **English and Sinhala** interface, light and dark themes.
- **Works on phones, tablets and desktops**: layouts adapt to three screen sizes.
- **First-run setup wizard** for new installations, with optional sample data.
- **Desktop extras**: backup / restore, in-app updates, cloud account linking
  and an activity log viewer.

</details>

## 📸 A look around

All screenshots show a demo shop with Sri Lankan rupee prices. Each image
follows your GitHub theme (light or dark).

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/dashboard-dark.png">
  <img alt="Dashboard: today's goal, sales today, repairs in progress, today's plan" src="docs/readme/screenshots/dashboard-light.png">
</picture>
<p align="center"><b>Dashboard</b>: today's goal, the numbers that matter, and a plan for the day</p>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/billing-dark.png">
  <img alt="Billing screen with four items in the cart" src="docs/readme/screenshots/billing-light.png">
</picture>
<p align="center"><b>Billing</b>: tap or scan, see cost and stock left, pay by cash, card, online or split</p>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/jobs-dark.png">
  <img alt="Jobs list with repairs in different stages" src="docs/readme/screenshots/jobs-light.png">
</picture>
<p align="center"><b>Jobs</b>: every repair and print job, from received to ready for pickup</p>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/reports-dark.png">
  <img alt="Reports overview with revenue and profit charts" src="docs/readme/screenshots/reports-light.png">
</picture>
<p align="center"><b>Reports</b>: revenue, profit, streams and payment mix over any period</p>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/inventory-dark.png">
  <img alt="Items and stock list with low-stock badges" src="docs/readme/screenshots/inventory-light.png">
</picture>
<p align="center"><b>Items & stock</b>: prices, costs, stock levels and low-stock alerts</p>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/invoices-dark.png">
  <img alt="Invoice list" src="docs/readme/screenshots/invoices-light.png">
</picture>
<p align="center"><b>Invoices</b>: every bill, its payments, reprints and credit notes</p>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/labels-dark.png">
  <img alt="Labels screen" src="docs/readme/screenshots/labels-light.png">
</picture>
<p align="center"><b>Labels</b>: design price tags and print them for any product</p>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/money-dark.png">
  <img alt="Money reports" src="docs/readme/screenshots/money-light.png">
</picture>
<p align="center"><b>Money</b>: cash shifts, expenses, income and where the money went</p>
</td>
</tr>
</table>

### On a phone

<table>
<tr>
<td align="center" width="33%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/m-dashboard-dark.png">
  <img alt="Dashboard on a phone" src="docs/readme/screenshots/m-dashboard-light.png" width="260">
</picture>
</td>
<td align="center" width="33%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/m-billing-dark.png">
  <img alt="Billing on a phone, with Catalog, Cart and Pay tabs" src="docs/readme/screenshots/m-billing-light.png" width="260">
</picture>
</td>
<td align="center" width="33%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screenshots/m-jobs-dark.png">
  <img alt="Jobs on a phone" src="docs/readme/screenshots/m-jobs-light.png" width="260">
</picture>
</td>
</tr>
<tr>
<td align="center">Dashboard</td>
<td align="center">Billing: Catalog · Cart · Pay tabs</td>
<td align="center">Jobs</td>
</tr>
</table>

## 🧠 How it works

### Where this app sits

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/diagrams/system-map-dark.png">
  <img alt="System map: the frontend runs in the desktop app's WebView or as a PWA behind nginx, talking to pos-backend" src="docs/readme/diagrams/system-map-light.png" width="100%">
</picture>

### Inside the app

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/diagrams/frontend-architecture-dark.png">
  <img alt="Frontend architecture: feature folders over Redux, TanStack Query and the pos-calc WebAssembly module, one axios client, two builds" src="docs/readme/diagrams/frontend-architecture-light.png" width="100%">
</picture>

The cart's totals are worked out as you type by **`pos-calc`**, a WebAssembly
build of the same Rust crate (`pos-calc-core` in
[pos-backend](https://github.com/simplebash-official/pos-backend)) that the
server uses to compute the final bill. The screen and the receipt can't
disagree, and the server never trusts a total sent by the client.

### Ringing up a sale

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/diagrams/sale-flow-dark.png">
  <img alt="Sale flow: scan, cart, pay, POST with an Idempotency-Key, backend recomputes, document-server renders, print" src="docs/readme/diagrams/sale-flow-light.png" width="100%">
</picture>

> [!TIP]
> Every diagram here is a real [Excalidraw](https://excalidraw.com) drawing. Open
> any `.excalidraw` file in [`docs/readme/diagrams/`](docs/readme/diagrams) at
> excalidraw.com to edit it.

## 🧰 Tech stack

React 19 · TypeScript · Vite · Mantine 9 · Redux Toolkit · TanStack Query ·
React Router · axios · Recharts · pdf.js · Dexie (IndexedDB) · vite-plugin-pwa ·
WebAssembly (`pos-calc`, built with wasm-pack) · Vitest + Jest + Testing Library.

## 🚀 Run it locally

**You need:** [Node.js](https://nodejs.org) 22 and a running
[pos-backend](https://github.com/simplebash-official/pos-backend) (by default on
`http://localhost:8080`).

```bash
git clone https://github.com/simplebash-official/pos-frontend.git
cd pos-frontend
npm ci
cp .env.example .env      # points the app at http://localhost:8080/api
npm run dev               # http://localhost:5173
```

The backend allows `http://localhost:5173` by default, so no extra CORS setup
is needed for local development.

`npm run dev` and `npm run build` first rebuild the `pos-calc` WebAssembly module
from `../backend/crates/pos-calc-wasm` when [wasm-pack](https://rustwasm.github.io/wasm-pack/)
is installed. Without wasm-pack they use the pre-built copy in `src/wasm/pos-calc/`.

## ⚙️ Configuration

Settings are read at **build time** (Vite only exposes `VITE_*` variables to the app).

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Where the backend API lives. Use `/api` when nginx serves both on one domain |
| `VITE_APP_NAME` | `SimpleBash POS` | Name shown in the browser tab and header |
| `VITE_MULTI_TENANT` | off | `true` = the login asks for a shop code (many shops on one server) |
| `VITE_ACCOUNTS_URL` | `https://app.simplebash.com` | Where "Create your shop" links, on multi-shop builds |
| `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_WHATSAPP` | none | Required on multi-shop builds: how a suspended shop's staff reach SimpleBash |
| `VITE_GIT_SHA`, `VITE_APP_VERSION` | from git / `package.json` | Build identity, shown in Settings → Updates and `/version.json` |

Templates: [`.env.example`](.env.example) (local), [`.env.web.example`](.env.web.example)
(web build), [`.env.tauri.example`](.env.tauri.example) (desktop build).

## 📜 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production web build into `dist/` |
| `npm run build:tauri` | Build for the desktop app |
| `npm run preview` | Serve the production build locally |
| `npm test` | Vitest suite |
| `npm run test:all` | Vitest + Jest |
| `npm run lint` / `npm run type-check` / `npm run format` | ESLint, TypeScript, Prettier |

## 🗂 Project layout

```
src/
  app/          entry component, router, providers, app shell (header, sidebar)
  features/     one folder per screen area: billing, jobs, repairs, inventory, reports …
                each with components/, api/, hooks/ and an index.ts barrel
  api/          shared axios client (auth header, idempotency keys) and query keys
  store/        Redux slices (cart, auth, theme, settings)
  shared/       reusable components, hooks, i18n, logging, money/date helpers
  offline/      connectivity monitor and small IndexedDB cache
  wasm/         the pos-calc WebAssembly module and its loader
  styles/       Mantine theme and design tokens (light / dark)
```

Money is always handled as integer cents, every on-screen string goes through
`t()` for translation, and responsive layouts use the `useLayoutTier()` /
`useIsMobile()` hooks. See [`CLAUDE.md`](CLAUDE.md) for the full conventions.

## 🚢 Deployment

The [`Dockerfile`](Dockerfile) builds the app and serves it with nginx (with
security headers and a Content-Security-Policy, see [`nginx.conf`](nginx.conf)).
Pushes to `main` build `ghcr.io/simplebash-official/pos-frontend:latest` and
roll it out to the SimpleBash server; forks build but never deploy. Running
browsers detect a new version within about 15 minutes and offer to reload.

## ❓ FAQ

### What is SimpleBash POS?
An open-source point-of-sale (POS) and billing system for phone and computer
repair shops, print shops and small retail stores. It covers billing, repair
and print jobs, inventory, customers, suppliers, staff and reports. This repo
is its user interface.

### Is it free?
Yes. The source code is free under the AGPL-3.0 licence: you can build it, run
it and change it. If you run a changed version for other people over a
network, you must share your changes under the same licence.

### Does it work offline?
The [desktop app](https://github.com/simplebash-official/pos-desktop) for
Windows, macOS and Linux runs entirely on the shop's own computer and keeps
working without an internet connection. The web version talks to its server.

### Which languages and currency does it support?
English and Sinhala. Amounts are shown in Sri Lankan rupees (Rs., LKR).

### Can it print receipts, invoices and barcode labels?
Yes: 58 mm and 80 mm thermal receipts, A4 invoices, job slips, warranty cards,
quotations and product barcode labels, rendered to PDF by
[document-server](https://github.com/simplebash-official/document-server).

### Can I host it myself?
Yes. The frontend, [backend](https://github.com/simplebash-official/pos-backend)
and document-server each ship a Dockerfile. See [Deployment](#-deployment).

## 🤝 Contributing

Issues and pull requests are welcome. Before opening a PR, run
`npm run lint && npm run type-check && npm test`, and add tests for new
behaviour. UI changes should work at phone, tablet and desktop widths and in
dark mode, and new text needs a Sinhala entry in
`src/shared/i18n/dictionaries/si.json`.

## 🔒 Security

Please report vulnerabilities privately through
[GitHub's "Report a vulnerability"](https://github.com/simplebash-official/pos-frontend/security/advisories/new),
not in a public issue.

## 📄 License

[GNU Affero General Public License v3.0](LICENSE).

<div align="center">
<sub>Made in Sri Lanka for the shops that fix our phones and print our photos.</sub>
</div>
