import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';

/**
 * /join/:id/:code  — the page a share link opens.
 * Sends the code to the server; if it's right, this device is added to the
 * trip and we jump straight into it.
 */
export default function JoinTrip() {
  const { id, code } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    api.joinTrip(id, code)
      .then(trip => navigate(`/trip/${trip._id}`, { replace: true }))
      .catch(e => setError(e.message));
  }, [id, code, navigate]);

  if (error) {
    return (
      <div className="card">
        <h2>Hmm, that link didn't work</h2>
        <p className="muted">{error}. Ask your friend to send the share link again.</p>
        <Link className="btn primary" to="/">Go to my trips</Link>
      </div>
    );
  }
  return <p className="muted">Joining the trip…</p>;
}
