# BriefCove
[Live Interactive Demo](https://brief-cove.vercel.app/)

**Client projects, design reviews and billing for small studios.**

![Illustration of a sailboat passing a lighthouse in a sheltered cove](web/public/coast.webp)

A studio sends three homepage designs by email. A client replies “approved” without naming the version. The developer starts building the wrong design, and the project manager has to reconstruct the decision from a message thread.

BriefCove gives each submission its own version, feedback and decision. A project connects the brief, delivery tasks, discussion, invoice and expenses. Clients sign in to their own portal. The studio keeps internal tasks, costs and budgets private.

## Run locally

Use **Node.js 24 LTS, version 24.12 or later in the 24.x line**, and npm. The first install needs an internet connection. The default app runs locally without Docker, external accounts, API keys or a separate database service.

1. Extract the archive and open the `BriefCove` folder in VS Code. Open a terminal in the folder containing `package.json`.
2. Check the Node version and install the locked dependencies. Installation generates the Prisma client.
3. Start the app. The first launch creates the embedded PostgreSQL database and applies the migrations.

```sh
node --version
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Keep the terminal running. Press **Control C** to stop. On subsequent launches, run `npm run dev` again.

If Node is missing, install the 24.x release from [Node.js](https://nodejs.org/en/download). For an existing nvm setup, `nvm install` and `nvm use` in this directory read `.nvmrc`.

### Choose a starting point

- **Explore demo workspace** creates a local sample studio with six projects, 45 tasks, client decisions and invoices. Each click creates an independent dataset. A demo session has no reusable password. Use fictional information here.
- **Create workspace** creates an empty studio with a persistent administrator account. Choose your currency, including LKR, and a password of 15 to 128 characters. Remember the password. Recovery requires the optional email configuration.
- **Sign in** reopens an account you created. Use the same local address each time. Data is stored under `.data/briefcove`, separate from the source. Run one local process against that folder at a time.

### Try a complete client review

1. Create your own workspace. Open **Clients**, choose **New client** and add a company with a contact.
2. Use **Add project** on its card. Set a deadline and budget. Open the project to add a task, log minutes or start a client-visible discussion.
3. In **Team**, choose **Invite someone**. Use a second email address, choose **Client** and select that company. Copy the private invitation link. BriefCove leaves delivery to the administrator.
4. Open the link in a private browser window on the same computer. Register with the invited address. Leave the original window open for the administrator. Invitations expire after 48 hours.
5. As the administrator, open **Approvals** and submit the homepage. Attach a sample PNG, JPEG or WebP image, or provide an HTTPS link.
6. In the client window, request changes and explain the decision. In the studio window, choose **Submit next version** and send an update. Approving that version leaves the previous feedback intact.
7. Issue an invoice. The client can use **Print or save PDF** to save it. After receiving funds elsewhere, record the payment in the administrator window and check the updated balance.

The app records full payments manually. It does not collect card details or transfer money.

## Product features

| Area      | What you can do                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------ |
| Overview  | Check project progress, completed tasks, total receipts, unpaid amounts and recent activity.                       |
| Projects  | Organize client briefs, deadlines, budgets and discussions. Each project stays linked to its original client.      |
| Tasks     | Assign work, record time and move tasks through five stages. Use the board, list or keyboard-accessible edit form. |
| Approvals | Share versions, collect feedback, request changes and record a final decision for each version.                    |
| Invoices  | Issue invoices, record expenses and full payments, and compare receipts with costs over 3, 6 or 12 months.         |
| Team      | Create single-use invitations, revoke access and restore membership.                                               |
| Workspace | Search with Command K or Ctrl K, switch themes and use reduced motion through system preferences.                  |

## Technology stack

| Layer                   | Implementation                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| UI                      | React 19, TypeScript, Vite, Tailwind CSS, custom CSS, Radix UI and Lucide                                                  |
| Data fetching           | TanStack Query and the Fetch API                                                                                           |
| Server                  | Node.js 24, Express 5, TypeScript, JSON REST endpoints and Socket.IO                                                       |
| Database                | Prisma ORM, embedded PostgreSQL through PGlite locally, PostgreSQL 17 for the standalone configuration                     |
| Input and file handling | Shared Zod schemas and Sharp image decoding with WebP re-encoding                                                          |
| Identity                | Argon2id passwords, opaque server sessions, optional Google sign-in through Supabase Auth and email confirmation over SMTP |
| Quality                 | TypeScript strict mode, ESLint, Prettier, Node test runner, Supertest, Playwright and GitHub Actions                       |

## Repository map

| Directory            | Responsibility                                                                     |
| -------------------- | ---------------------------------------------------------------------------------- |
| `web/src/features`   | Login, overview, projects, task board, client directory, reviews, billing and team |
| `web/src/components` | Dialogs, form controls, search, review details and shared elements                 |
| `web/src/lib`        | HTTP client, workspace state and the separate in-memory preview adapter            |
| `web/src/styles`     | Design tokens, layout, responsive rules, motion and printing                       |
| `api/auth`           | Passwords, sessions, access revocation, invitations and email confirmation         |
| `api/routes`         | Scoped record reads and transactional write endpoints                              |
| `api/services`       | Role-filtered dashboard data and protected image processing                        |
| `api/db`             | Database selection, migrations for local development and optional demo creation    |
| `shared`             | Request contracts, shared types, date helpers and fictional fixtures               |
| `prisma`             | Relational schema, indexes, constraints and SQL migrations                         |
| `tests`              | API integration tests and browser workflows                                        |
| `.github/workflows`  | Continuous integration checks on pushes and pull requests                          |

## Development and testing

| Command                 | Purpose                                                                  |
| ----------------------- | ------------------------------------------------------------------------ |
| `npm run dev`           | Start Express and Vite on one origin                                     |
| `npm run generate`      | Regenerate Prisma types after a schema change                            |
| `npm run lint`          | Run ESLint                                                               |
| `npm run check`         | Type-check the client, server and tests                                  |
| `npm test`              | Run API tests with an isolated, in-memory PostgreSQL instance by default |
| `npm run build`         | Check types and create the browser build in `dist`                       |
| `npm run verify`        | Run lint, API tests, type checks and the application build               |
| `npm run test:e2e`      | Run desktop and mobile browser tests in a separate test workspace        |
| `npm run build:preview` | Create an optional static sandbox in `dist-preview` for fictional data   |
| `npm run db:deploy`     | Apply committed migrations to a configured PostgreSQL database           |
| `npm start`             | Run the built app with production checks enabled                         |

Install the Chromium test browser once before running the browser suite.

```sh
npm run verify
npx playwright install chromium
npm run test:e2e
npm audit
```

The browser suite starts a separate server on port 5418. It disables external integrations and uses an in-memory database. The API suite can also run against a **fresh disposable** PostgreSQL database by setting `TEST_DATABASE_URL` after applying migrations there. Never point that setting at live data.

## Architecture and operations

The browser and API share one origin. After signing in, the browser holds an HttpOnly session cookie and sends a separate CSRF value on changes. Express identifies the caller before passing the operation to Prisma. A workspace update sends a refresh signal through Socket.IO. Each receiver fetches its own authorized data.

The static sandbox uses a separate in-memory adapter and a role switcher. Refreshing resets it. The standard application build excludes this adapter. Use `npm run dev` to evaluate authentication, data persistence and permissions.

- [API guide](docs/API.md) describes requests, validation and error handling.
- [Security model](docs/SECURITY.md) covers roles, access boundaries, testing and limitations.
- [Deployment guide](docs/DEPLOYMENT.md) covers PostgreSQL, Docker, SMTP, optional Supabase and production checks.

## Troubleshooting

| Symptom                                 | What to check                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Node version warning                    | Use the Node 24.x line in `.nvmrc`. Reinstall with `npm ci` after changing Node versions.            |
| Missing generated Prisma client         | Run `npm run generate`. Ensure npm scripts ran during installation.                                  |
| The browser reports a forbidden request | Use the exact origin shown in the terminal. The hostname, scheme and port must all match.            |
| Port 5173 is busy                       | Copy `.env.example` to `.env`, change both `PORT` and the port in `APP_ORIGIN`, then restart.        |
| No demo button                          | Demo creation is limited to local development without `DATABASE_URL`.                                |
| An invitation shows the wrong account   | Open the private link in a separate browser profile. Confirm the address matches the invite.         |
| Slow first launch                       | Wait for database initialization and the first Vite dependency build. Check the terminal for errors. |
