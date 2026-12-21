import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { formatINR } from '../lib/money.js';

export default function Home() {
  const navigate = useNavigate();
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [friends, setFriends] = useState([{ name: '', upiId: '' }, { name: '', upiId: '' }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.listTrips().then(setTrips).catch(e => setError(e.message));
  }, []);

  const updateFriend = (i, key, value) =>
    setFriends(f => f.map((fr, j) => (j === i ? { ...fr, [key]: value } : fr)));

  async function createTrip(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const trip = await api.createTrip({ name, destination, participants: friends });
      navigate(`/trip/${trip._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function loadDemo() {
    setBusy(true);
    try {
      const trip = await api.createDemo();
      navigate(`/trip/${trip._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="home">
      <section className="hero">
        <p className="kicker">4 friends · 1 bill · 0 clue</p>
        <h1>
          The usual chaos,<br />
          <em>sliced fairly.</em>
        </h1>
        <p className="muted">
          Log every momo stall, cab and dinner on your trip. Sliced works out each friend's exact share
          (down to the paisa) and the fewest payments needed to settle up.
        </p>
        <button className="btn ghost" onClick={loadDemo} disabled={busy}>
          Try the Arunachal demo trip →
        </button>
      </section>

      {error && <div className="alert">{error}</div>}

      <div className="home-grid">
        <form className="card" onSubmit={createTrip}>
          <h2>Start a <em>new trip</em></h2>
          <label>
            Trip name
            <input id="trip-name" value={name} onChange={e => setName(e.target.value)} placeholder="Goa 2027" required />
          </label>
          <label>
            <span>Destination <span className="muted">(optional)</span></span>
            <input value={destination} onChange={e => setDestination(e.target.value)} placeholder="Baga · Anjuna" />
          </label>

          <div className="label-row">
            <span>Friends</span>
            <span className="muted small">UPI ID is optional (used for pay links)</span>
          </div>
          {friends.map((f, i) => (
            <div className="friend-row" key={i}>
              <input value={f.name} onChange={e => updateFriend(i, 'name', e.target.value)} placeholder={`Friend ${i + 1}`} />
              <input value={f.upiId} onChange={e => updateFriend(i, 'upiId', e.target.value)} placeholder="name@upi" />
              {friends.length > 1 && (
                <button type="button" className="icon-btn" onClick={() => setFriends(fr => fr.filter((_, j) => j !== i))} aria-label="Remove friend">
                  ✕
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn ghost small" onClick={() => setFriends(f => [...f, { name: '', upiId: '' }])}>
            + Add friend
          </button>
          <button className="btn primary" disabled={busy}>Create trip</button>
        </form>

        <section className="card">
          <h2>Your <em>trips</em></h2>
          {trips === null && !error && <p className="muted">Loading…</p>}
          {trips?.length === 0 && <p className="muted">No trips yet. Suspiciously calm.</p>}
          <ul className="trip-list">
            {trips?.map(t => (
              <li key={t._id}>
                <Link to={`/trip/${t._id}`} className="trip-link">
                  <div>
                    <strong>{t.name}</strong>
                    <div className="muted small">
                      {t.destination && `${t.destination} · `}
                      {t.participantCount} friends · {t.expenseCount} expenses
                    </div>
                  </div>
                  <span className="amount">{formatINR(t.totalSpent)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
