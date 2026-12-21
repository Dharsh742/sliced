# 🍕 Sliced: split trips, not friendships

A full-stack trip expense splitter built for the **CodeChef VIT Chennai Web Dev recruitment task** (*The Arunachal Trip*).
One friend pays at each stop; Sliced works out everyone's exact share (to the paisa) and the **fewest payments** needed to settle the whole trip.

**Live demo:** `<your Render link here>` · **Video:** `<your video link here>`

> Tip for reviewers: on the home page click **"Try the Arunachal demo trip"**. It loads the exact example from the task PDF, and the dashboard shows Aarav +₹88, Bhavya +₹288, Charan +₹498, Diya −₹874, settled in 3 payments.

---

## Features

### Core requirements
| Requirement | Where |
|---|---|
| Trip setup with any number of friends | Home page form, **Friends** tab (add / rename / UPI ID / remove) |
| Equal split | Expense form → *Everyone equally* |
| Subset split | Expense form → *Only some friends* |
| Backend API + database | Express REST API + MongoDB (Mongoose), see below |
| Past logs / transaction history | **Expenses** tab → *Trip log* (expenses + repayments, expandable, editable) |
| Balance dashboard | **Dashboard** tab: total spend, paid, actual share, net, gets back / owes |
| Responsive UI | Works on phone and laptop; the balance table turns into cards on small screens |

### Bonus challenges (all five done)
- **React**: Vite + React 18 + React Router, small components with one job each.
- **Minimum transfers**: an *exact* optimiser (not just greedy), explained below.
- **Itemized restaurant bill**: each dish has its own price, GST % and the people who ate it. Tax is paid only by those who ate that dish.
- **Exact paisa math**: all money is stored as integer paise; splits never lose or create ₹0.01.
- **Settlement tracker + UPI**: "Mark paid", partial repayments, plus a UPI deep link and QR code for the exact amount owed.

### Extras
- Cinematic **"SLICED" opening animation** in pure HTML/CSS (the word gets sliced by a blade of light). Skippable, plays once per session, replay from the header, and respects *reduced motion*.
- **Live split preview** while typing an expense, using the *same* maths file as the server.
- "Payments to settle: 3 *instead of 8 bill-by-bill*" stat, showing how much the optimiser saves.
- Unit tests for the maths, including the full worked example from the PDF.

---

## Tech stack
- **Frontend:** React 18, Vite, React Router, `qrcode.react`
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas via Mongoose
- **Hosting:** Render (one web service serves both the API and the built React app)

## Project structure
```
sliced/
├── shared/splitMath.js      ← ALL the money logic (used by server AND client)
├── server/
│   ├── index.js             ← Express app, MongoDB connection, serves client/dist in production
│   ├── models/Trip.js       ← Mongoose schema
│   ├── routes/trips.js      ← REST API + validation
│   └── tests/splitMath.test.js
└── client/
    └── src/
        ├── pages/           ← Home (trip list / create), TripPage (tabs)
        ├── components/      ← Intro, Dashboard, ExpenseForm, History, Settlement, Friends, Avatar
        └── lib/             ← api.js (fetch wrapper), money.js, constants.js
```

---

## Database schema
One **`trips`** collection. Friends, expenses and repayments are *embedded* in the trip document, because they are always read together and never shared between trips. Loading a trip is one query.

```js
Trip {
  _id, name, destination, createdAt, updatedAt,
  participants: [{ _id, name, upiId }],
  expenses: [{
    _id, title, category, date,
    paidBy:      ObjectId,                 // a participant _id
    splitType:   'equal' | 'subset' | 'itemized',
    total:       Number,                   // paise
    participants:[ObjectId],               // who shares it (equal/subset)
    items: [{ name, pricePaise, taxPercent, sharedBy: [ObjectId] }],   // itemized only
    shares: [{ participant: ObjectId, amount: Number /* paise */ }]    // computed by the server
  }],
  payments: [{ _id, from, to, amount /* paise */, note, date }]       // repayments
}
```
`shares` is calculated **on the server** when the expense is saved, so the client can never send wrong numbers. The shares of an expense always add up exactly to its `total`.

