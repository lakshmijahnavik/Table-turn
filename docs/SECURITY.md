# Security review

What TableTurn defends against, how, and what it does not do.

## Handled

| Risk | What the code does | Where to look |
| --- | --- | --- |
| Stolen database leaks passwords | bcrypt hashes; the hash is hidden from queries by default | `controllers/auth.controller.js`, `models/User.js` |
| Password guessing | 20 failed logins or sign-ups per 15 min per IP | `routes/auth.routes.js` |
| Finding out which emails have accounts via login | Same message, and bcrypt runs even when the email doesn't exist, so timing is similar. (Sign-up still says "already registered"; see below.) | `controllers/auth.controller.js` |
| NoSQL injection (`{"$gt": ""}` as a password) | Zod requires strings before anything reaches Mongoose | `validators/`, `tests/api/validation.test.js` |
| Making yourself admin | `admin` is not an allowed role at sign-up; `isApproved` is not in the owner's update schema | `validators/` |
| Reading or changing someone else's data by changing the id in the URL (IDOR) | Queries filter by id **and** the logged-in user or their restaurant. A miss is a 404 | every controller |
| Two requests racing for one table | Unique indexes in MongoDB decide the winner | `models/Booking.js`, `models/QueueEntry.js` |
| Scripted spam | 120 data-changing requests per minute per IP | `middleware/writeLimiter.js` |
| Huge request bodies | JSON bodies capped at 20 KB | `app.js` |
| XSS | React escapes text; no `dangerouslySetInnerHTML`; helmet sets headers on API responses | client, `app.js` |
| Shipping with the example secret | Production refuses to start with a short or placeholder `JWT_SECRET` | `config/env.js` |
| Wiping a live database | Seed refuses production and non-local databases by default | `seed/seed.js` |
| Secrets in git | `.env` is in `.gitignore`; only `.env.example` is shared | `.gitignore` |
| Leaking internals in errors | One error handler; unexpected errors return a generic 500 | `middleware/errorHandler.js` |

## Accepted for a portfolio project

These are deliberate. Know them, because "what would you improve?" is a standard interview question.

1. **The token is in `localStorage`.** Any script running on the page could read it, so one XSS bug would leak logins. The stronger option is an `httpOnly`, `Secure`, `SameSite` cookie, which JavaScript cannot read. The trade-off is that browsers attach cookies automatically, so you then have to defend against CSRF. I kept the Bearer token because it is simpler to follow and test.
2. **Tokens can't be revoked individually.** Logging out deletes the token in the browser, but a copied token works until it expires (7 days). Fix: short-lived access tokens plus a refresh token stored server-side, or a `tokenVersion` number on the user.
3. **Sign-up reveals whether an email is registered** (409). Fix: always answer "check your inbox" and verify by email.
4. **No email verification or password reset.**
5. **Rate-limit counters are in memory.** They reset on restart and are not shared between servers. Multiple servers would need a shared store.
6. **Not every multi-step check is atomic.** Double booking and double seating are blocked by unique indexes. But checks that read one collection and then write another (an online booking landing at the same instant as "call next", or an owner deactivating a table at the same instant someone books it) have a small window. Fix: MongoDB transactions, or one shared "table hold" collection.
7. **No audit log** of who approved, cancelled or edited what.
8. **No professional penetration test.** This is a code review plus automated tests by the author.
