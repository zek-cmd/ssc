# SSC Election Management System

A web-based student council election platform. Voters log in, fill out a ballot
(one pick per position), and get a receipt code. Admins manage the whole
election from a dashboard: positions, candidates, partylists and sections,
live tallies, user accounts and permissions, audit logs and election switches.

Built as a full-stack Next.js app with a MySQL database, deployed on Laragon.

---

## What the system does

**For voters**

- Secure login with optional Cloudflare Turnstile bot check
- Two-step ballot: pick a candidate for every position, then a review step
- Large photo cards per candidate with party badge, platform and a WINNER tag
  for a position that is locked to a fixed winner
- A sticky "Click to Proceed" button and a running "x/12 Selected" counter
- Full-screen "Your Selections" review sheet, with Edit Selections to go back
- Section is picked from a searchable pop-up list
- The voter must tick the FINAL confirmation box, then wait a 3-second
  countdown before the Submit Vote button appears
- Test-vote mode skips the name, email and section fields
- Confirmation screen with a unique receipt code (`voter_identifier`)
- A copy of the vote is queued for email delivery when an email is given

**For admins**

| Screen | What it does |
| --- | --- |
| Dashboard | Four count cards (positions, candidates, partylists, sections) that open an editable panel for that table, the welcome cover image, and a Voting Controls pop-up with the login, voting, guest and test-vote switches |
| Results | Live tally per position from `vote_counts`, sorted high to low, CSV export, delete-all (superadmin only) |
| Accounts | User accounts with role and seven granular permission flags |
| Logs | Audit trail of every create/update/delete plus security events |
| Sessions | Master switches (voting, login, guest, site, test vote) and recorded session list with revoke |

**Election switches** let an admin close voting, block logins, hide the site,
or switch to test-vote mode without touching the database by hand.

**Safety rails built in**

- Session cookies are HTTP-only, HMAC-SHA256 signed, 30-minute expiry
- Permissions checked server-side on every admin request, not just in the UI
- Field allow-lists per entity — the client cannot write arbitrary columns
- Voting is transactional: a vote and all its picks are saved together or not at all
- Every admin change is written to `audit_logs` with old and new values, IP and user
- Admin route failures never break the main action that triggered them

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, server components, route handlers) |
| Language | TypeScript 5 |
| UI | React 19 + Tailwind CSS 4 |
| Database | MySQL 8 |
| ORM | Prisma 6 |
| Auth | Custom signed cookies + bcrypt |
| Icons | lucide-react |
| Toasts | sonner |

### Packages and what each one is for

**Runtime dependencies**

| Package | Version | Purpose |
| --- | --- | --- |
| `next` | ^15.5.29 | App framework, routing, server-side API routes |
| `react` / `react-dom` | 19.1.0 | UI rendering |
| `@prisma/client` | ^6.16.3 | Type-safe database client used by every query |
| `prisma` | ^6.16.3 | Schema, migrations and client generation |
| `bcryptjs` | ^3.0.2 | Hashing and checking account passwords |
| `dotenv` | ^17.2.3 | Loads environment variables |
| `tailwind-merge` | ^3.3.1 | Merges Tailwind classes without conflicts |
| `clsx` | ^2.1.1 | Conditional class names |
| `class-variance-authority` | ^0.7.1 | Variant-based styling for buttons and badges |
| `@radix-ui/react-slot` | ^1.5.3 | Flexible `asChild` composition in UI primitives |
| `lucide-react` | ^0.544.0 | Icon set |
| `sonner` | ^2.0.7 | Toast notifications for save and error feedback |

**Development dependencies**

