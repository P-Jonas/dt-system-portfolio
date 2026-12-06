# Presentation data

This dataset contains 300 synthetic students for demonstrating workflows. It is
not measured campus data or evidence of daily processing capacity. It contributes
to booking dashboards and reports; the DES engine does not consume it.

From `server/`:

```powershell
npm run seed:presentation
npm run seed:presentation -- --date=2026-11-03
npm run seed:presentation -- --date=2026-11-03 --state=snapshot --at=13:00
npm run seed:presentation:reset -- --date=2026-11-03
node scripts/verifyPresentationSeed.js
```

Default: November 3, 2026, fresh state (all scheduled), nine hourly slots from
08:00 to 17:00 with no lunch break, capacity 35. November 4 has nine empty slots
with capacity 20 for live registration. These are presentation assumptions.
Staff sees the selected date's queue only when that date is today. Rehearse with
`--date` set to the rehearsal date, then reset/reseed for the presentation.

There are 150 BSIT and 150 BSCS students and 75 per year. Course splits alternate
38/37 and 37/38 across years. There are 33 or 34 bookings per slot, leaving 15
unbooked spaces on the main day. Each student has one booking.

Snapshot statuses are fictional placeholders, including completed and missed.
Both modes leave actual_start and actual_end empty. Process students live to
produce actual service timestamps. Snapshot counts must not be cited as findings.

Names, IDs, course/year assignments, slot assignments, queue positions and statuses
are repeatable for identical options. Tickets remain random access credentials;
booked_at values are seeded random offsets from the current seeding time.
The roster CSV includes tickets, so output/ is ignored by Git. Keep it private.

Reset removes managed [PRES] accounts and schedules only. It refuses to proceed
if another user has booked a presentation slot or outside records reference this
dataset. Resolve those links before resetting. Both requested dates and all
reserved IDs are checked before any database changes, inside a transaction.

The verification script creates and drops its own temporary database. It needs
database creation privileges. It runs the unchanged demo verifier there, because
that verifier modifies demo records. It does not run E2E or alter live demo rows.

E2E searches dates 14 through 89 days after execution and skips existing dates.
On November 2 it cannot pick November 3 or 4. Earlier executions could have
selected those dates when empty; the presentation seeder stops on such conflicts.

No automatic commit or push is performed.
