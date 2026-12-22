# 15 interview questions, with short answers

Say these in your own words. For each one, open the file mentioned and make sure you can point at the code.

### The project

**1. Walk me through the architecture.**
React single-page app talks to an Express REST API over JSON; the API talks to MongoDB through Mongoose. On the server a request goes route → validation and auth middleware → controller → model. Logic that isn't about HTTP, like wait times and forecasting, lives in `services/`.

**2. What was the hardest problem?**
Double booking. "Check if the table is free, then insert" fails when two requests both check before either inserts. I split each booking into 15-minute blocks and put a unique index on table + block, so MongoDB rejects the second insert. See `models/Booking.js`.

**3. How do you calculate the wait time?**
I simulate the line. Work out when each table becomes free, then go through the waiting groups in order and give each the earliest table that fits and doesn't collide with a booking. See `services/waitTime.js`.

**4. How does the forecast work, and how do you know it's any good?**
Weighted average of the last four same weekdays, plus 0.3 × (7-day average − 28-day average) for trend. I backtest it: for each of the last 30 days, predict using only earlier data and compare with what sold, then compare the error (MAPE) with "same as last week". My data is synthetic and I tuned on it, so I don't claim it would do as well in a real restaurant.

### Backend

**5. How does authentication work?**
On login the server checks the password against a bcrypt hash and returns a signed JWT. The client sends it as `Authorization: Bearer ...`. Middleware verifies the signature, loads the user, and a second middleware checks the role.

**6. Authentication vs authorisation?**
Authentication is who you are (valid token). Authorisation is what you may do (role, and whether this record is yours). An owner is authenticated but still can't edit another owner's table.

**7. What is IDOR and how do you prevent it?**
Changing an id in a URL to reach someone else's data. I never query by id alone for private data; I query by id and owner, so someone else's record comes back as 404.

**8. Why validate on the server if the form already validates?**
Anyone can skip the form and call the API with curl. Client validation is for user experience, server validation is for safety. I use Zod middleware.

**9. How is rate limiting set up, and why aren't GETs limited by the write limiter?**
express-rate-limit: a strict limit on failed logins and a general per-minute limit on requests that change data. The live screens poll with GET every few seconds, so counting those would block honest users.

### Database

**10. Why MongoDB? Would MySQL have worked?**
MySQL would have worked well; this data is fairly relational. I used MongoDB for the MERN stack and because documents fit things like an order with its items. In MySQL I'd have a `booking_blocks` table with a unique key on `(table_id, block_start)` for the same double-booking guarantee.

**11. What is an index, and what's the cost?**
A sorted structure that lets the database find rows without scanning everything. A unique one also enforces a rule. The cost is extra storage and slightly slower writes.

### Frontend

**12. Why React Query? Why polling and not WebSockets?**
React Query handles loading, errors, caching and refetching, so I don't hand-write `useEffect` fetch code. `refetchInterval` gives near-live screens. WebSockets give lower latency but add connection handling; a queue that updates within seconds doesn't need them.

**13. If the client hides the owner pages from customers, is that security?**
No. Anyone can edit JavaScript in their browser. Route guards are for a sensible UI; the API checks the role on every protected request.

### Quality and scale

**14. How did you test it?**
Jest for pure logic (wait times, forecast, time slots) and Supertest for the API against a real MongoDB test database, including concurrent requests for the race conditions. Writing them found real bugs: an owner could shrink a table below the size of a group that had already booked it, and a booking could be moved after the kitchen had started its pre-order.

**15. What would break with 100 times the users, and what would you change?**
Polling load grows with open screens, so I'd poll less or move to server push. The cron job and rate-limit counters assume one server, so with several I'd use a shared store and run the job once. Analytics aggregate on request, so I'd precompute daily summaries. I'd measure before doing any of it.