| Package | Version | Purpose |
| --- | --- | --- |
| `typescript` | ^5 | Type checking |
| `tailwindcss` | ^4 | Utility-first styling |
| `@tailwindcss/postcss` | ^4 | PostCSS pipeline for Tailwind 4 |
| `tw-animate-css` | ^1.4.0 | Ready-made animation utilities |
| `eslint` | ^9 | Linting |
| `eslint-config-next` | ^15.5.29 | Next.js lint rules |
| `@eslint/eslintrc` | ^3 | Flat config compatibility |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/bcryptjs` | — | Type definitions |

External service used at runtime: **Cloudflare Turnstile** (optional bot
check on login). It is skipped when its keys are blank, so the app runs
offline without it.

---

## Getting started

Requirements: Node.js 18+, MySQL 8 (Laragon is fine).

```powershell
cd ssc-next
copy .env.example .env    # then fill in DATABASE_URL and AUTH_SECRET
npm install               # also runs prisma generate
npm run dev               # http://localhost:3004
```

For a production run:

```powershell
npm run build
npm start
```

### Environment variables

| Variable | Needed | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `mysql://user:pass@127.0.0.1:3306/thrufxlf_ssc` |
| `AUTH_SECRET` | Yes | Long random string used to sign session cookies |
| `PORT` | No | Defaults to 3004 in the npm scripts |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | No | Blank = bot check disabled |
| `TURNSTILE_SECRET_KEY` | No | Blank = bot check disabled |

Never commit `.env` — only `.env.example` belongs in the repo.

### npm scripts

| Script | Does |
| --- | --- |
| `npm run dev` | Development server on port 3004 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:push` | Push the schema to the database |

---

## How it is organised

```
src/
  app/
    page.tsx                 Voter login
    vote/page.tsx            Ballot
    vote/success/page.tsx    Receipt code
    admin/
      (the admin login lives at /admin-login, outside the guarded admin area)
      dashboard/             Count cards, editable panels, voting controls
      results/               Live tally, CSV, delete-all
      accounts/              Users and permission flags
      logs/                  Audit log and security events
      sessions/              Election switches, session list
    api/
      auth/route.ts          Login, logout, password change
      vote/route.ts          GET ballot, POST vote
      admin/[...parts]/      One route serving every admin operation
  components/                Shared UI: table shell, modal, entity manager
  lib/
    prisma.ts                Single database client instance
    auth.ts                  Cookie signing, password hashing, guards, audit helpers
    settings.ts              Election switches (raw SQL)
    utils.ts                 Small helpers
prisma/schema.prisma         Database models
public/candidate_images/     Candidate photos
```

### Admin API

`/api/admin/<segment>` handles reads, and the same path with `POST` handles writes.

| Segment | `GET` | `POST` body |
| --- | --- | --- |
| `stats` | all dashboard counts + switches | — |
| `results` | tally per position | `{ action: "delete-all" }` (superadmin) |
| `logs` | audit logs + security events | `{ action: "clear" }` |
| `sessions` | recorded sessions | `{ action: "revoke", id }` |
| `settings` | switch values | any switch key set to true/false |
| `positions`, `partylists`, `candidates`, `sections`, `users` | the list | create/update fields, or `{ action: "delete", id }`, or `{ action: "bulk-delete", ids }` |

---

## Database

14 tables. Prisma models map one-to-one to them, so the numbers already in
the database are the source of truth for results.

| Table | Holds |
| --- | --- |
| `users` | Accounts: username, name, role (voter/admin/superadmin), permission flags, enabled |
| `positions` | Elected posts, with sort order |
| `candidates` | Candidates linked to a position and an optional partylist, photo path, default-winner flag |
| `partylists` | Parties with badge colours for the ballot |
| `sections` | Class sections voters pick from |
| `votes` | One row per submitted ballot: receipt code, voter name, email, section, time |
| `vote_details` | The picks: one row per position on a ballot |
| `vote_counts` | Running tally per position/candidate, kept current by database triggers |
| `audit_logs` | Admin actions with old and new values, IP address, timestamp |
| `security_events` | Suspicious or notable security activity |
| `sessions` | Recorded sessions with IP and last activity |
| `email_queue` | Receipt emails waiting to be delivered, with retry fields |
| `votingswitch` | Single row of election switches |

---

## Known limits

- Receipt emails are queued in `email_queue`; a separate sender process has to
  deliver them. The app does not send mail itself.
- Login rate limiting and account lockout are not implemented — add them before
  putting the app on the public internet.
- No automated test suite yet; checks are TypeScript, ESLint and a production build.
- Candidate photos live in `public/candidate_images`, so a deploy needs write
  access unless uploads are pointed at object storage.
