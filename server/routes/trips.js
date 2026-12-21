import { Router } from 'express';
import mongoose from 'mongoose';
import Trip from '../models/Trip.js';
import { requireOwner, newShareCode, canAccess } from '../utils/owner.js';
import {
  toPaise,
  computeShares,
  computeBalances,
  minimumTransfers,
  greedySettle,
} from '../../shared/splitMath.js';

const router = Router();

// Every trip route needs the caller's device ID (X-Owner-Id header)
router.use(requireOwner);

// Small helper so async route errors reach the error handler in index.js
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);

// Throw this to send a 400/404 with a friendly message
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Load a trip the caller is allowed to see. A trip that exists but belongs
 * to another device gets the same 404 as a missing one, so nobody can probe
 * for other people's trip IDs.
 */
async function findTrip(req) {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw httpError(404, 'Trip not found');
  const trip = await Trip.findById(id);
  if (!canAccess(trip, req.ownerId)) throw httpError(404, 'Trip not found');
  return trip;
}

/** Turn a trip document into JSON + the calculated dashboard numbers. */
function withSummary(trip, ownerId) {
  const { ownerIds, createdBy, ...t } = trip.toObject(); // never send other devices' IDs to the browser
  t.isCreator = createdBy === ownerId;
  const participants = t.participants.map(p => ({ id: String(p._id), name: p.name }));
  const expenses = t.expenses.map(e => ({
    paidBy: String(e.paidBy),
    total: e.total,
    shares: e.shares.map(s => ({ participant: String(s.participant), amount: s.amount })),
  }));
  const payments = t.payments.map(p => ({ from: String(p.from), to: String(p.to), amount: p.amount }));

  const balances = computeBalances(participants, expenses, payments);
  const nets = balances.map(b => ({ id: b.id, net: b.net }));
  return {
    ...t,
    summary: {
      totalSpent: expenses.reduce((s, e) => s + e.total, 0),
      balances,
      settlement: minimumTransfers(nets), // optimal (fewest transfers)
      naiveTransferCount: countNaiveTransfers(expenses), // for the "you saved X transfers" stat
      greedyTransferCount: greedySettle(nets).length,
    },
  };
}

/** How many payments there would be if everyone paid back every bill separately. */
function countNaiveTransfers(expenses) {
  const pairs = new Set();
  for (const e of expenses) {
    for (const s of e.shares) {
      if (s.participant !== e.paidBy && s.amount > 0) pairs.add(`${s.participant}->${e.paidBy}`);
    }
  }
  return pairs.size;
}

/**
 * Validate the request body for an expense and compute its shares.
 * Amounts arrive in RUPEES from the client and are converted to paise here.
 */
function buildExpense(trip, body) {
  const ids = new Set(trip.participants.map(p => String(p._id)));
  const { title, category, paidBy, splitType, date } = body;

  if (!title || !String(title).trim()) throw httpError(400, 'Give the expense a name');
  if (!ids.has(String(paidBy))) throw httpError(400, 'Choose who paid');
  if (!['equal', 'subset', 'itemized'].includes(splitType)) throw httpError(400, 'Unknown split type');

  const expense = { title, category: category || 'other', paidBy, splitType, date: date || Date.now() };

  if (splitType === 'itemized') {
    const items = (body.items || []).map(it => ({
      name: String(it.name || '').trim() || 'Item',
      pricePaise: toPaise(it.price),
      taxPercent: Number(it.taxPercent) || 0,
      sharedBy: (it.sharedBy || []).map(String),
    }));
    if (!items.length) throw httpError(400, 'Add at least one item');
    for (const it of items) {
      if (it.pricePaise <= 0) throw httpError(400, `"${it.name}" needs a price above ₹0`);
      if (it.taxPercent < 0 || it.taxPercent > 100) throw httpError(400, `"${it.name}" has an invalid tax %`);
      if (!it.sharedBy.length) throw httpError(400, `Pick who shared "${it.name}"`);
      if (it.sharedBy.some(id => !ids.has(id))) throw httpError(400, 'Unknown friend on an item');
    }
    expense.items = items;
    expense.participants = [...new Set(items.flatMap(it => it.sharedBy))];
  } else {
    // 'equal' = everyone on the trip, 'subset' = only the ticked friends
    const participants = splitType === 'equal' ? [...ids] : (body.participants || []).map(String);
    if (!participants.length) throw httpError(400, 'Pick at least one friend to split with');
    if (participants.some(id => !ids.has(id))) throw httpError(400, 'Unknown friend in split');
    const amountPaise = toPaise(body.amount);
    if (amountPaise <= 0) throw httpError(400, 'Amount must be more than ₹0');
    expense.participants = participants;
    expense.amountPaise = amountPaise;
  }

  // The maths: exact paise shares that always add up to the total
  const { total, shares } = computeShares(expense);
  expense.total = total;
  expense.shares = Object.entries(shares).map(([participant, amount]) => ({ participant, amount }));
  delete expense.amountPaise;
  return expense;
}

