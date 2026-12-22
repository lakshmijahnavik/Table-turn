# TableTurn

Restaurant queue, booking and smart prep planner. Built with React, Express and MongoDB.

All 7 milestones are done (see `MILESTONES.md`).

- [Deployment guide](docs/DEPLOYMENT.md): Atlas + Render + Vercel or Netlify
- [Security review](docs/SECURITY.md): what is protected and what is not
- [3-minute demo script](docs/DEMO.md)
- [15 interview questions with answers](docs/INTERVIEW.md)

## Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser: React + Vite"]
    UI["Pages<br/>customer, owner, admin"]
    RQ["React Query<br/>cache + polling"]
    AX["Axios<br/>adds the JWT"]
    UI --> RQ --> AX
  end

  subgraph API["Server: Node + Express"]
    MW["Middleware<br/>helmet, rate limits, auth, role, Zod"]
    RT["Routes under /api"]
    CT["Controllers"]
    SV["Services<br/>wait time, prep summary, forecast, email"]
    CR["node-cron<br/>no-show job"]
    RT --> MW --> CT --> SV
  end

  DB[("MongoDB via Mongoose<br/>unique indexes stop double booking")]
  MAIL["Nodemailer<br/>Ethereal, SMTP or console"]

  AX -- "REST + JSON" --> RT
  CT --> DB
  SV --> DB
  CR --> DB
  SV --> MAIL
```

## Run the tests

MongoDB must be running. The tests use their own database, `tableturn_test`, and never touch your dev data.

```bash
cd server
npm test
```

`npm audit` may list moderate warnings in packages that Jest uses. Those are only used to run tests and are not part of the deployed app (`npm audit --omit=dev` checks what is). Don't run `npm audit fix --force`; it can swap in a breaking version.

## You need

- Node.js **22.12 or newer** (`node -v`)
- MongoDB Community Server running locally on port 27017 ([download](https://www.mongodb.com/try/download/community))

## Run it

You need two terminals: one for the API, one for the React app.

**Terminal 1: backend**

```bash
cd tableturn/server
npm install
cp .env.example .env      # Windows PowerShell: copy .env.example .env
npm run seed              # fills the database with sample data
npm run dev               # API on http://localhost:5050
```

**Terminal 2: frontend**

```bash
cd tableturn/client
npm install
npm run dev               # app on http://localhost:5173
```

Open http://localhost:5173

**Coming from an earlier milestone?** Stop the old servers, unzip into a new folder, do the same
steps, and make sure you run `npm run seed` (60 days of prep logs).

## Try waste analytics and forecasting

Log in as `owner1@tableturn.test`. The dashboard has three new pages: **Log sales**,
**Waste report** and **Forecast**. They work straight after seeding, because the seed
creates 60 days of prep logs.

## Try pre-orders and the kitchen screen

As `customer1@tableturn.test`, book a table for tomorrow, open **My bookings** and click
**Pre-order food**. Then log in as the owner of that restaurant (`owner1` is Krishna Spice House),
open **Kitchen** and pick tomorrow's date. Pick any date in the past 60 days to see the seeded history.

## Try the live queue

Log in as `owner1@tableturn.test` in a normal window and `customer2@tableturn.test` in a
**private/incognito window** (two tabs of the same window share one login).
Open **Live queue** as the owner and **My queue** as the customer. On the owner side click
**Free table** next to T1, then **Call next**. The customer's screen changes within about 5 seconds.

The seeded queue is relative to the time you seed, so run `npm run seed` again for a fresh one.

## Booking emails

By default (`EMAIL_MODE=ethereal` in `server/.env`) emails go to a free Ethereal test inbox.
After you book, look at the backend terminal for a line starting `Email preview:` and open the link.
Offline? Set `EMAIL_MODE=console` and the email is printed in the terminal instead.

## See the double-booking protection work

With the backend running, open another terminal:

```bash
cd tableturn/server
npm run demo:race         # 10 customers grab the same table at once; exactly 1 succeeds
```

## Dev accounts

Password for every account: `password123`

| Role     | Email |
|----------|-------|
| Admin    | `admin@tableturn.test` |
| Owners   | `owner1@tableturn.test` to `owner3@tableturn.test` |
| Customers| `customer1@tableturn.test` to `customer10@tableturn.test` |

`npm run seed` **deletes everything in the `tableturn` database** and re-inserts the sample data.
You can run it as often as you like. Booking dates are relative to the day you run it,
so re-seed if "today's" bookings have gone stale.

## Folder guide

```
server/src/
  index.js        starts the server
  app.js          builds the Express app (middleware + routes)
  config/         environment variables, DB connection
  models/         one Mongoose schema per collection
  validators/     Zod schemas for request bodies
  routes/         URL -> middleware -> controller
  controllers/    the logic for each endpoint
  middleware/     auth, validation, error handler, load owner's restaurant
  utils/          small helpers (JWT, AppError, time slot maths)
  services/       email, wait-time formula, queue helpers, prep summary, forecast
  jobs/           scheduled job that expires no-shows
  seed/           sample data + seed script
