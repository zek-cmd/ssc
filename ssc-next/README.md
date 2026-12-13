# SSC Election — Next.js migration (ssc-next)

This folder is the full migration of the PHP SSC Election Management System
(the code in the parent folder) to the same stack as the Tabulation
Management System:

| Before (PHP) | After (this app) |
| --- | --- |
| PHP 8 custom MVC in `app/` | Next.js 15 (App Router) in `src/app` |
| `public/assets/js/*.js`, `public/assets/css/` | React components + Tailwind CSS 4 |
| PDO in `config/database.php` | Prisma 6 (`prisma/schema.prisma`) over MySQL |
| `vlucas/phpdotenv` + `.env` | `dotenv` / Next env (`DATABASE_URL`) |
| PHP sessions + CSRF tokens | Signed httpOnly cookies (`src/lib/auth.ts`) |
| `password_hash` (bcrypt `$2y$`) | `bcryptjs` (reads the same PHP hashes) |
| PHPMailer / `email_queue` cron | Receipts are queued in the same `email_queue` table |

No database migration is needed: Prisma models map to the **same tables**
(`users`, `positions`, `candidates`, `partylists`, `sections`, `votes`,
`vote_details`, `vote_counts`, `audit_logs`, `security_events`, `sessions`,
`email_queue`, `votingswitch`) in `thrufxlf_ssc`. The MySQL triggers that
maintain `vote_counts` keep working. The PHP system is untouched and can
still be used while you test this one.

## Run it (Laragon + MySQL)

The app expects MySQL on `127.0.0.1:3306` (Laragon's MySQL 8.0.30).

```powershell
cd C:\laragon\www\sscmvc\ssc-next
copy .env.example .env   # then set DATABASE_URL + AUTH_SECRET
npm install
npm run build
npm start                # http://localhost:3004
# development instead: npm run dev
```

`.env` here was generated from the PHP `.env` (same DB host/user/password/
name) — only commit `.env.example`, never `.env`.

## Pages

- `/` — voter login (same `users` accounts, roles voter/admin/superadmin)
- `/vote` — ballot: full name, section, email, one pick per position
- `/vote/success` — receipt code (`votes.voter_identifier`)
- `/admin/login` — admin login
- `/admin/dashboard` — counts + election switch states
- `/admin/election` — CRUD: positions, partylists, candidates, sections
- `/admin/results` — live tally per position, CSV export, delete-all (superadmin)
- `/admin/accounts` — user accounts + permission flags
- `/admin/logs` — audit logs + security events
- `/admin/sessions` — election switches (voting/login/guest/site/test-vote) + recorded sessions

## Notes / not ported 1:1

- **Turnstile bot check**: supported. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and
  `TURNSTILE_SECRET_KEY`; left blank = skipped (same as offline bypass).
- **Email sending**: receipts are inserted into `email_queue` exactly like the
  PHP system; the existing sending cron continues to deliver them.
- **Sessions page**: new logins use signed cookies, not the `sessions` table.
  The page lists/revokes rows already in that table (created by the PHP app).
- **Rate limiting / lockout**: not ported yet — add before public exposure.
- **Exports progress**: results CSV is generated in the browser; the PHP
  system's background export progress endpoints were not ported.
