// Run with:  npm test   (from the project root)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toPaise, formatINR, splitEvenly, splitItemized, computeShares,
  computeBalances, greedySettle, minimumTransfers,
} from '../../shared/splitMath.js';

const sum = obj => Object.values(obj).reduce((a, b) => a + b, 0);

test('rupees <-> paise', () => {
  assert.equal(toPaise('100.10'), 10010);
  assert.equal(toPaise(0.1 + 0.2), 30);
  assert.equal(formatINR(123456), '₹1,234.56');
  assert.equal(formatINR(-8800), '-₹88.00');
});

test('₹100 between 3 people loses no paisa', () => {
  const s = splitEvenly(10000, ['a', 'b', 'c']);
  assert.deepEqual(Object.values(s), [3334, 3333, 3333]);
  assert.equal(sum(s), 10000);
});

test('odd splits always add up exactly', () => {
  for (let total = 1; total < 5000; total += 37) {
    for (let n = 1; n <= 9; n++) {
      const ids = Array.from({ length: n }, (_, i) => 'p' + i);
      assert.equal(sum(splitEvenly(total, ids)), total);
    }
  }
});

test('itemized bill with proportional GST (PDF stop 3)', () => {
  const { total, shares } = splitItemized([
    { name: 'Thukpa', pricePaise: 60000, taxPercent: 5, sharedBy: ['A', 'B', 'C'] },
    { name: 'Special Platter', pricePaise: 40000, taxPercent: 18, sharedBy: ['D'] },
    { name: 'Bottled Water', pricePaise: 800, taxPercent: 0, sharedBy: ['A', 'B', 'C', 'D'] },
  ]);
  assert.equal(total, 111000);
  assert.deepEqual(shares, { A: 21200, B: 21200, C: 21200, D: 47400 });
});

test('full Arunachal worked example from the task PDF', () => {
  const people = ['Aarav', 'Bhavya', 'Charan', 'Diya'].map(n => ({ id: n, name: n }));
  const raw = [
    { paidBy: 'Aarav', splitType: 'equal', amountPaise: 40000, participants: ['Aarav', 'Bhavya', 'Charan', 'Diya'] },
    { paidBy: 'Bhavya', splitType: 'subset', amountPaise: 90000, participants: ['Bhavya', 'Charan', 'Diya'] },
    {
      paidBy: 'Charan', splitType: 'itemized', items: [
        { pricePaise: 60000, taxPercent: 5, sharedBy: ['Aarav', 'Bhavya', 'Charan'] },
        { pricePaise: 40000, taxPercent: 18, sharedBy: ['Diya'] },
        { pricePaise: 800, taxPercent: 0, sharedBy: ['Aarav', 'Bhavya', 'Charan', 'Diya'] },
      ],
    },
  ];
  const expenses = raw.map(e => {
    const { total, shares } = computeShares(e);
    return { paidBy: e.paidBy, total, shares: Object.entries(shares).map(([participant, amount]) => ({ participant, amount })) };
  });
  const balances = computeBalances(people, expenses);
  const net = Object.fromEntries(balances.map(b => [b.id, b.net]));
  assert.deepEqual(net, { Aarav: 8800, Bhavya: 28800, Charan: 49800, Diya: -87400 });

  const plan = minimumTransfers(balances);
  assert.equal(plan.length, 3);
  const pays = Object.fromEntries(plan.map(t => [t.to, t.amount]));
  assert.deepEqual(pays, { Aarav: 8800, Bhavya: 28800, Charan: 49800 });
  assert.ok(plan.every(t => t.from === 'Diya'));
});

test('A owes B 200, B owes C 200 -> A pays C directly', () => {
  const plan = minimumTransfers([{ id: 'A', net: -20000 }, { id: 'B', net: 0 }, { id: 'C', net: 20000 }]);
  assert.deepEqual(plan, [{ from: 'A', to: 'C', amount: 20000 }]);
});

test('exact solver beats greedy when zero-sum sub-groups exist', () => {
  const nets = [
    { id: 'A', net: 600 }, { id: 'B', net: 500 }, { id: 'C', net: 400 },
    { id: 'D', net: -700 }, { id: 'E', net: -400 }, { id: 'F', net: -400 },
  ];
  // {A,B,C,D,E,F}: greedy gives 4 or 5; groups {C,E} + {A,B,D,F} give 1 + 3 = 4
  const best = minimumTransfers(nets);
  assert.ok(best.length <= greedySettle(nets).length);
  // every plan must actually settle everyone
  for (const plan of [best, greedySettle(nets)]) {
    const left = Object.fromEntries(nets.map(n => [n.id, n.net]));
    for (const t of plan) { left[t.from] += t.amount; left[t.to] -= t.amount; }
    assert.ok(Object.values(left).every(v => v === 0));
  }
  const clean = minimumTransfers([{ id: 'A', net: 5 }, { id: 'B', net: 3 }, { id: 'C', net: -5 }, { id: 'D', net: -3 }]);
  assert.equal(clean.length, 2);
});

test('partial repayment reduces what is still owed', () => {
  const people = [{ id: 'A', name: 'A' }, { id: 'D', name: 'D' }];
  const expenses = [{ paidBy: 'A', total: 1000, shares: [{ participant: 'A', amount: 500 }, { participant: 'D', amount: 500 }] }];
  const b = computeBalances(people, expenses, [{ from: 'D', to: 'A', amount: 300 }]);
  assert.deepEqual(b.map(x => x.net), [200, -200]);
});
