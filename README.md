# পানি · Pani

**Live: [pani-water-tracker.vercel.app](https://pani-water-tracker.vercel.app)**

A daily water tracker in Bangla and English. A man sits at a carved wooden table with a glass of water. You choose how much is in it and press **Drink**, and he picks it up and drinks while your goals fill.

![The Today screen: goals on the left, the man at his table in the middle, the controls on the right](./docs/today.jpg)

<img src="./docs/drinking.gif" alt="He reaches for the glass, lifts it, drinks, and puts it back" width="380">

## What it does

### Drink

- Pick 100, 200, 250, 300 or 500 ml, or slide to any amount. The glass on the table changes size and fills to match.
- Press **Drink**. His elbow, wrist and fingers bend as he takes the glass, the water stays level as it tips, and the goals rise with each swallow, not at the button press.
- Pressed it by mistake? **Undo**, or remove any drink from today's list.
- Log more than 1 litre within an hour and the app asks you to slow down.

### Goals

![The Goals screen in dark mode: daily goal with streak, and weekly, monthly and yearly goals](./docs/goals.jpg)

| Goal | Where the target comes from |
|---|---|
| **Daily** | Your age and weight, or your own number. One switch adds 500 ml on a hot day or after exercise. |
| **Weekly, monthly, yearly** | Your daily goal times the days in the period, or your own number in litres. Each can be switched off. |

- A period counts from the first day you logged anything, so starting in the middle of a month doesn't leave you behind.
- Each card shows what is left and roughly how much that is a day. If you have fallen behind, it tells you to keep to your daily goal, because drinking extra to catch up isn't safe.
- When a goal is met its ring turns gold and he celebrates.
- A streak counts the days in a row you met your daily goal, with the last seven days as small glasses.

### Calendar

![The Calendar screen in Bangla: December with each day filled to its share of the goal](./docs/calendar.jpg)

Every day is a small vessel filled to its share of the goal, gold when it was met. Open any day to add a drink you forgot or remove a wrong one. Below it, all 12 months at a glance.

### Reports

![A monthly report with total, average, best day and a bar for each day](./docs/report.jpg)

Day, week, month, year or any dates: total, average, days met, best streak, best day, and the hours you drink most. Save it as a **PDF** or **CSV**, or print it. The PDF works in Bangla too.

### And also

- **Reminders** counted from your last drink. They stop once the daily goal is met. **Ramadan mode** reminds only between iftar and sehri.
- **Google sign-in** to see the same data on every device, or no account at all.
- **Works offline** and installs like an app.
- **Bangla and English**, **light and dark**, phone and computer.
- Works with a keyboard and a screen reader, and stays still if your device is set to reduce motion.

<img src="./docs/phone.jpg" alt="Today, Goals and Calendar on a phone" width="760">

## Built with

| Part | Tools |
|---|---|
| App | React 19, TypeScript, Vite |
| 3D | Three.js. The man, table, chair and glass are made in code, with no model files. |
| Sign-in and data | Firebase Authentication, Cloud Firestore |
| Hosting and push reminders | Vercel, GitHub Actions |
| Tests | Vitest |

---

## 1. Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
git clone https://github.com/awadhehossain/Drinking_Water_Tracker.git
cd Drinking_Water_Tracker
npm install
npm run dev
```

Open http://localhost:5173. Without Firebase keys, everything works except sign-in, and data stays in that browser.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code for common mistakes |
| `npm run build` | Checks types and builds into `dist/` |
| `npm run preview` | Serves the build, including offline mode |

## 2. Firebase: Google sign-in and database

The free Spark plan is enough. Firebase moves its menus sometimes; use the console's search box if a name differs.

1. Open <https://console.firebase.google.com> and create a project.
2. **Authentication → Sign-in method → Google:** turn it on, choose a support email, save.
3. **Firestore Database → Create database:** choose `asia-south1` (Mumbai) if your users are in Bangladesh, and **production mode**. The location can't be changed later.
4. **Firestore → Rules:** replace everything with the contents of [`firestore.rules`](./firestore.rules) and click **Publish**. Without this step the app can't save anything.
5. **Project settings → General → Your apps → `</>`:** register a web app and keep the six config values.

To use sign-in on your own computer, copy `.env.example` to `.env.local` and fill in the six `VITE_FIREBASE_` values.

## 3. Vercel: put it online

1. On <https://vercel.com>, choose **Add New → Project** and import this repository.
2. Under **Environment Variables**, add the six `VITE_FIREBASE_` values.
3. Click **Deploy**.
4. In Firebase, open **Authentication → Settings → Authorized domains** and add your `something.vercel.app` address. Without this, Google sign-in fails on the live site.

After changing any variable on Vercel, redeploy.

## 4. Reminders when the app is closed (optional)

Without this step, reminders work while the app is open.

1. Make a pair of push keys:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. In Firebase, open **Project settings → Service accounts → Generate new private key**. A JSON file downloads. **Keep it secret and never put it in this repository.**
3. On Vercel, add:

   | Name | Value |
   |---|---|
   | `VITE_VAPID_PUBLIC_KEY` | the public key |
   | `VAPID_PRIVATE_KEY` | the private key |
   | `VAPID_SUBJECT` | `mailto:` and your email address |
   | `CRON_SECRET` | any long random text |
   | `FIREBASE_SERVICE_ACCOUNT` | the whole content of the JSON file |

4. Redeploy.
5. On GitHub, open **Settings → Secrets and variables → Actions** and add two secrets: `APP_URL` (your live address) and `CRON_SECRET` (the same text as on Vercel).
6. Open the **Actions** tab, choose **Send water reminders** and click **Run workflow** to test it. The log should show something like `{"due":0,"sent":0,"failed":0}`.

After that it runs about every 15 minutes. GitHub sometimes starts it late, and it pauses the schedule if the repository has no activity for 60 days; the Actions tab has a button to turn it back on.

On iPhone, reminders need iOS 16.4 or newer and the app added to the Home Screen.

---

## How it is organised

```
src/
  scene/
    DrinkEngine.ts   plays one drink from reach to put-down, and draws each frame
    person.ts        head, face, clothes, legs
    arm.ts           shoulder to fingertips: where the elbow goes and how the skin folds
    furniture.ts     the carved table and chair
    glass.ts         the glass and the water, which stays level as it tips
    textures.ts      wood grain, carving, embroidery and check cloth, all painted in code
  components/        screens: Today, Goals, Calendar, Reports, Settings, front page
  hooks/             sign-in, live data, reminders
  lib/               goals, statistics, reports, storage, and the text in both languages
  tests/             tests for goals, dates, streaks, reports and reminders
shared/              reminder timing, used by the app and the server
api/                 the reminder sender on Vercel
firestore.rules      who can read and write what
```

### Data in Firestore

```
users/{uid}               age, weight, daily goal, week, month and year goals, reminder settings
users/{uid}/years/2026    days: { "1226": { g: 2100, e: { id: 5400250 } } }
reminders/{uid}           when the next reminder is due, and where to send it
```

`g` is the goal that applied that day, so changing your goal never rewrites the past. Each drink is one number: minutes after midnight × 10,000 + ml, so `5400250` is 250 ml at 9:00. The rules let each person read and write only their own data.

### How the daily goal is suggested

| Age | Formula | Kept between |
|---|---|---|
| 4 to 8 | 60 ml per kg | 1.1 and 1.4 L |
| 9 to 13 | 45 ml per kg | 1.4 and 1.8 L |
| 14 and over | 30 ml per kg | 1.5 and 3 L |

The ranges sit around the [EFSA reference intakes for drinks](https://bda.uk.com/foodfacts/fluid_water_drinks). It is an estimate for healthy people, not medical advice: anyone whose doctor has limited or set their fluids should enter that amount as their own goal. The one-hour warning is there because [NIOSH advises against more than 1.4 litres an hour](https://stacks.cdc.gov/view/cdc/45851/cdc_45851_DS1.pdf).

The facts on the front page come from the [CDC](https://www.cdc.gov/healthy-weight-growth/water-healthy-drinks/) and the [Harvard T.H. Chan School of Public Health](https://nutritionsource.hsph.harvard.edu/water/).
