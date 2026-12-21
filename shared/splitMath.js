/**
 * splitMath.js — all the money logic for Sliced lives here.
 *
 * This file is shared by the backend (which saves the result to the database)
 * and the frontend (which shows a live preview while you type).
 *
 * GOLDEN RULE: every amount is stored as an INTEGER number of paise.
 *   ₹100.50  ->  10050 paise
 * Integers never have floating-point errors (0.1 + 0.2 !== 0.3 in JS),
 * so the totals always add up exactly.
 */

// ---------- 1. Converting between rupees and paise ----------

/** "123.45" or 123.45  ->  12345 (rounded to the nearest paisa) */
export function toPaise(rupees) {
  const n = Number(rupees);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

/** 12345 -> "₹123.45"  (adds the minus sign for negatives) */
export function formatINR(paise) {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100).toLocaleString('en-IN');
  const p = String(abs % 100).padStart(2, '0');
  return `${sign}₹${rupees}.${p}`;
}

// ---------- 2. Splitting one amount between people ----------

/**
 * Split `totalPaise` between `ids` so that the parts add up EXACTLY to the total.
 *
 * Example: 10000 paise (₹100) between 3 people
 *   base      = floor(10000 / 3) = 3333
 *   remainder = 10000 - 3333*3   = 1
 *   -> the first `remainder` people get 1 extra paisa: [3334, 3333, 3333]
 *   -> 3334 + 3333 + 3333 = 10000  ✔  (no paisa lost or created)
 *
 * Returns an object: { [id]: paise }
 */
export function splitEvenly(totalPaise, ids) {
  if (!ids.length) throw new Error('Pick at least one person to split with');
  const base = Math.floor(totalPaise / ids.length);
  let remainder = totalPaise - base * ids.length;
  const shares = {};
  for (const id of ids) {
    shares[id] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return shares;
}

/** Add the shares in `b` into the running totals in `a`. */
function addInto(a, b) {
  for (const id in b) a[id] = (a[id] || 0) + b[id];
  return a;
}

// ---------- 3. Itemized restaurant bill ----------

/**
 * One item costs `pricePaise` before tax and has a GST rate `taxPercent`.
 * Its final cost = price + price * tax / 100, rounded to the nearest paisa.
 *   Thukpa: 60000 + 60000*5/100 = 63000 paise (₹630)
 */
export function itemTotal(pricePaise, taxPercent) {
  return Math.round(pricePaise * (100 + Number(taxPercent || 0)) / 100);
}

/**
 * items: [{ name, pricePaise, taxPercent, sharedBy: [ids] }]
 *
 * Each item (including ITS OWN tax) is split only among the people who ate it,
 * so a friend who only drank water never pays GST on someone else's platter.
 *
 * Returns { total, shares, breakdown } where breakdown lists every item's
 * taxed cost and per-person share — handy for showing the maths in the UI.
 */
export function splitItemized(items) {
  const shares = {};
  const breakdown = [];
  let total = 0;
  for (const item of items) {
    const cost = itemTotal(item.pricePaise, item.taxPercent);
    const itemShares = splitEvenly(cost, item.sharedBy);
    addInto(shares, itemShares);
    total += cost;
    breakdown.push({ name: item.name, cost, shares: itemShares });
  }
  return { total, shares, breakdown };
}

// ---------- 4. One function for every kind of expense ----------

/**
 * expense = {
 *   splitType: 'equal' | 'subset' | 'itemized',
 *   amountPaise,            // equal / subset
 *   participants: [ids],    // equal (everyone) / subset (some)
 *   items: [...]            // itemized
 * }
 * Returns { total, shares: { id: paise } } — shares always sum to total.
 */
export function computeShares(expense) {
  if (expense.splitType === 'itemized') {
    const { total, shares } = splitItemized(expense.items || []);
    return { total, shares };
  }
  const total = expense.amountPaise;
  return { total, shares: splitEvenly(total, expense.participants) };
}

// ---------- 5. Balances: who is up, who is down ----------

/**
 * For each friend:
 *   paid   = everything they paid for at the counter
 *   share  = what they actually consumed
 *   net    = paid - share + settlementsSent - settlementsReceived
 *     net > 0  -> the group owes them money (they "get back")
 *     net < 0  -> they owe money
 *
 * expenses: [{ paidBy, shares: [{ participant, amount }] , total }]
 * payments: [{ from, to, amount }]   (repayments already made)
 */
export function computeBalances(participants, expenses, payments = []) {
  const rows = {};
  for (const p of participants) {
    rows[p.id] = { id: p.id, name: p.name, paid: 0, share: 0, sent: 0, received: 0, net: 0 };
  }
  for (const e of expenses) {
    if (rows[e.paidBy]) rows[e.paidBy].paid += e.total;
    for (const s of e.shares) if (rows[s.participant]) rows[s.participant].share += s.amount;
  }
  for (const pay of payments) {
    if (rows[pay.from]) rows[pay.from].sent += pay.amount;
    if (rows[pay.to]) rows[pay.to].received += pay.amount;
  }
  for (const id in rows) {
    const r = rows[id];
    r.net = r.paid - r.share + r.sent - r.received;
  }
  return Object.values(rows);
}

// ---------- 6. Minimum transfers (debt simplification) ----------

/**
 * Greedy settlement: repeatedly let the person who owes the MOST pay the
 * person who is owed the MOST, as much as possible. Each step clears at least
 * one person, so n people need at most n-1 transfers.
 *
 * nets: [{ id, net }]  ->  [{ from, to, amount }]
 */
export function greedySettle(nets) {
  const creditors = nets.filter(p => p.net > 0).map(p => ({ ...p }));
  const debtors = nets.filter(p => p.net < 0).map(p => ({ ...p, net: -p.net }));
  const transfers = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.net - a.net);
    debtors.sort((a, b) => b.net - a.net);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.net, d.net);
    transfers.push({ from: d.id, to: c.id, amount });
    c.net -= amount;
    d.net -= amount;
    if (c.net === 0) creditors.shift();
    if (d.net === 0) debtors.shift();
  }
  return transfers;
}