## API
All responses that change a trip return the full updated trip plus a `summary` (`totalSpent`, `balances`, `settlement`).

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/trips` | List trips |
| POST | `/api/trips` | Create trip `{ name, destination, participants:[{name, upiId}] }` |
| POST | `/api/trips/demo` | Create the Arunachal example trip |
| GET | `/api/trips/:id` | Trip + balances + settlement plan |
| PATCH / DELETE | `/api/trips/:id` | Rename / delete trip |
| POST | `/api/trips/:id/participants` | Add friend |
| PATCH / DELETE | `/api/trips/:id/participants/:pid` | Edit UPI / remove friend (only if unused) |
| POST | `/api/trips/:id/expenses` | Add expense (amounts in rupees, converted to paise) |
| PUT / DELETE | `/api/trips/:id/expenses/:eid` | Edit / delete expense |
| POST | `/api/trips/:id/payments` | Record a (partial) repayment `{ from, to, amount, note }` |
| DELETE | `/api/trips/:id/payments/:payid` | Undo a repayment |

---

## The splitting formula

Everything lives in [`shared/splitMath.js`](shared/splitMath.js).

### 1. Paise, not rupees
`₹100.50` is stored as `10050`. JavaScript decimals are inexact (`0.1 + 0.2 = 0.30000000000000004`), integers are exact.

### 2. Equal / subset split with no lost paisa
```
base      = floor(total / n)
remainder = total − base × n        (always < n)
the first `remainder` people pay base + 1, the rest pay base
```
₹100 ÷ 3 → 10000 paise → `3334, 3333, 3333` → adds back to exactly 10000.

### 3. Itemized bill with proportional GST
For each item: `itemCost = round(price × (100 + GST%) / 100)`, then split `itemCost` equally (as above) among only the people who ate it. A person's share is the sum over their items.
So GST is charged in proportion to what each person actually ate, never divided blindly by n.

Bomdila example: Thukpa 600 + 5% = 630 ÷ 3 = 210 each, Platter 400 + 18% = 472 → Diya, Water 8 ÷ 4 = 2 each
→ Aarav/Bhavya/Charan **₹212**, Diya **₹474**, total **₹1,110** ✔

### 4. Net balance
```
net = paid − share + repaymentsSent − repaymentsReceived
net > 0 → gets money back      net < 0 → owes money      Σ net = 0 always
```

### 5. Minimum number of transfers
- **Greedy (simple):** the biggest debtor pays the biggest creditor as much as possible; repeat. Each step zeroes at least one person, so at most n − 1 payments.
- **Exact (what Sliced uses):** if the friends can be split into *k* groups whose nets each add up to 0, every group settles internally with *size − 1* payments, so total = **n − k**. Fewest payments = **most zero-sum groups**.
  We find that with a bitmask DP over subsets (`dp[mask]` = most zero-sum groups inside `mask`), recover the groups, then run greedy inside each one.
  Example where greedy loses: A +5, B +3, C −5, D −3. Greedy can take 3 payments; exact finds {A,C}, {B,D} → **2**.
  The DP is O(2ⁿ·n), so it runs for up to 16 people with a non-zero balance; beyond that it falls back to greedy (still ≤ n − 1).

Worked example from the PDF: nets +88, +288, +498, −874 → **Diya pays Aarav ₹88, Bhavya ₹288, Charan ₹498** (3 payments instead of 8 bill-by-bill).

---

## Edge cases handled
- Odd splits (₹100 ÷ 3, ₹1 ÷ 7): leftover paise are assigned so the total is always exact (tested over hundreds of combinations).
- Floating-point input like `0.1 + 0.2` is rounded to whole paise once, at the API boundary.
- Payer who isn't part of the split (e.g. paid for others only): handled naturally, their share is 0.
- Expense with nobody selected, ₹0 / negative amounts, unknown friend IDs, item with no eaters, tax outside 0–100%: rejected with a clear 400 error.
- Duplicate friend names in a trip are blocked (case-insensitive).
- A friend who appears in any expense or payment can't be removed (it would break the balances).
- Partial repayments can't exceed what's owed in the UI; repayments can be undone.
- Editing an expense recomputes its shares on the server.
- Everyone already settled → a "🎉 all settled" state instead of an empty list.

## Running locally
Requirements: Node 18+, a MongoDB connection string (free MongoDB Atlas cluster, or local MongoDB).
```bash
npm run install-all                 # installs server + client packages
cp server/.env.example server/.env  # then paste your MONGODB_URI into server/.env
npm run dev:server                  # terminal 1 → API on http://localhost:5000
npm run dev:client                  # terminal 2 → app on http://localhost:5173
npm test                            # maths unit tests
```

## Deploying (Render + MongoDB Atlas)
See [`DEPLOY.md`](DEPLOY.md). In short: one Render **Web Service**, build command `npm run build`, start command `npm start`, environment variable `MONGODB_URI`.
