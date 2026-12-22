# 3-minute demo script

## Before you start (2 minutes earlier)

- `npm run seed` in `server`, so the queue is busy and the data is fresh
- Start both apps and open http://localhost:5173
- Two windows side by side: **left** normal, logged in as `owner1@tableturn.test`; **right** incognito, logged in as `customer1@tableturn.test` (password `password123`)
- Left window on **Queue console**, right window on **Restaurants**

## The script

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | Stay on the home screens | "Restaurants lose customers to long waits and lose money by cooking food nobody orders. TableTurn handles both: a live queue and booking for customers, and a prep planner for the kitchen. It's MERN." |
| 0:20 | Right: Krishna Spice House, join the queue for 2 | "This place is full. Before I join I can see an estimated wait. It's not a guess: the server simulates which table frees up when, including upcoming bookings." |
| 0:50 | Left: point at the new group appearing | "I didn't refresh. The console polls every few seconds with React Query. For a queue that's plenty, and it's much simpler than WebSockets." |
| 1:10 | Right: book a table for tomorrow | "Bookings pick the smallest table that fits. The interesting part is two people booking the last table in the same millisecond. A check in code isn't enough, so a unique index in MongoDB decides. I have a test that fires ten at once and exactly one succeeds." |
| 1:40 | Right: add a pre-order to that booking | "Customers can pre-order." |
| 1:55 | Left: Kitchen, choose tomorrow | "And the kitchen sees it grouped by time slot: how many guests, how many plates of each dish." |
| 2:15 | Left: Waste report | "After service, staff log prepared versus sold, so the owner sees which dishes are wasted and what that costs." |
| 2:35 | Left: Forecast | "That history drives a prep suggestion. It's a weighted average of the same weekday plus a trend term, deliberately simple enough to explain. I backtest it against a naive baseline and show the error on screen. The data here is synthetic." |
| 2:55 | Stop | "Happy to open the code for any part of that." |

## If you get only 60 seconds

Show the queue join with its wait estimate, say the double-booking sentence, show the forecast page. Skip the rest.

## If something goes wrong live

- Page won't load: check both terminals are still running.
- Queue looks empty or times look odd: run `npm run seed` again. The seeded queue is relative to when you seeded.
- Deployed version is slow to answer: the free server is waking up. Talk through the architecture diagram for a minute.
