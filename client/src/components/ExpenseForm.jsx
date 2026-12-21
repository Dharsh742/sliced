import { useMemo, useState } from 'react';
import Avatar from './Avatar.jsx';
import { SmartCategoryIcon } from './CategoryIcon.jsx';
import { guessCategory } from '../lib/motion.js';
import { CATEGORIES } from '../lib/constants.js';
import { computeShares, formatINR, itemTotal, toPaise } from '../lib/money.js';

const emptyItem = everyone => ({ name: '', price: '', taxPercent: '5', sharedBy: everyone });

/** Convert a saved expense (paise) back into form values (rupees). */
function fromExpense(e, everyone) {
  if (!e) return null;
  return {
    title: e.title,
    category: e.category,
    paidBy: e.paidBy,
    splitType: e.splitType,
    amount: String(e.total / 100),
    participants: e.splitType === 'itemized' ? everyone : e.participants,
    items: e.items?.length
      ? e.items.map(it => ({ name: it.name, price: String(it.pricePaise / 100), taxPercent: String(it.taxPercent), sharedBy: it.sharedBy }))
      : [emptyItem(everyone)],
  };
}

export default function ExpenseForm({ trip, people, initial, onSubmit, onCancel }) {
  const everyone = trip.participants.map(p => p._id);
  const [form, setForm] = useState(
    () =>
      fromExpense(initial, everyone) || {
        title: '',
        category: 'food',
        paidBy: everyone[0] || '',
        splitType: 'equal',
        amount: '',
        participants: everyone,
        items: [emptyItem(everyone)],
      }
  );
  const [busy, setBusy] = useState(false);
  // Once the user picks a category by hand, typing no longer changes it
  const [categoryPicked, setCategoryPicked] = useState(Boolean(initial));

  function setTitle(title) {
    const guess = categoryPicked ? null : guessCategory(title);
    setForm(f => ({ ...f, title, category: guess || f.category }));
  }
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const toggle = (list, id) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const setItem = (i, key, value) =>
    set('items', form.items.map((it, j) => (j === i ? { ...it, [key]: value } : it)));

  // Live preview: run the SAME maths the server will run
  const preview = useMemo(() => {
    try {
      if (form.splitType === 'itemized') {
        const items = form.items
          .filter(it => toPaise(it.price) > 0 && it.sharedBy.length)
          .map(it => ({ pricePaise: toPaise(it.price), taxPercent: Number(it.taxPercent) || 0, sharedBy: it.sharedBy }));
        if (!items.length) return null;
        return computeShares({ splitType: 'itemized', items });
      }
      const ids = form.splitType === 'equal' ? everyone : form.participants;
      const amountPaise = toPaise(form.amount);
      if (amountPaise <= 0 || !ids.length) return null;
      return computeShares({ splitType: form.splitType, amountPaise, participants: ids });
    } catch {
      return null;
    }
  }, [form, everyone]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    await onSubmit({
      title: form.title,
      category: form.category,
      paidBy: form.paidBy,
      splitType: form.splitType,
      amount: form.amount,
      participants: form.splitType === 'equal' ? everyone : form.participants,
      items: form.splitType === 'itemized' ? form.items : undefined,
    });
    setBusy(false);
  }

  return (
    <form className="card expense-form receipt-sheet" onSubmit={submit}>
      <div className="form-head">
        <h2>{initial ? 'Edit' : 'New'} <em>expense</em></h2>
        <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">✕</button>
      </div>

      <div className="grid-2">
        <label>
          What was it?
          <span className="title-field">
            <SmartCategoryIcon category={form.category} />
            <input value={form.title} onChange={e => setTitle(e.target.value)} placeholder="Cab to Tawang, chai, homestay…" required />
          </span>
        </label>
        <label>
          Category
          <select value={form.category} onChange={e => { setCategoryPicked(true); set('category', e.target.value); }}>
            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
      </div>

      <div className="label-row"><span>Who paid the bill?</span></div>
      <div className="chips">
        {trip.participants.map(p => (
          <button type="button" key={p._id} className={`chip ${form.paidBy === p._id ? 'on' : ''}`} onClick={() => set('paidBy', p._id)}>
            <Avatar person={people[p._id]} size={20} /> {p.name}
          </button>
        ))}
      </div>

      <div className="label-row"><span>How should it be split?</span></div>
      <div className="segmented">
        {[
          ['equal', 'Everyone equally'],
          ['subset', 'Only some friends'],
          ['itemized', 'Itemized bill + GST'],
        ].map(([value, label]) => (
          <button type="button" key={value} className={form.splitType === value ? 'active' : ''} onClick={() => set('splitType', value)}>
            {label}
          </button>
        ))}
      </div>

      {form.splitType !== 'itemized' && (
        <label>
          Total amount (₹)
          <input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={e => set('amount', e.target.value)} placeholder="400" required />
        </label>
      )}

      {form.splitType === 'subset' && (
        <>
          <div className="label-row">
            <span>Who shared it?</span>
            <span className="small">
              <button type="button" className="link-btn" onClick={() => set('participants', everyone)}>All</button> ·{' '}
              <button type="button" className="link-btn" onClick={() => set('participants', [])}>None</button>
            </span>
          </div>
          <div className="chips">
            {trip.participants.map(p => (
              <button type="button" key={p._id} className={`chip ${form.participants.includes(p._id) ? 'on' : ''}`} onClick={() => set('participants', toggle(form.participants, p._id))}>
                {form.participants.includes(p._id) ? '✓' : '+'} {p.name}
              </button>
            ))}
          </div>
        </>
      )}

      {form.splitType === 'itemized' && (
        <div className="items">
          {form.items.map((it, i) => (
            <div className="item-card" key={i}>
              <div className="item-row">
                <input className="item-name" value={it.name} onChange={e => setItem(i, 'name', e.target.value)} placeholder="Item (e.g. Thukpa)" />
                <label className="inline">
                  ₹<input type="number" min="0" step="0.01" inputMode="decimal" value={it.price} onChange={e => setItem(i, 'price', e.target.value)} placeholder="600" />
                </label>
                <label className="inline">
                  GST
                  <select value={it.taxPercent} onChange={e => setItem(i, 'taxPercent', e.target.value)}>
                    {['0', '5', '12', '18', '28'].map(t => <option key={t} value={t}>{t}%</option>)}
                  </select>
                </label>
                {form.items.length > 1 && (
                  <button type="button" className="icon-btn" onClick={() => set('items', form.items.filter((_, j) => j !== i))} aria-label="Remove item">✕</button>
                )}
              </div>
              <div className="chips small">
                {trip.participants.map(p => (
                  <button type="button" key={p._id} className={`chip ${it.sharedBy.includes(p._id) ? 'on' : ''}`} onClick={() => setItem(i, 'sharedBy', toggle(it.sharedBy, p._id))}>
                    {p.name}
                  </button>
                ))}
              </div>
              {toPaise(it.price) > 0 && (
                <div className="muted small">
                  {formatINR(toPaise(it.price))} + {it.taxPercent}% GST = <strong>{formatINR(itemTotal(toPaise(it.price), it.taxPercent))}</strong>
                  {it.sharedBy.length > 0 && ` · ${it.sharedBy.length} sharing`}
                </div>
              )}
            </div>
          ))}
          <button type="button" className="btn ghost small" onClick={() => set('items', [...form.items, emptyItem(everyone)])}>+ Add item</button>
        </div>
      )}

      {preview && (
        <div className="preview">
          <div className="preview-head">
            <span>Live receipt</span>
            <strong>{formatINR(preview.total)}</strong>
          </div>
          <div className="preview-grid">
            {trip.participants.map(p => (
              <div key={p._id} className={preview.shares[p._id] ? '' : 'dim'}>
                <Avatar person={people[p._id]} size={22} />
                <span>{p.name}</span>
                <strong>{formatINR(preview.shares[p._id] || 0)}</strong>
              </div>
            ))}
          </div>
          <p className="muted small">Shares add up to exactly {formatINR(preview.total)}. Leftover paise go one each to the first people.</p>
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn primary" disabled={busy}>{initial ? 'Save changes' : 'Add expense'}</button>
      </div>
    </form>
  );
}
