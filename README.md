# Trubeca & Asgard ERP (V5)

Executive multi-tenant ERP for **Trubeca Life Sciences** and **Asgard Labs**.

## Highlights
- **Dynamic Branded Workspaces**: Choose **Trubeca Life Sciences** (Emerald), **Asgard Labs** (Sky), or **Combined Group** (Violet) right after sign-in.
- **Executive Dashboard**: Live KPI cards with progress bars, PO Value vs Paid chart, PO Status Breakdown donut chart, **Top Suppliers**, **Top Medicines**, and **Upcoming / Overdue Deliveries**.
- **Preloaded Medicine Catalogs**: **195 Trubeca** + **164 Asgard** products preloaded with pack sizes, packing styles, categories, MRP, trade price, and margin %.
- **Full Purchase Order Portal**: Auto-numbered PO modal with supplier dropdown, order & expected delivery dates, multi-medicine rows with catalog auto-pricing, per-row & PO-level **Ship / Unship** buttons, **Partial / Advance Payment Ledger**, quick **+₹ Payment** action, and **Printable PO Slip**.
- **Customers & Compliance Vault**: Add/edit customers and upload, compress, preview (in-app lightbox), and manage **GST**, **Drug License (DL)**, **FSSAI**, **PAN**, and **Aadhaar** documents.
- **Role-Based Access Control**: Master Admin invites via `invites/{email}` synced cleanly with `firestore.rules` and `storage.rules`.

## Logos
Place these two files in `public/`:
- `public/logo-trubeca.png`
- `public/logo-asgrad.png`