// ---------------- Trips ----------------

// GET /api/trips -> list of trips (light summary for the home page)
router.get('/', wrap(async (req, res) => {
  const trips = await Trip.find({ ownerIds: req.ownerId }).sort({ updatedAt: -1 }).lean();
  res.json(trips.map(t => ({
    _id: t._id,
    name: t.name,
    destination: t.destination,
    participantCount: t.participants.length,
    expenseCount: t.expenses.length,
    totalSpent: t.expenses.reduce((s, e) => s + e.total, 0),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  })));
}));

// POST /api/trips  { name, destination, participants: [{ name, upiId }] }
router.post('/', wrap(async (req, res) => {
  const { name, destination, participants = [] } = req.body;
  if (!name || !String(name).trim()) throw httpError(400, 'Trip name is required');
  const cleaned = participants
    .map(p => ({ name: String(p.name || '').trim(), upiId: String(p.upiId || '').trim() }))
    .filter(p => p.name);
  const lower = cleaned.map(p => p.name.toLowerCase());
  if (new Set(lower).size !== lower.length) throw httpError(400, 'Two friends have the same name');
  const trip = await Trip.create({
    name, destination, participants: cleaned,
    ownerIds: [req.ownerId], createdBy: req.ownerId, shareCode: newShareCode(),
  });
  res.status(201).json(withSummary(trip, req.ownerId));
}));

// POST /api/trips/demo -> creates the Arunachal example from the task PDF
// (handy for testing: the dashboard should show +88 / +288 / +498 / -874)
router.post('/demo', wrap(async (req, res) => {
  const trip = new Trip({
    ownerIds: [req.ownerId], createdBy: req.ownerId, shareCode: newShareCode(),
    name: 'Arunachal Trip (demo)',
    destination: 'Tawang · Bomdila',
    participants: ['Aarav', 'Bhavya', 'Charan', 'Diya'].map(name => ({
      name,
      upiId: `${name.toLowerCase()}@okaxis`,
    })),
  });
  const [A, B, C, D] = trip.participants.map(p => String(p._id));
  const bodies = [
    { title: 'Tawang roadside momos', category: 'food', paidBy: A, splitType: 'equal', amount: 400 },
    { title: 'Shared Sumo cab', category: 'travel', paidBy: B, splitType: 'subset', amount: 900, participants: [B, C, D] },
    {
      title: 'Bomdila restaurant', category: 'food', paidBy: C, splitType: 'itemized',
      items: [
        { name: 'Thukpa', price: 600, taxPercent: 5, sharedBy: [A, B, C] },
        { name: 'Special Platter', price: 400, taxPercent: 18, sharedBy: [D] },
        { name: 'Bottled Water', price: 8, taxPercent: 0, sharedBy: [A, B, C, D] },
      ],
    },
  ];
  for (const body of bodies) trip.expenses.push(buildExpense(trip, body));
  await trip.save();
  res.status(201).json(withSummary(trip, req.ownerId));
}));

// GET /api/trips/:id -> full trip + balances + settlement plan
router.get('/:id', wrap(async (req, res) => {
  res.json(withSummary(await findTrip(req), req.ownerId));
}));

