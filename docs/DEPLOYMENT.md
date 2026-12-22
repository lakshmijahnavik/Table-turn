# Deploying TableTurn

Database on **MongoDB Atlas**, API on **Render**, React app on **Vercel** (Netlify steps at the end). Do the parts in this order, because each one needs a value from the one before.

> These steps were written from the providers' documentation and checked against the code, but I have not run them on real accounts. Dashboards change their wording; if a button has moved, the setting itself is what matters.

```
browser ──> Vercel (React files)
               │  /api/* is forwarded
               ▼
            Render (Express API) ──> MongoDB Atlas
```

Because Vercel forwards `/api/*` to Render, the browser only ever talks to one address. That is why the app needs no CORS setup, exactly like the Vite proxy on your laptop.

## 0. Put the code on GitHub

```bash
cd tableturn
git init
git add .
git status        # make sure NO .env file and NO node_modules is listed
git commit -m "TableTurn"
# create an empty repo on github.com, then:
git branch -M main
git remote add origin https://github.com/YOUR-NAME/tableturn.git
git push -u origin main
```

## 1. MongoDB Atlas

1. Create an account and a **Free** cluster.
2. **Database Access**: add a user with a long password (letters and numbers only saves you from URL-encoding it).
3. **Network Access**: add `0.0.0.0/0`. Render's free plan has no single fixed IP for you to allow. This means the database password is your only lock, so make it long.
4. **Connect > Drivers**: copy the connection string and put the database name `tableturn` before the `?`:

```
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/tableturn?retryWrites=true&w=majority
```

## 2. Load the demo data (once, from your laptop)

The seed **deletes everything** in the database it points at, so it refuses to touch a remote one unless you say so twice. Only do this on a new, empty database. Pick your own password for the demo accounts.

macOS / Linux:

```bash
cd server
MONGO_URI='your-atlas-string' ALLOW_REMOTE_SEED=yes SEED_PASSWORD='pick-something-else' npm run seed
```

Windows PowerShell:

```powershell
cd server
$env:MONGO_URI='your-atlas-string'; $env:ALLOW_REMOTE_SEED='yes'; $env:SEED_PASSWORD='pick-something-else'
npm run seed
# then close this window, so later commands don't point at Atlas
```

(Variables set in the terminal win over the ones in `server/.env`. You still need a `server/.env` to exist.)

## 3. API on Render

**New > Web Service**, connect the GitHub repo, then:

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

Environment variables:

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `MONGO_URI` | your Atlas string |
| `JWT_SECRET` | output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `TRUST_PROXY` | `1` (see the note below) |
| `EMAIL_MODE` | `console` |
| `UTC_OFFSET` | `+05:30` |

Do not set `PORT`; Render sets it. When the deploy is green, open `https://YOUR-API-NAME.onrender.com/api/health`. You should see `{"ok":true}`.

Things to know:

- **Email.** Render's free web services block the usual SMTP ports (25, 465, 587), so use `EMAIL_MODE=console`; booking emails will appear in the Render logs.
- **Sleeping.** A free service stops after 15 minutes without traffic and takes about a minute to wake. Open the site a couple of minutes before an interview. The no-show job does not run while the service is asleep; it catches up after it wakes.
- **Rate limits are per IP.** Behind Vercel and Render, the IP the app sees may belong to a proxy, which makes visitors share one limit. That is fine for a demo. For real traffic, check what `req.ip` is in production and set `TRUST_PROXY` to the real number of proxies. Don't just pick a big number: that lets a visitor fake their IP.

## 4. React app on Vercel

1. In `client/vercel.json`, replace `YOUR-API-NAME` with your Render service name. Commit and push.
2. Vercel: **Add New > Project**, import the repo, set **Root Directory** to `client`. It detects Vite (build `npm run build`, output `dist`). No environment variables are needed.
3. Deploy.

The second rule in `vercel.json` sends every other path to `index.html`, so refreshing on `/bookings` works (React Router needs this).

## 5. Check it

- [ ] Home page loads and lists three restaurants
- [ ] Log in as `customer1@tableturn.test` with your `SEED_PASSWORD`
- [ ] Book a table; the email text appears in the Render logs
- [ ] Refresh on `/bookings`; you don't get a 404
- [ ] Log in as `owner1@tableturn.test`; the waste report draws its charts

## If something breaks

| What you see | Usual cause |
| --- | --- |
| Render log: `Could not connect to MongoDB` | Wrong password in the string, or `0.0.0.0/0` not added |
| Render log: `Refusing to start in production` | `JWT_SECRET` is short or still the placeholder |
| Pages load but every list errors | `YOUR-API-NAME` not replaced in `vercel.json`, or the API is still waking up |
| 404 when refreshing a page | Root Directory is not `client`, so `vercel.json` was not used |
| "Today" is off by hours | `UTC_OFFSET` is missing or wrong |

## Netlify instead of Vercel

Base directory `client`, build command `npm run build`, publish directory `client/dist`. Netlify does not read `vercel.json`; create `client/public/_redirects` with these two lines, in this order:

```
/api/*  https://YOUR-API-NAME.onrender.com/api/:splat  200
/*      /index.html                                    200
```
