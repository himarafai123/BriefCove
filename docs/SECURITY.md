# Security model

BriefCove separates workspaces in a shared PostgreSQL database. Every identity belongs to one workspace and every client login belongs to one client record. An email address can currently belong to only one account across the installation.

## Permissions

| Action                                 | Administrator    | Member                               | Client      |
| -------------------------------------- | ---------------- | ------------------------------------ | ----------- |
| View projects                          | All in workspace | All in workspace                     | Own company |
| Create or update clients and projects  | Yes              | No                                   | No          |
| Read contact details                   | All clients      | All clients                          | Own company |
| Manage tasks and time entries          | All              | Create and edit own, read team tasks | No access   |
| Submit revisions                       | Yes              | Yes                                  | No          |
| Decide a pending review                | No               | No                                   | Own company |
| See project discussion and submissions | Workspace        | Workspace                            | Own company |
| Read invoices                          | Workspace        | No                                   | Own company |
| Issue invoices and record payments     | Yes              | No                                   | No          |
| See budgets, costs and activity log    | Yes              | No                                   | No          |
| Invite or deactivate people            | Yes              | No                                   | No          |

A member is a trusted employee of the entire studio. There are no per-project staff confidentiality groups. The administrator cannot grant another administrator role through an invitation. Project comments are visible to the linked client.

## Controls and boundaries

**Authentication.** Local passwords are hashed with Argon2id using 64 MiB, three iterations, one lane and library-managed salts. A dummy hash check covers unknown emails during login. Passwords must have 15 to 128 characters. With SMTP configured, creating an account, accepting an invitation and resetting a password require separate email codes. Production requires SMTP. The optional Google flow verifies a Supabase session on the server and rejects an unconfirmed email or unexpected provider. Existing password accounts are never automatically linked by email.

**Sessions.** Each sign-in issues a fresh random 32-byte token. Only a SHA-256 digest is saved. The cookie is HttpOnly, SameSite Strict and scoped to the root path. Production adds Secure and the `__Host-` prefix. An authenticated request refreshes activity at most once per minute. The session expires after 30 minutes of inactivity or eight hours total. Logout, password recovery and account deactivation revoke sessions server-side. Authentication cookies are never placed in local storage. Optional Google sign-in uses browser session storage during the PKCE exchange, then signs out the temporary local provider session.

**Cross-site requests.** The API checks the Host header, exact Origin and JSON media type, and rejects cross-site browser writes. Authenticated writes also require a session-bound CSRF token and use constant-time comparison. Requests do not need cross-origin access. Helmet sets the content security policy, frame restrictions, MIME protections and production transport security. Inline styles support charts and dialogs. Inline scripts are not allowed.

**Isolation.** Session lookup supplies the workspace, user ID and client scope. The API does not accept them as authority from form fields. Prisma queries include workspace filters. Client records are reached through their linked project. Composite foreign keys enforce same-workspace references. Budget values are masked for non-administrators. Clients have no task or expense access. Database row-level security has no public policies. Table owners bypass that restriction, so server authorization remains essential. Never expose the connection string in a client build.

**Files.** The API limits JSON request size, caps review image input, checks the decoded format and dimensions, rejects multiple frames, and re-encodes to WebP without original metadata. Authorized users retrieve images through a scoped endpoint. Open external links only if you trust the destination. A file shared by URL remains subject to the external service's permissions and can change after approval. Attach an image to preserve a snapshot of the reviewed design.

**Data integrity.** Prisma transactions combine workspace mutations with activity records. Editable resources use version checks. A review can be decided once. A new submission with the same project and title increments the review round. Payments are single, full-balance transitions. Names of companies, contacts and projects on printable invoices reflect current record values. Keep an exported PDF if an immutable copy is needed.

**Abuse controls.** The application applies per-IP limits of 180 API calls per minute and 15 sensitive authentication operations per 15 minutes per process. Short-lived verification codes and invitation tokens are stored as digests and consumed in a transaction. A replacement invitation for the same workspace and email invalidates the previous link. Socket.IO accepts same-origin WebSocket connections, derives the room from the session, emits refresh signals without business payloads and rechecks sessions periodically.

## Operational responsibilities

- Keep development loopback-only. Development without SMTP omits verification and password recovery. Demo sessions use throwaway data. Do not put real client records in the sandbox.
- Require HTTPS, configure verified SMTP and enforce appropriate workspace signup restrictions at the edge before accepting public traffic. Add MFA through a reviewed identity policy if needed. Native password sign-in does not include MFA.
- Protect the database, uploads and backups with storage encryption and access controls. Establish deletion and retention schedules, monitor rate limits, review dependency alerts and test restore procedures. Activity entries are operational history and are editable by database administrators.
- Use a trusted reverse proxy, configure WebSocket forwarding and set body, idle and connection limits. A shared rate limiter and Socket.IO adapter are required before running multiple server replicas.
- The workspace endpoint prioritizes small teams. It returns the latest 100 activity entries and 300 project comments across visible projects. Other collections are loaded together. For larger datasets, use the paginated endpoints and query-specific aggregates before scaling up.
- Review all permission changes and rerun the integration tests. The tests exercise expected policy behavior. They do not establish the absence of security defects. Commission an independent assessment before handling sensitive live client data.

## Review references

- [OWASP password storage recommendations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP CSRF prevention guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP password recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
