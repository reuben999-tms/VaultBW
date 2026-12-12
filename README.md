# VaultBW

VaultBW is a Node.js/Express backend with SQLite persistence for the static marketplace frontend.

## Run

```powershell
npm.cmd install
npm.cmd start
```

Open `http://localhost:3000`.

Set `PORT`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` before startup to create or promote the initial admin account. Admin sign-in requires email verification; configure an SMTP sender with `SMTP_HOST`, `SMTP_PORT` (defaults to `587`), `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Keep these values in the deployment environment or secret manager, never in source control. Without SMTP configuration admin login is refused rather than bypassing two-factor verification.

The initial admin policy defaults are a 15% commission, 7-day refund window, and unpaid-order alert after 48 hours. These values are stored in the database. Phase-one admin features include the overview, order operations, listing moderation, and a read-only activity log.

## API

- `GET /api/health`
- `GET /api/listings`
- `POST /api/listings`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/verify-admin-otp`
- `POST /api/auth/logout`
- `POST /api/auth/forgot`
- `POST /api/orders`
- `POST /api/requests`
- `GET /api/seller/dashboard`
- `GET /api/admin/dashboard`
- `PATCH /api/admin/orders/:id/status`
- `PATCH /api/admin/listings/:id`

The server stores data in `vaultbw.db`. This file is ignored by Git.
