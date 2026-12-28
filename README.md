# Sweldo Basket

A mobile-first, client-side **Angular** single-page application (SPA) for PHP-based *kinsenas* (15-day cutoff) household grocery planning. Built for everyday shoppers and families who want fast, manual control over their grocery budget—without spreadsheets, accounts, or bank-sync bloat.

<!-- Optional: add your logo or screenshot -->
<!-- <p align="center"><img src="public/sweldo-basket-logo.svg" alt="Sweldo Basket" width="180" /></p> -->

---

## Features

- **Household Scaling & Presets (`/household`):** Configure adults, teens, children, seniors, and infants—or pick a quick preset (`Solo`, `Couple`, `Young Family`, `Family of 4`)—and set a target 30-day grocery budget in PHP (`₱`).
- **Quick-Pick Usuals (`/quick-pick`):** Select and manage your household staples across grains, proteins, produce, dairy/infant nutrition, and pantry essentials.
- **Basket Workspace (`/basket`):**
  - **Swaps & Price Overrides:** Swap category alternatives on the fly and enter real *palengke* or supermarket prices (`Override (₱)`).
  - **Live Buffer Math:** View estimated basket total, remaining budget buffer, and unspent buffer percentage in real time.
  - **Already have? vs. Check off:** Mark stocked-at-home items with **Already have?** (lowers your estimated total) or track aisle progress with **Check off** (preserves your budget math).
- **Export & Cutoff Rollover:** Export a clean shopping checklist before you head out, and roll into a new *kinsenas* cutoff while keeping pinned usuals and locked price overrides intact.
- **Split-Editorial Home Page (`/`):** Clean landing experience introducing the workflow with a tutorial placeholder and a direct **Create Basket** call to action.

---

## Design & Tech Stack

- **Framework:** Angular (Standalone Components, Signals-based state management)
- **Persistence:** Browser `localStorage` (schema `v1` — no backend or account required)
- **Design System ("Family Kitchen" palette):**
  - Warm Cream Background: `#FAF8F4`
  - Sage Green: `#3D6B59`
  - Terracotta Accent: `#D97757`
- **Assets:** Custom SVG woven-basket logo and favicon (`public/sweldo-basket-logo.svg`, `public/sweldo-basket-favicon.svg`)
- **Hosting:** Static SPA on Vercel with `vercel.json` route rewrites

---

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Home page (Split Editorial layout, video tutorial placeholder, **Create Basket** CTA) |
| `/household` | Step 1 — Household composition presets, headcount controls, and target budget |
| `/quick-pick` | Step 2 — Quick-Pick Usuals selection and staple management |
| `/basket` | Step 3 — Category breakdown, swaps, price overrides, buffer tracking, and export |

---

## Getting Started

### Prerequisites
- Node.js (LTS recommended)
- npm

### Installation & Local Development

```bash
# Clone the repository
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
cd <your-repo-name>

# Install dependencies
npm install

# Start the local dev server
npm start
