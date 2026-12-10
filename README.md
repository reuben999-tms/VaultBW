# VaultBW

VaultBW is a Node.js/Express backend with SQLite persistence for the static marketplace frontend.

## Run

```powershell
npm.cmd install
npm.cmd start
```

Open `http://localhost:3000`.

Set `PORT`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` before startup to create or promote the initial admin account.

## API

- `GET /api/health`
- `GET /api/listings`
- `POST /api/listings`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/forgot`
- `POST /api/orders`
- `POST /api/requests`
- `GET /api/seller/dashboard`
- `GET /api/admin/dashboard`
- `PATCH /api/admin/listings/:id`

The server stores data in `vaultbw.db`. This file is ignored by Git.