client/src/
  main.jsx        React entry point
  App.jsx         all routes
  api/            Axios instance
  hooks/          current user / login / logout, owner's restaurant
  components/     layout, route guards, form field, shared styles
  pages/          one file per screen (owner/ and admin/ for those roles)
```

## API so far

| Method | Path | Who | Body |
|--------|------|-----|------|
| GET  | `/api/health` | anyone | - |
| POST | `/api/auth/register` | anyone | `name, email, password, role` (customer or owner) |
| POST | `/api/auth/login` | anyone | `email, password` |
| GET  | `/api/auth/me` | logged in | - |
| GET  | `/api/auth/users` | admin only | - |

| GET  | `/api/restaurants?search=&cuisine=` | anyone | - (approved only) |
| GET  | `/api/restaurants/:id` | anyone | - (approved only) |
| GET  | `/api/restaurants/mine` | owner | - |
| POST | `/api/restaurants/mine` | owner | `name, address, city, cuisine, openingHours {open, close}, avgDiningMinutes` |
| PATCH | `/api/restaurants/mine` | owner | any of the fields above |
| GET  | `/api/restaurants/admin` | admin only | - |
| PATCH | `/api/restaurants/:id/approval` | admin only | `isApproved` |
| GET  | `/api/tables` | owner | - |
| POST | `/api/tables` | owner | `label, capacity` |
| PATCH | `/api/tables/:id` | owner | any of `label, capacity, isActive` |
| DELETE | `/api/tables/:id` | owner | - (refused if the table has bookings) |
| GET  | `/api/menu/restaurant/:restaurantId` | anyone | - (approved restaurant, available dishes) |
| GET  | `/api/menu` | owner | - |
| POST | `/api/menu` | owner | `name, price, category, isVeg` |
| PATCH | `/api/menu/:id` | owner | any of `name, price, category, isVeg, isAvailable` |
| DELETE | `/api/menu/:id` | owner | - (refused if used in orders or prep logs) |
| GET  | `/api/bookings/availability?restaurant=&date=&partySize=` | anyone | - |
| GET  | `/api/bookings/mine` | customer | - |
| GET  | `/api/bookings/:id` | customer (own) | - |
| POST | `/api/bookings` | customer | `restaurant, date, time, partySize` |
| PATCH | `/api/bookings/:id` | customer (own) | `date, time, partySize` (reschedule) |
| PATCH | `/api/bookings/:id/cancel` | customer (own) | - |
| GET  | `/api/queue/preview?restaurant=&partySize=` | anyone | - |
| POST | `/api/queue` | customer | `restaurant, partySize` |
| GET  | `/api/queue/mine` | customer | - |
| PATCH | `/api/queue/:id/leave` | customer (own) | - |
| GET  | `/api/queue/staff` | owner | - |
| POST | `/api/queue/call-next` | owner | - |
| PATCH | `/api/queue/:id/seat` | owner (own restaurant) | - |
| PATCH | `/api/queue/:id/skip` | owner (own restaurant) | - |
| PATCH | `/api/queue/:id/no-show` | owner (own restaurant) | - |
| PATCH | `/api/queue/:id/finish` | owner (own restaurant) | - |

## How the wait time is estimated

The code is in `server/src/services/waitTime.js`.

1. For each active table, work out when it is busy:
   - a seated group needs `avgDiningMinutes - minutes already seated` more (never less than 5)
   - a called group needs a full `avgDiningMinutes`
   - a booking blocks the table from its start time to its end time
2. Go through the waiting groups in the order they joined.
3. Give each group the table that is big enough and can take them soonest
   (smaller table wins a tie), then mark that table busy for one more meal.
4. The minute at which a group got its table is its estimated wait.

Example with 60-minute meals:

| Table | Seats | Seated for | Free in |
|-------|-------|-----------|---------|
| A | 2 | 45 min | 15 min |
| B | 4 | 20 min | 40 min |
| C | 4 | 35 min | 25 min |

Queue: Ravi (2), Meena (4), John (2).

- Ravi takes A in **15 min**. A is now busy until 75.
- Meena needs 4 seats, so B (40) or C (25). She takes C in **25 min**. C is now busy until 85.
- John can use any table: A at 75, B at 40, C at 85. He takes B in **40 min**.
| GET  | `/api/orders/:kind/:id` | customer (own) | - (`kind` is `booking` or `queue`) |
| PUT  | `/api/orders/:kind/:id` | customer (own) | `items: [{ menuItem, quantity }]` |
| DELETE | `/api/orders/:kind/:id` | customer (own) | - |
| PATCH | `/api/orders/:id/status` | owner (own restaurant) | `status`: `preparing` or `served` |
| GET  | `/api/prep/summary?date=YYYY-MM-DD` | owner | - |
| GET  | `/api/prep/logs?date=&slot=` | owner | - (`slot` is `lunch` or `dinner`) |
| PUT  | `/api/prep/logs` | owner | `date, slot, rows: [{ menuItem, prepared, sold }]` |
| GET  | `/api/prep/waste?days=` | owner | - (`days` is 7, 30 or 60) |
| GET  | `/api/prep/forecast?date=&slot=` | owner | - (today to 7 days ahead) |
| GET  | `/api/prep/accuracy` | owner | - |

## How the demand forecast works

The code is in `server/src/services/forecast.js`. Say we want to forecast biryani for Friday lunch.

1. **Same-weekday average.** Take the last four Fridays, newest first: 20, 16, 18, 10 sold.
   Recent weeks count more: `(4*20 + 3*16 + 2*18 + 1*10) / 10 = 17.4`
2. **Trend from moving averages.** Say biryani averaged 14 a day over the last 7 days and 12 a day
   over the last 28. It is selling a bit more than usual, so nudge by 30% of the gap: `0.3 * (14 - 12) = +0.6`
3. **Combine.** `17.4 + 0.6 = 18` portions.
4. **Suggest.** Add a 10% buffer and round up: `20` portions.
   If customers have already pre-ordered more than that, suggest the pre-ordered number.

**Accuracy** is measured with a walk-forward backtest: for each of the last 30 days, forecast it
using only earlier days, then compute MAPE, the average of `|actual - forecast| / actual`.
It is scored on total portions per meal, next to a naive "same as last week" guess.
The seeded history is synthetic and has a weekday pattern built in, so these scores show that
the method and the code work. They say nothing about accuracy at a real restaurant.

Protected endpoints need the header `Authorization: Bearer <token>`.

Every error has the same shape:

```json
{ "error": { "status": 401, "message": "Wrong email or password", "details": [] } }
```

## If something goes wrong

- **"Could not connect to MongoDB"**: MongoDB is not running. Start the MongoDB service and try again.
- **"Missing environment variable"** or **".env: not found"**: you skipped `cp .env.example .env`.
- **"Cannot reach the server" in the browser**: Terminal 1 is not running.
- **Port 5050 in use**: change `PORT` in `server/.env` and the proxy target in `client/vite.config.js`.