// PATCH /api/trips/:id { name, destination }
router.patch('/:id', wrap(async (req, res) => {
  const trip = await findTrip(req);
  if (req.body.name !== undefined) trip.name = req.body.name;
  if (req.body.destination !== undefined) trip.destination = req.body.destination;
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

// The creator deletes the trip for everyone; anyone else who joined just leaves it.
router.delete('/:id', wrap(async (req, res) => {
  const trip = await findTrip(req);
  if (trip.createdBy === req.ownerId) {
    await trip.deleteOne();
  } else {
    trip.ownerIds = trip.ownerIds.filter(id => id !== req.ownerId);
    await trip.save();
  }
  res.status(204).end();
}));

// POST /api/trips/:id/join { code } -> a friend opened a share link.
// If the code matches, add this device to the trip's owners.
router.post('/:id/join', wrap(async (req, res) => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) throw httpError(404, 'Trip not found');
  const code = String(req.body.code || '');
  const trip = await Trip.findById(id);
  // same 404 for "no such trip" and "wrong code"
  if (!trip || !trip.shareCode || code !== trip.shareCode) throw httpError(404, 'This share link is not valid');
  if (!trip.ownerIds.includes(req.ownerId)) {
    trip.ownerIds.push(req.ownerId);
    await trip.save();
  }
  res.json(withSummary(trip, req.ownerId));
}));

// ---------------- Participants ----------------

router.post('/:id/participants', wrap(async (req, res) => {
  const trip = await findTrip(req);
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, 'Name is required');
  if (trip.participants.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    throw httpError(400, `${name} is already on this trip`);
  }
  trip.participants.push({ name, upiId: req.body.upiId || '' });
  await trip.save();
  res.status(201).json(withSummary(trip, req.ownerId));
}));

router.patch('/:id/participants/:pid', wrap(async (req, res) => {
  const trip = await findTrip(req);
  const p = trip.participants.id(req.params.pid);
  if (!p) throw httpError(404, 'Friend not found');
  if (req.body.name !== undefined) p.name = String(req.body.name).trim() || p.name;
  if (req.body.upiId !== undefined) p.upiId = String(req.body.upiId).trim();
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

// A friend can only be removed if no expense or payment mentions them,
// otherwise the balances would stop adding up.
router.delete('/:id/participants/:pid', wrap(async (req, res) => {
  const trip = await findTrip(req);
  const pid = req.params.pid;
  const used =
    trip.expenses.some(e => String(e.paidBy) === pid || e.shares.some(s => String(s.participant) === pid)) ||
    trip.payments.some(p => String(p.from) === pid || String(p.to) === pid);
  if (used) throw httpError(400, 'This friend is part of existing expenses. Delete those first.');
  trip.participants.pull(pid);
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

// ---------------- Expenses ----------------

router.post('/:id/expenses', wrap(async (req, res) => {
  const trip = await findTrip(req);
  trip.expenses.push(buildExpense(trip, req.body));
  await trip.save();
  res.status(201).json(withSummary(trip, req.ownerId));
}));

router.put('/:id/expenses/:eid', wrap(async (req, res) => {
  const trip = await findTrip(req);
  const existing = trip.expenses.id(req.params.eid);
  if (!existing) throw httpError(404, 'Expense not found');
  existing.set({ items: [], participants: [], ...buildExpense(trip, req.body) });
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

router.delete('/:id/expenses/:eid', wrap(async (req, res) => {
  const trip = await findTrip(req);
  trip.expenses.pull(req.params.eid);
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

// ---------------- Payments (settling up) ----------------

// POST { from, to, amount (rupees), note }
router.post('/:id/payments', wrap(async (req, res) => {
  const trip = await findTrip(req);
  const ids = new Set(trip.participants.map(p => String(p._id)));
  const { from, to, note } = req.body;
  const amount = toPaise(req.body.amount);
  if (!ids.has(String(from)) || !ids.has(String(to))) throw httpError(400, 'Choose both friends');
  if (String(from) === String(to)) throw httpError(400, 'Someone cannot pay themselves');
  if (amount <= 0) throw httpError(400, 'Amount must be more than ₹0');
  trip.payments.push({ from, to, amount, note: note || '' });
  await trip.save();
  res.status(201).json(withSummary(trip, req.ownerId));
}));

router.delete('/:id/payments/:payid', wrap(async (req, res) => {
  const trip = await findTrip(req);
  trip.payments.pull(req.params.payid);
  await trip.save();
  res.json(withSummary(trip, req.ownerId));
}));

export default router;
