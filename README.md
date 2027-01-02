# Fenwick & Ortiz: tax documents

[![Checks](https://github.com/FuadMdv/fenwick-ortiz/actions/workflows/checks.yml/badge.svg)](https://github.com/FuadMdv/fenwick-ortiz/actions/workflows/checks.yml)

Every spring an accounting office chases clients for missing W-2s and 1099s, and nobody knows which returns can start.
Here each household gets a checklist built from last year's return. Uploads are sorted and ticked off. Staff see which
returns have everything and what the others still wait for. A finished return is checked by a partner, signed by the client, filed and paid.

The firm, the people and the papers are made up. In the demo "today" is always Tuesday, March 9, 2027.

![How many returns can start, wait or need a signature, the finished returns against last year, and the folders](docs/home.png)

## Screens

| Address | What it is for |
| --- | --- |
| `/` | Ready to start. The days left until April 15, a folder for each return that can start today, and one upload ready to file. |
| `/households` | Where everyone stands. A folder for each household, with the papers that came and the gaps that are left, and one bar of all returns that filters them. |
| `/households/harper` | What is still missing here. The open folder with every paper asked for, one of them pulled out to read, and one next step. |
| `/review` | Where an unclear paper belongs. Beside each word the AI read stands how it fits the checklist. Orange does not fit. |
| `/filing` | What every finished return waits for. The return lies on the desk, and the first empty signature line is orange. |
| `/extensions` | Who may miss April 15. Every missing paper stands on the day it came last year, against the last day we can use it. Form 4868 lies beside it, waits for the client's yes in the portal, and moves the return to October. |
| `/invoices` | What clients have not paid yet, late first, with the chosen invoice on the desk. The price follows from the papers in the return. Partners only. |
| `/season` | Whether the office is ahead of last year, for the firm or one preparer, and on request the papers that came week by week. Partners only. |
| `/portal` | What a client still has to send, as one folder: the papers that are in, and the missing ones with the reason we ask. A file can be dropped anywhere on it. Made for a phone first. A new client answers one question at a time instead. |
| `/portal/sign` | The client signs by typing their name, and sees the invoice. A joint return needs both people. |

![The review queue: a K-1 with the words the AI read, and what does not fit](docs/review.png)

Switch between a partner and a preparer at the bottom of the menu, and between clients at the bottom of the portal.

## Run it

```
npm install
npm run dev -- -p 3128
npm test
npm run eval
```

No keys are needed. Data lives in memory and starts fresh when the server restarts.

## How the AI is kept honest

The AI has one small job: name a paper. It gets the text of an upload and the client's checklist, and answers with a type
from a fixed list, a tax year, a payer and how sure it is. Code does the rest.

- Money and Social Security numbers are taken out of the text before the AI or the database sees it (`src/lib/redact.ts`).
- The answer has no field for an amount or a decision (`src/lib/ai/reading.ts`).
- `src/lib/matching.ts` ticks off a line only when the type, the year, the payer and the confidence all pass. Everything
  else goes to a person with the reason.
- A paper that contains orders for the AI is only text. One answer can touch one line, and code checks that line.
- If the AI fails or gives no usable answer, the upload is kept and a person looks at it.

`npm run eval` runs eight papers through the whole path with recorded answers. That checks our code, not the model. The
same cases run against the real model with `npm run eval -- --live` and a key, which writes
accuracy, time and cost to `evals/RESULTS.md`. This has not been done yet.

## Security

- A client sees only their own household, a preparer only assigned ones, a partner all. Every route checks this on the
  server, and `supabase/migrations` repeats it as row level security. Both are tested.
- There is no field for a Social Security number, and the database refuses a text that contains one. The uploaded file
  itself is kept as sent, so a number printed on it is still in the picture.
- Files open only through signed links that stop working after five minutes.

## For an office: its own tables and accounts

The demo needs no sign-in, and a visitor can look at it as the office or as a client. With `COMPANY_DATABASE_URL` set, the
switch between people is gone: everybody signs in with an email and a password, "today" is the real day, and everything is
kept in the tables of `supabase/migrations`. Any Postgres works; on a plain one the setup adds the few parts of Supabase the
tables expect.

```
export COMPANY_DATABASE_URL=postgres://...
npm run db:setup -- --example     # tables, example people and their records, moved to this week
npm run account -- marisol@fenwick.example "Marisol Ortiz"
npm run build && npm start
```

Leave out `-- --example` for an empty office, and add a role after the name to create the first person.

- Passwords are saved as scrypt hashes, session tokens as SHA-256 hashes. A session lasts 12 hours, and a new password ends all of them.
- After five wrong passwords the account waits 15 minutes. Whoever knows an email can cause that wait on purpose.
- There is no screen for accounts and no "forgot password": both go through `npm run account`.
- One change is saved at a time, and a page reads all the tables. That fits one office, not a chain of them.
- `tests/company.test.ts` runs in memory with PGlite, and in GitHub Actions on a Postgres 17 server with an ordinary user.
- No real company has worked on it yet.
- The office and its clients both have accounts: `npm run account -- nora@home.example "Nora Harper" client Harper`. A client lands in the portal, and every route of the office refuses them.
- Households come from a file: `npm run households -- clients.json` with a list of `{ name, members, state, preparer, lastYear }`. There is no screen for it.
- Set `FILE_LINK_SECRET` to the same long text when the app runs on several servers.
- A household has one tax season. Nothing carries it over to the next year yet.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0002_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host, and `ANTHROPIC_API_KEY` for live answers.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables described above.

All visitors together get `AI_CALLS_PER_DAY` calls to Claude, 40 by default (`src/lib/claude-limit.ts`). After that the app works as it
does without a key.

The public demo takes the sample papers only, so nobody can leave a real tax document there.

## Limits

- Text is read from PDFs that a program made, `.txt` files and the sample papers. Photos, scans and locked PDFs go straight
  to a person. An amount without cents, a comma or a dollar sign, such as 950, is not recognized as money and stays in the text.
- Reminders appear in the client's portal. No email or text message is sent.
- "File with the IRS" only marks the return as sent. Nothing is filed, and somebody at the office enters the answer of the IRS by hand.
- Form 4868 is marked as filed the same way. The state has its own rules for more time, and they are not here. Last year is the only
  sign of a late paper, so a new client never shows up as late.
- A typed name is not yet a legal signature: it needs an identity check first. The engagement letter is not signed here.
- The prices of the office are constants in `src/lib/filing.ts`.
- Invoices are marked as paid by hand. No payment is taken.
