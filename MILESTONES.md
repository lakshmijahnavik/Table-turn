# TableTurn milestones

## Milestone 1: Foundation and auth (done)

- Project structure: `server/` (Express + Mongoose) and `client/` (React + Vite + Tailwind)
- Environment config with fail-fast checks, MongoDB connection
- All 8 models: User, Restaurant, Table, MenuItem, Booking, QueueEntry, Order, PrepLog
- Register and login with bcrypt password hashing and JWT
- `requireAuth` and `requireRole` middleware (admin-only `/api/auth/users` uses both)
- Zod validation, helmet, rate limiting on login/register, central error handler
- Repeatable seed: 14 users, 3 restaurants, 27 tables, 60 menu items, 60 bookings (today + 3 days)
- React shell: routing, route guards, home, login, register, dashboard

## Milestone 2: Restaurants, tables and menu (done)

- Owner dashboard with approval status
- Restaurant profile: create and edit (one restaurant per owner)
- Table CRUD: add, edit, activate/deactivate, delete (blocked if the table has bookings)
- Menu CRUD: add, edit, mark available/unavailable, delete (blocked if used in orders or prep logs)
- Public browse page with debounced search and cuisine filter, plus a restaurant page with its menu
- Admin page to approve a restaurant or revoke approval; unapproved restaurants are hidden
- Ownership checks, so one owner cannot read or change another owner's tables or menu
- Seed updated to sync changed indexes (`owner` is now unique on Restaurant)

## Milestone 3: Table booking (done)

- Slot availability for a date and party size, generated from opening hours and dining time
- Booking assigns the smallest free table that fits the group
- Double booking prevented by a unique MongoDB index on (table, 15-minute time block)
- Cancel (releases the table) and reschedule (atomic: a failed move keeps the old booking)
- Emails on confirm, reschedule and cancel via Nodemailer (Ethereal, console or SMTP)
- Customer pages: book a table, reschedule, My bookings
- `npm run demo:race`: 10 simultaneous requests for one table, exactly one succeeds
- Seed bookings now hold their time blocks and use the restaurants' timezone

## Milestone 4: Live queue (done)

- Customers see the estimated wait before joining, then join remotely (one queue at a time)
- Live position and estimated wait, refreshed by polling every 5 seconds
- Wait-time estimate from groups ahead, table sizes, average dining time, time already seated and bookings
- Staff console: call next, seat, skip, no-show, free a table
- Unique index so one table cannot be given to two queue groups
- node-cron job marks called groups as no-show after `NO_SHOW_MINUTES` (default 10)
- Online booking hides tables that a queue group is expected to still be using
- Seed adds a full restaurant: 8 groups eating and 5 groups waiting at Krishna Spice House

## Milestone 5: Pre-orders and kitchen prep summary (done)

- Customers pre-order for a booking (until 60 minutes before) or for a live queue spot
- One pre-order per booking or queue entry, enforced by unique indexes; editable until the kitchen starts it
- Kitchen screen: guests and dish totals per 90-minute slot, for any day
- Staff move each order from placed to preparing to served
- Cancelled bookings and groups that left the queue drop out of the summary automatically
- Seed adds 60 days of past visits and orders with weekday and weekend patterns

## Milestone 6: Waste analytics and forecasting (done)

- Staff log prepared and sold portions per dish, day and meal; wasted is calculated on the server
- Waste report for 7, 30 or 60 days: totals, waste rate, daily chart, most wasted dishes (Recharts)
- Demand forecast: weighted same-weekday average plus a trend correction from 7-day and 28-day moving averages
- Suggested prep quantities with a 10% buffer, never below existing pre-orders
- MAPE from a 30-day walk-forward backtest, shown next to a naive baseline
- Seed adds 60 days of prep logs that match the seeded orders

## Milestone 7: hardening and deployment

- 127 automated tests (Jest + Supertest), run with `npm test` in `server`
- Fixed: an owner could shrink or deactivate a table that had upcoming bookings
- Fixed: a booking could be rescheduled after the kitchen had started its pre-order
- Fixed: login answered faster for emails that don't exist, which could reveal who has an account
- Rate limit on data-changing requests (`WRITE_LIMIT_PER_MINUTE`), `TRUST_PROXY` for deployment
- Production refuses to start with a weak `JWT_SECRET`; seed refuses remote databases by default
- Docs: architecture diagram in the README, deployment guide, security review, demo script, interview questions
