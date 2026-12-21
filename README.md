# Sliced

A trip expense splitter. You log who paid for what, and it tells everyone what they owe and the fewest payments to settle up.

Live: https://sliced-eg5f.onrender.com
Code: https://github.com/Dharsh742/sliced

I made this for the CodeChef VIT Chennai web dev recruitment task ("The Arunachal Trip").
This was a tricky project to make. I had worked on the intro using html and carefully calculated the logic and solved numerous loopholes. Overall, this is a helpful website that works both on mobile and desktop. 

If you just want to see it work, click "Try the Arunachal demo trip" on the home page. It loads the example from the task PDF. The dashboard should end up at Aarav +₹88, Bhavya +₹288, Charan +₹498, Diya −₹874, and it settles in 3 payments.

## What it does

The required parts:

- Make a trip and add any number of friends.
- Split an expense equally between everyone, or only between some people.
- See the full history of expenses and repayments, and edit or delete them.
- A dashboard with total spent, what each person paid, their actual share, and whether they owe or get money back.
- It works on a phone. On small screens the balance table turns into cards.
- Express API with MongoDB behind it.

The bonus parts (I did all five):

- React frontend (Vite + React Router).
- Minimum number of payments to settle, worked out exactly rather than with the usual greedy trick. More on that below.
- Itemized restaurant bills. Each dish has its own price, its own GST %, and the people who ate it.
- Paisa-exact math. Nothing gets lost to rounding.
- Settlement tracker. You can mark a payment as done (or partly done), and there's a UPI link and QR code for the exact amount.

Other stuff I added: an opening animation where a receipt gets sliced into everyone's shares (GSAP), share links, and unit tests for the math.

The receipt idea was fun to implement and makes the app more lively.

## How the money math works

All of it is in `shared/splitMath.js`. The server and the browser use the same file, so the preview you see while typing matches what gets saved.

**Leftover paise.** When an amount doesn't divide evenly, everyone gets the rounded-down share and the leftover paise go one each to the first few people. ₹100 split 3 ways is 10000 paise, so the shares are 3334, 3333 and 3333. That adds back to exactly 10000.

**GST per item.** For each dish, the price including that dish's GST is split only among the people who ate it. So if one person orders the expensive platter with 18% GST, they pay that tax, not the whole table. From the demo: the Bomdila dinner comes to ₹212 each for three people and ₹474 for Diya, ₹1,110 in total.

**Balances.** For each person: what they paid, minus their share, plus repayments they sent, minus repayments they got. Everyone's balances always add up to zero.

**Fewest payments.** The simple way is greedy: the person who owes the most pays the person owed the most, and you repeat. That's never more than n − 1 payments, but it isn't always the fewest. If you can split people into groups whose balances cancel out on their own, each group needs one payment fewer. So the real goal is to find as many of those groups as possible. I do that with a bitmask DP over subsets, then run greedy inside each group.

Example where greedy loses: A +5, B +3, C −5, D −3. Greedy can take 3 payments. Pairing A with C and B with D takes 2. The DP is exponential, so above 16 people with non-zero balances it falls back to greedy.

## Private trips

There's no login. The first time you open the site, your browser makes a random ID and saves it. Every request sends that ID, and the server only returns trips that list it. If you open someone else's trip link, you get "not found", the same as a trip that doesn't exist. That way nobody can tell whether a trip ID is real.

To let friends in, press "Share trip". It gives you a link with a secret code, and anyone who opens it gets added to the trip. The person who made the trip can delete it. Everyone else can only leave.

Limits, honestly:

- This isn't real security. The ID sits in the browser, so anyone who copies it can see your trips.
- If you clear your browser data or switch browsers, your trips are gone from that list. You'd need a share link to get back in.
- Trips made before I added this have no owner, so they're hidden.

## Stack

- React 18, Vite, React Router, GSAP, qrcode.react
- Node.js and Express
- MongoDB Atlas with Mongoose
- Hosted on Render as one service. Express serves the built React app.

## Running it locally (Windows)

You need Node 18 or newer and a MongoDB connection string (a free Atlas cluster works).

1. Clone the repo and open the folder in VS Code.
2. Make a file called `.env` inside `server` with this line, using your own connection string:
   ```
   MONGODB_URI=mongodb+srv://...
   ```
3. In a terminal in the project folder, run `npm run install-all`.
4. Run `npm run dev:server` in one terminal. The API runs on http://localhost:5000.
5. Run `npm run dev:client` in a second terminal, then open http://localhost:5173.
6. `npm test` runs the math and privacy tests.

Deploy notes are in `DEPLOY.md`.

## What I would do next

- Real accounts (Google sign-in or an email link), so your trips follow you across devices.
- Multiple currencies for trips abroad.
- Splitting by percentages or shares, not just equal or itemized.
- Letting two people edit at the same time without one overwriting the other.
# Sliced

