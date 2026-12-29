# REST API

The application serves JSON under `/api` on the same origin as React. Use your own local test account when trying requests. The browser client in `web/src/lib/api.ts` handles the cookie, request token and timeout.

## Session lifecycle

1. `GET /api/auth/session` returns `userId`, `csrf`, available sign-in providers and local demo availability. An empty user ID means the visitor is signed out.
2. Send `POST /api/auth/register` with `name`, `workspace`, `currency`, `email` and `password` or `POST /api/auth/login` with `email` and `password`. The response sets a session cookie and returns a fresh CSRF value. Keep the cookie in the client cookie jar.
3. For every write, send `Content-Type: application/json` and an `Origin` matching `APP_ORIGIN`. Authenticated writes also need `X-CSRF-Token` with the session's CSRF value. Send an empty JSON object if there are no fields. A browser sets its own origin.
4. Use `GET /api/workspace` for a role-filtered overview, or the collection endpoints below. Sign out with `POST /api/auth/logout`.

### Example request

In a REST client, sign in first, then add a fictional company. Replace the token placeholder with the value from that session and keep the cookie jar enabled.

```http
POST /api/clients HTTP/1.1
Host: localhost:5173
Origin: http://localhost:5173
Content-Type: application/json
X-CSRF-Token: <session value>

{
  "name": "Fern Studio",
  "contact": "Meera Fernando",
  "email": "meera@example.test",
  "color": "Fern"
}
```

Successful resource creation returns HTTP 201 with the record's `id`. Load the new record with `GET /api/clients/{id}`, then send all editable fields plus its `version` when editing. A stale version returns HTTP 409. Refresh the record and reconcile changes before resubmitting.

## Resource endpoints

Paths in this table are relative to `/api`. All seven collections accept `GET /collection` and `GET /collection/{id}`. Pass `page` and `limit` for lists. For example, `GET /api/projects?page=1&limit=25` returns `data`, `page`, `limit` and `hasMore`. The maximum page size is 100.

| Resource   | Writes                          | Fields and rules                                                                                                                                                                        |
| ---------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clients`  | POST, PATCH by ID, DELETE by ID | Admin only. `name`, `email`, `contact`, `color`. Delete requires `version` and no linked records.                                                                                       |
| `projects` | POST, PATCH by ID               | Admin only. `clientId`, `name`, `description`, `due`, `budget`, `status`. Client assignment cannot change.                                                                              |
| `tasks`    | POST, PATCH by ID, DELETE by ID | `projectId`, `name`, `status`, `priority`, `assigneeId`, `minutes`, `due`. Members may create and update their own work. Deletion requires administrator access and `version`.          |
| `reviews`  | POST, PATCH by ID               | Staff submit `projectId`, `name`, `description`, `url` and optional base64 `image`. A client sends `version`, `status` and `feedback` to decide. Use `Approved` or `Changes requested`. |
| `invoices` | POST, PATCH by ID               | Admin only. `projectId`, `name`, `due` and `amount` on creation. PATCH with `version` marks an unpaid invoice paid in full.                                                             |
| `expenses` | POST                            | Admin only. `projectId`, `name` and `amount`.                                                                                                                                           |
| `comments` | POST                            | `projectId` and `body`. The server sets the author. Linked clients can read and comment.                                                                                                |

The API accepts integer minor currency units. An amount of `250050` represents 2,500.50 in the workspace currency. The interface converts decimal inputs before submission. Calendar dates use `YYYY-MM-DD`. Timestamps are serialized as ISO date-time strings. The canonical field sizes and choices live in `shared/contracts.ts`.

`GET /api/reviews/{id}/image` serves an authorized WebP image with caching disabled. The image input is limited to 3 MiB and 16 megapixels. A submitted URL must be empty or HTTPS. BriefCove never fetches it on the server.

## Identity and settings

| Operation                  | Body and effect                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth/code`          | `email` and `purpose` of `register`, `accept` or `reset`. Requires mail configuration. Include the received `code` in the corresponding request. |
| `POST /auth/reset`         | `email`, `password` and `code`. Invalidates previous sessions.                                                                                   |
| `PATCH /auth/password`     | `current` and `password`. Starts a fresh session and revokes older sessions.                                                                     |
| `POST /auth/invites`       | Admin sends `email`, `role` and `clientId`. Use null for a member. Copy the returned private URL once.                                           |
| `POST /auth/accept`        | `token`, `name`, `email`, `password` and the email code when enabled.                                                                            |
| `PATCH /auth/members/{id}` | Admin sends `active` as a boolean. All existing sessions for that person are removed.                                                            |
| `PATCH /profile`           | `name` for the signed-in account.                                                                                                                |
| `PATCH /workspace`         | `name` for the administrator's workspace.                                                                                                        |
| `POST /auth/google`        | A Supabase access token verified by the server. Used only when configured.                                                                       |
| `POST /auth/demo`          | Creates independent sample records in embedded development mode.                                                                                 |

## Error handling

Errors use a JSON object containing an `error` string. API responses carry an `X-Request-Id`. Use it to correlate server failures without recording request bodies or tokens.

| HTTP status | Meaning                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| 400         | Invalid input or expired verification code                               |
| 401         | Invalid credentials, expired session or signed-out request               |
| 403         | Origin, CSRF or role check failed                                        |
| 404         | Resource unavailable within this caller's scope                          |
| 409         | Duplicate, stale version, decided submission or conflicting relationship |
| 413 / 415   | Body too large or unsupported content type                               |
| 429         | Request rate exceeded                                                    |
| 503         | Email delivery unavailable                                               |
