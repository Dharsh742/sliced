import { useState } from 'react';
import Avatar from './Avatar.jsx';

export default function Friends({ trip, onAdd, onUpdate, onRemove }) {
  const [name, setName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [edits, setEdits] = useState({}); // pid -> upi text being edited

  async function add(e) {
    e.preventDefault();
    if (await onAdd({ name, upiId })) { setName(''); setUpiId(''); }
  }

  return (
    <div className="card">
      <h2>Friends on <em>this trip</em></h2>
      <ul className="friends">
        {trip.participants.map((p, index) => (
          <li key={p._id}>
            <span className="person"><Avatar person={{ ...p, index }} /> {p.name}</span>
            <input
              value={edits[p._id] ?? p.upiId}
              placeholder="UPI ID (optional)"
              onChange={e => setEdits({ ...edits, [p._id]: e.target.value })}
              onBlur={() => edits[p._id] !== undefined && edits[p._id] !== p.upiId && onUpdate(p._id, { upiId: edits[p._id] })}
            />
            <button className="icon-btn" onClick={() => window.confirm(`Remove ${p.name}?`) && onRemove(p._id)} aria-label={`Remove ${p.name}`}>✕</button>
          </li>
        ))}
      </ul>
      <form className="friend-row add" onSubmit={add}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="New friend's name" required />
        <input value={upiId} onChange={e => setUpiId(e.target.value)} placeholder="name@upi" />
        <button className="btn primary small">Add</button>
      </form>
      <p className="muted small">A friend can only be removed if they aren't part of any expense or payment yet.</p>
    </div>
  );
}