A trip expense splitter. You log who paid for what, and it tells everyone what they owe and the fewest payments to settle up.

Live: https://sliced-eg5f.onrender.com
Code: https://github.com/Dharsh742/sliced

I made this for the CodeChef VIT Chennai web dev recruitment task ("The Arunachal Trip").
This was a tricky project to make. I had worked on the intro using html and carefully calculated the logic and solved numerous loopholes. Overall, this is a helpful website that works both on mobile and desktop. 

If you just want to see it work, click "Try the Arunachal demo trip" on the home page. It loads the example from the task PDF. The dashboard should end up at Aarav +₹88, Bhavya +₹288, Charan +₹498, Diya −₹874, and it settles in 3 payments.

## What it does

The required parts:

- Make a trip and add any number of friends.
- Split an expense equally between everyone, or only between some people.
- See the full history of expenses and repayments, and edit or delete them.
- A dashboard with total spent, what each person paid, their actual share, and whether they owe or get money back.
- It works on a phone. On small screens the balance table turns into cards.
- Express API with MongoDB behind it.

The bonus parts (I did all five):

- React frontend (Vite + React Router).
- Minimum number of payments to settle, worked out exactly rather than with the usual greedy trick. More on that below.
- Itemized restaurant bills. Each dish has its own price, its own GST %, and the people who ate it.
- Paisa-exact math. Nothing gets lost to rounding.
- Settlement tracker. You can mark a payment as done (or partly done), and there's a UPI link and QR code for the exact amount.

Other stuff I added: an opening animation where a receipt gets sliced into everyone's shares (GSAP), share links, and unit tests for the math.

The receipt idea was fun to implement and makes the app more lively.

## How the money math works

All of it is in `shared/splitMath.js`. The server and the browser use the same file, so the preview you see while typing matches what gets saved.

**Leftover paise.** When an amount doesn't divide evenly, everyone gets the rounded-down share and the leftover paise go one each to the first few people. ₹100 split 3 ways is 10000 paise, so the shares are 3334, 3333 and 3333. That adds back to exactly 10000.

**GST per item.** For each dish, the price including that dish's GST is split only among the people who ate it. So if one person orders the expensive platter with 18% GST, they pay that tax, not the whole table. From the demo: the Bomdila dinner comes to ₹212 each for three people and ₹474 for Diya, ₹1,110 in total.

**Balances.** For each person: what they paid, minus their share, plus repayments they sent, minus repayments they got. Everyone's balances always add up to zero.

**Fewest payments.** The simple way is greedy: the person who owes the most pays the person owed the most, and you repeat. That's never more than n − 1 payments, but it isn't always the fewest. If you can split people into groups whose balances cancel out on their own, each group needs one payment fewer. So the real goal is to find as many of those groups as possible. I do that with a bitmask DP over subsets, then run greedy inside each group.

Example where greedy loses: A +5, B +3, C −5, D −3. Greedy can take 3 payments. Pairing A with C and B with D takes 2. The DP is exponential, so above 16 people with non-zero balances it falls back to greedy.

## Private trips

There's no login. The first time you open the site, your browser makes a random ID and saves it. Every request sends that ID, and the server only returns trips that list it. If you open someone else's trip link, you get "not found", the same as a trip that doesn't exist. That way nobody can tell whether a trip ID is real.

To let friends in, press "Share trip". It gives you a link with a secret code, and anyone who opens it gets added to the trip. The person who made the trip can delete it. Everyone else can only leave.

Limits, honestly:

- This isn't real security. The ID sits in the browser, so anyone who copies it can see your trips.
- If you clear your browser data or switch browsers, your trips are gone from that list. You'd need a share link to get back in.
- Trips made before I added this have no owner, so they're hidden.

## Stack

- React 18, Vite, React Router, GSAP, qrcode.react
- Node.js and Express
- MongoDB Atlas with Mongoose
- Hosted on Render as one service. Express serves the built React app.

## Running it locally (Windows)

You need Node 18 or newer and a MongoDB connection string (a free Atlas cluster works).

1. Clone the repo and open the folder in VS Code.
2. Make a file called `.env` inside `server` with this line, using your own connection string:
   ```
   MONGODB_URI=mongodb+srv://...
   ```
3. In a terminal in the project folder, run `npm run install-all`.
4. Run `npm run dev:server` in one terminal. The API runs on http://localhost:5000.
5. Run `npm run dev:client` in a second terminal, then open http://localhost:5173.
6. `npm test` runs the math and privacy tests.

Deploy notes are in `DEPLOY.md`.

## What I would do next

- Real accounts (Google sign-in or an email link), so your trips follow you across devices.
- Multiple currencies for trips abroad.
- Splitting by percentages or shares, not just equal or itemized.
- Letting two people edit at the same time without one overwriting the other.