/**
 * TRUE minimum number of transfers.
 *
 * Key idea: if we can split the people into k groups where each group's
 * balances add up to 0, each group can settle on its own with (size - 1)
 * transfers. Total = n - k. So minimising transfers = MAXIMISING the number
 * of zero-sum groups.
 *
 * Example where greedy is not optimal:
 *   A +5, B +3, C -5, D -3  -> greedy might do D->A 3, C->A 2, C->B 3 (3 transfers)
 *   but {A,C} and {B,D} are both zero-sum -> C->A 5, D->B 3 (2 transfers)
 *
 * We try every subset of people (bitmask DP). dp[mask] = the most zero-sum
 * groups we can carve out of the people in `mask`. This is 2^n work, so we
 * only use it for up to 16 people with a non-zero balance and fall back to
 * greedy beyond that (still at most n-1 transfers).
 */
export function minimumTransfers(nets) {
  const people = nets.filter(p => p.net !== 0);
  const n = people.length;
  if (n === 0) return [];
  if (n > 16) return greedySettle(people);

  const full = (1 << n) - 1;
  // sum[mask] = total balance of the people in mask
  const sum = new Array(1 << n).fill(0);
  for (let mask = 1; mask <= full; mask++) {
    const low = mask & -mask;              // lowest set bit
    const i = 31 - Math.clz32(low);        // its index
    sum[mask] = sum[mask ^ low] + people[i].net;
  }
  // dp[mask] = max number of zero-sum groups using exactly the people in mask
  const dp = new Array(1 << n).fill(0);
  for (let mask = 1; mask <= full; mask++) {
    let best = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) best = Math.max(best, dp[mask ^ (1 << i)]);
    }
    // if this whole set sums to zero, closing it off adds one more group
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }

  // Walk back through dp to recover the actual groups
  const groups = [];
  let mask = full;
  while (mask) {
    // find the smallest zero-sum sub-group g of mask such that the rest
    // still achieves dp[mask] - 1 groups
    let found = 0;
    for (let g = mask; g; g = (g - 1) & mask) {
      if (sum[g] === 0 && dp[mask ^ g] === dp[mask] - 1 && (found === 0 || bitCount(g) < bitCount(found))) {
        found = g;
      }
    }
    if (!found) found = mask; // safety net
    const group = people.filter((_, i) => found & (1 << i));
    groups.push(group);
    mask ^= found;
  }

  // settle each zero-sum group independently with greedy
  return groups.flatMap(g => greedySettle(g));
}

function bitCount(x) {
  let c = 0;
  while (x) { x &= x - 1; c++; }
  return c;
}
