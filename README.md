# Ledgerline

Separate ERP core that links to Tillpoint. Node 22+, one dependency (`@libsql/client`, same driver as Tillpoint).

Includes: Arabic RTL screens (dashboard, trial balance, P&L, journal, branches and warehouses, sync), Egyptian retail chart of accounts, immutable double-entry ledger with reversals, branches and warehouses, Tillpoint sync that posts journal entries idempotently, REST API.
Next: payroll, then a demo e-invoice (real e-invoicing needs the owner's tax registration).

## Run
`npm install && npm test`, then `npm start`.

Env:
- `DATABASE_URL` libSQL URL, e.g. `libsql://<db>.turso.io` (persistent, use this on Render). Defaults to `file:ledgerline.db` (local only, lost on ephemeral hosts).
- `DATABASE_AUTH_TOKEN` for a remote libSQL database.
- `API_KEY` protects the API and screens. Set it before exposing the service.
- `TILLPOINT_URL`, `TILLPOINT_API_KEY` for the sync (`/api/export/v1/...`).
- `PORT` (default 3100).

Demo data: `DATABASE_URL=file:demo.db node scripts/demo-seed.js`.
Money is integer piastres everywhere. Contract: docs/TILLPOINT_EXPORT_CONTRACT.md
