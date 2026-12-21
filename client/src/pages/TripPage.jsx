import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import Dashboard from '../components/Dashboard.jsx';
import ExpenseForm from '../components/ExpenseForm.jsx';
import History from '../components/History.jsx';
import ReceiptPullToRefresh from '../components/ReceiptPullToRefresh.jsx';
import Settlement from '../components/Settlement.jsx';
import Friends from '../components/Friends.jsx';

const TABS = [
  { key: 'dashboard', label: 'Overview' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'settle', label: 'Settle up' },
  { key: 'friends', label: 'Friends' },
];

export default function TripPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // expense being edited
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    api.getTrip(id).then(setTrip).catch(e => setError(e.message));
  }, [id]);

  // Every API call returns the updated trip, so we just swap it in.
  // Returns true on success so forms know whether to reset.
  const run = useCallback(async promise => {
    setError('');
    try {
      setTrip(await promise);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);

  if (error && !trip) return <div className="alert">{error}</div>;
  if (!trip) return <p className="muted">Loading trip…</p>;

  // id -> participant, used by every child component to show names
  const people = Object.fromEntries(trip.participants.map((p, i) => [p._id, { ...p, index: i }]));

  // A stable 4-digit "ticket number" made from the end of the trip's database id
  const serial = String(parseInt(trip._id.slice(-4), 16) % 10000).padStart(4, '0');
  // Friendship meter: everyone who doesn't owe money (net >= 0) counts as "saved"
  const saved = trip.summary.balances.filter(b => b.net >= 0).length;

  async function deleteTrip() {
    if (!window.confirm(`Delete "${trip.name}" and all its expenses?`)) return;
    await api.deleteTrip(id);
    navigate('/');
  }

  function startEdit(expense) {
    setEditing(expense);
    setShowForm(true);
    setTab('expenses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div>
      {/* The trip header is styled like a boarding pass / receipt header */}
      <div className="trip-ticket">
        <div className="ticket-top">
          <span className="serial">TRIP#{serial} · {trip.participants.length} FRIENDS</span>
          <span className="meter" title="Friends who don't owe anyone right now">
            FRIENDSHIPS SAVED: {saved}/{trip.participants.length} ❤
          </span>
        </div>
        <div className="trip-header">
          <div>
            <h1>{trip.name}</h1>
            <p className="muted mono">
              {trip.destination ? `${trip.destination} · ` : ''}
              {trip.expenses.length} bills · {trip.payments.length} paybacks
            </p>
          </div>
          <div className="trip-actions">
            <button className="btn primary" onClick={() => { setEditing(null); setShowForm(true); setTab('expenses'); }}>
              + Add expense
            </button>
            <button className="btn ghost small danger" onClick={deleteTrip}>Delete trip</button>
          </div>
        </div>
      </div>

      {/* glowing cut line, the same blade as in the intro */}
      <div className="blade-cut" aria-hidden="true" />

      <nav className="tabs">
        {TABS.map(t => (
          <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </nav>

      {error && <div className="alert" onClick={() => setError('')}>{error}</div>}

      {tab === 'dashboard' && <Dashboard trip={trip} people={people} onSettle={() => setTab('settle')} />}

      {tab === 'expenses' && (
        <>
          {showForm && (
            <ExpenseForm
              key={editing?._id || 'new'}
              trip={trip}
              people={people}
              initial={editing}
              onCancel={() => { setShowForm(false); setEditing(null); }}
              onSubmit={async body => {
                const ok = await run(editing ? api.updateExpense(id, editing._id, body) : api.addExpense(id, body));
                if (ok) { setShowForm(false); setEditing(null); }
                return ok;
              }}
            />
          )}
          {!showForm && trip.participants.length > 0 && (
            <button className="btn primary wide" onClick={() => setShowForm(true)}>+ Add expense</button>
          )}
          <div className="card">
            {/* pull down on a phone (or press Refresh) to re-load the trip from the server */}
            <ReceiptPullToRefresh title={<>Trip <em>log</em></>} onRefresh={() => run(api.getTrip(id))}>
              <History
                trip={trip}
                people={people}
                onEdit={startEdit}
                onDeleteExpense={eid => window.confirm('Delete this expense?') && run(api.deleteExpense(id, eid))}
                onDeletePayment={pid => window.confirm('Undo this payment?') && run(api.deletePayment(id, pid))}
              />
            </ReceiptPullToRefresh>
          </div>
        </>
      )}

      {tab === 'settle' && (
        <Settlement trip={trip} people={people} onPay={body => run(api.addPayment(id, body))} />
      )}

      {tab === 'friends' && (
        <Friends
          trip={trip}
          onAdd={body => run(api.addParticipant(id, body))}
          onUpdate={(pid, body) => run(api.updateParticipant(id, pid, body))}
          onRemove={pid => run(api.removeParticipant(id, pid))}
        />
      )}
    </div>
  );
}
