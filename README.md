# Ravenkeep

A private, all-in-one everyday assistant for Android: budget from payday to payday, bills and subscriptions, savings goals, a shared calendar, tasks, birthdays, goals, a wishlist and (Pro) fitness tracking.

There is no account and no server. Everything is stored on the phone.

## Features

- **Budget by pay period** — monthly, twice a month, every two weeks, weekly or irregular pay. Each paycheck is split into Needs / Wants / Savings (50/30/20 by default, fully adjustable).
- **Safe to spend** — how much of the Wants budget is left for today and this week.
- **Bills & subscriptions** — monthly, yearly or weekly, reserved in the budget before they are due.
- **Recurring income & expenses** — added automatically on their dates.
- **Savings goals, debts with payoff dates, no-spend days and challenges.**
- **Accounts, bank statement import and receipt photos** (Pro).
- **Calendar** — spending, income, bills, paydays, birthdays, tasks and workouts on one calendar.
- **Tasks, habits with streaks, shopping list, birthdays, goals, wishlist** — each can be turned on or off.
- **Fitness (Pro)** — workouts, body weight and strength progress, with `.csv` / `.txt` import from most workout apps (Hevy, Strong, FitNotes and similar).
- **11 languages and 7 currencies**, chosen separately.
- **App lock** (PIN and fingerprint / face), **light / dark theme**, **four text sizes**, **backup and restore to a file**.

See [docs/FREE_VS_PRO.md](docs/FREE_VS_PRO.md) for the free / Pro split and [docs/ROADMAP.md](docs/ROADMAP.md) for what is planned.

## Running locally

No build step and no dependencies — plain HTML, CSS and JavaScript.

```sh
python3 -m http.server 8080
# open http://localhost:8080
```

Add `?date=2026-12-21` to the address to see the app as if it were another day (useful for testing).

## Project structure

```
index.html              app entry point
manifest.webmanifest    install info, icons, home-screen shortcut
sw.js                   offline cache and updates
css/app.css             all styles (light + dark)
icons/                  app icons
js/core/                utilities, translations engine, storage, shared UI
js/lang/                one file per language
js/features/            one file per feature (budget, money, accounts, recurring, debts, habits, shopping, …)
js/app.js               navigation, Today screen and start-up
docs/                   product and process notes
```

## Releasing an update

1. Bump `APP_VERSION` in `js/app.js` and `VERSION` in `sw.js`.
2. If the saved data format changed, add a step to `migrate()` in `js/core/store.js` — updates must never lose user data.
3. Merge to `main` through a release pull request (see [docs/BRANCHING.md](docs/BRANCHING.md)).

## Translations

Every visible text lives in `js/lang/<code>.js`. English (`en.js`) is the reference; other languages fall back to English for any missing key. Placeholders like `{amount}` must be kept as they are.

## License

Copyright © 2026 Ravenkeep. All rights reserved.
