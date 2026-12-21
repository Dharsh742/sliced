import { useState } from 'react';
import Avatar from './Avatar.jsx';
import { CategoryBadge } from './CategoryIcon.jsx';
import { SPLIT_LABELS } from '../lib/constants.js';
import { formatINR, itemTotal } from '../lib/money.js';

const fmtDate = d => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * The expense opens downwards like a paper receipt being unrolled
 * (clip-path reveal, see .receipt-unfurl in motion.css), with perforated
 * lines between the items, the subtotal / GST block and each person's split.
 */
function ReceiptDetails({ expense, name, people, onEdit, onDelete }) {
  const itemized = expense.splitType === 'itemized';
  const subtotal = itemized ? expense.items.reduce((s, it) => s + it.pricePaise, 0) : expense.total;
  const tax = expense.total - subtotal; // GST = what the items cost after tax minus before tax

  return (
    <div className="receipt-unfurl">
      <div className="receipt-paper-wrap">
      <div className="receipt-paper">
        <div className="r-row r-head">
          <span>{expense.title}</span>
          <span>{fmtDate(expense.date)}</span>
        </div>
        <div className="r-row muted">
          <span>Paid by {name(expense.paidBy)}</span>
          <span>{SPLIT_LABELS[expense.splitType]}</span>
        </div>

        {itemized && (
          <>
            <hr className="perf" />
            {expense.items.map((it, i) => (
              <div key={i} className="r-item">
                <div className="r-row">
                  <span>{it.name}</span>
                  <span>{formatINR(it.pricePaise)}</span>
                </div>
                <div className="r-row r-sub">
                  <span>+{it.taxPercent}% GST · {it.sharedBy.map(name).join(', ')}</span>
                  <span>{formatINR(itemTotal(it.pricePaise, it.taxPercent))}</span>
                </div>
              </div>
            ))}
          </>
        )}

        <hr className="perf" />
        {itemized && (
          <>
            <div className="r-row"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
            <div className="r-row"><span>GST</span><span>{formatINR(tax)}</span></div>
          </>
        )}
        <div className="r-row r-total"><span>TOTAL</span><span>{formatINR(expense.total)}</span></div>

        <hr className="perf" />
        {expense.shares.map(s => (
          <div key={s.participant} className="r-row r-split">
            <span className="person"><Avatar person={people[s.participant]} size={18} /> {name(s.participant)}</span>
            <span>{formatINR(s.amount)}</span>
          </div>
        ))}

        <div className="h-actions">
          <button className="btn ghost small" onClick={() => onEdit(expense)}>Edit</button>
          <button className="btn ghost small danger" onClick={() => onDelete(expense._id)}>Delete</button>
        </div>
      </div>
      </div>
    </div>
  );
}

/** Full log of the trip: every expense and every repayment, newest first. */
export default function History({ trip, people, onEdit, onDeleteExpense, onDeletePayment }) {
  const [open, setOpen] = useState(null);
  const name = id => people[id]?.name || 'Removed friend';

  const entries = [
    ...trip.expenses.map(e => ({ kind: 'expense', date: e.date || e.createdAt, data: e })),
    ...trip.payments.map(p => ({ kind: 'payment', date: p.date || p.createdAt, data: p })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  if (!entries.length) return <p className="muted center">No expenses yet. Suspiciously responsible.</p>;

  return (
    <ul className="history">
      {entries.map(({ kind, data }, n) =>
        kind === 'payment' ? (
          // --n gives each row its own delay for the 30ms staggered fade-in
          <li key={data._id} className="history-item payment" style={{ '--n': n }}>
            <span className="h-icon paid">PAID</span>
            <div className="h-main">
              <strong>{name(data.from)} paid {name(data.to)}</strong>
              <div className="muted small">{fmtDate(data.date)} · settlement{data.note && ` · ${data.note}`}</div>
            </div>
            <span className="amount good">{formatINR(data.amount)}</span>
            <button className="icon-btn" onClick={() => onDeletePayment(data._id)} aria-label="Undo payment">↺</button>
          </li>
        ) : (
          <li key={data._id} className={`history-item ${open === data._id ? 'open' : ''}`} style={{ '--n': n }}>
            <button className="h-toggle" onClick={() => setOpen(open === data._id ? null : data._id)} aria-expanded={open === data._id}>
              <CategoryBadge category={data.category} />
              <div className="h-main">
                <strong>{data.title}</strong>
                <div className="muted small">
                  {name(data.paidBy)} paid · {SPLIT_LABELS[data.splitType]} · {fmtDate(data.date)}
                </div>
              </div>
              <span className="amount">{formatINR(data.total)}</span>
            </button>

            {open === data._id && (
              <ReceiptDetails expense={data} name={name} people={people} onEdit={onEdit} onDelete={onDeleteExpense} />
            )}
          </li>
        )
      )}
    </ul>
  );
}
