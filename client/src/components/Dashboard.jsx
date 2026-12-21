import Avatar from './Avatar.jsx';
import Odometer from './Odometer.jsx';
import { formatINR } from '../lib/money.js';

export default function Dashboard({ trip, people, onSettle }) {
  const { totalSpent, balances, settlement, naiveTransferCount } = trip.summary;
  const maxAbs = Math.max(1, ...balances.map(b => Math.abs(b.net)));
  const settled = settlement.length === 0;

  return (
    <div className="dashboard">
      <div className="stats">
        <div className="stat">
          <span className="muted small">Total trip spend</span>
          <strong className="big"><Odometer paise={totalSpent} /></strong>
        </div>
        <div className="stat">
          <span className="muted small">Expenses logged</span>
          <strong className="big">{trip.expenses.length}</strong>
        </div>
        <div className="stat clickable" onClick={onSettle}>
          <span className="muted small">Payments to settle</span>
          <strong className="big">{settlement.length}</strong>
          {naiveTransferCount > settlement.length && (
            <span className="small good">not {naiveTransferCount} bill-by-bill</span>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Who's up, <em>who's down</em></h2>
        {balances.length === 0 && <p className="muted">Add friends to get started.</p>}
        <div className="table-wrap">
          <table className="balance-table">
            <thead>
              <tr>
                <th>Friend</th>
                <th className="num">Paid</th>
                <th className="num">Actual share</th>
                <th className="num">Repaid (sent / got)</th>
                <th className="num">Net</th>
                <th className="bar-col">Status</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b, i) => (
                <tr key={b.id}>
                  <td>
                    <span className="person"><Avatar person={people[b.id]} size={26} /> {b.name}</span>
                  </td>
                  <td className="num" data-label="Paid"><Odometer paise={b.paid} /></td>
                  <td className="num" data-label="Share"><Odometer paise={b.share} /></td>
                  <td className="num muted" data-label="Sent / got">
                    {b.sent || b.received ? `${formatINR(b.sent)} / ${formatINR(b.received)}` : '—'}
                  </td>
                  <td className={`num strong ${b.net > 0 ? 'good' : b.net < 0 ? 'bad' : ''}`} data-label="Net">
                    <Odometer paise={b.net} sign />
                  </td>
                  <td className="bar-col">
                    <div className="net-bar">
                      {/* half-width bar scaled by |net| / biggest |net|; grows out of the centre line */}
                      <div
                        className={b.net >= 0 ? 'pos' : 'neg'}
                        style={{ '--s': Math.abs(b.net) / maxAbs, '--row': i }}
                      />
                    </div>
                    {/* witty status sticker, picked from the sign of net */}
                    {b.net > 0 && <span className="tag tag-fund">FUNDING THE TRIP</span>}
                    {b.net === 0 && <span className="tag tag-vibe">VIBING · ALL SQUARE</span>}
                    {b.net < 0 && <span className="tag tag-debt">IN DEBT 🚨</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small formula">
          Net = Paid − Actual share + Repaid − Received. Positive means the group owes you.
        </p>
      </div>

      {trip.expenses.length > 0 && (
        <div className={`card settle-banner ${settled ? 'done' : ''}`}>
          {settled ? (
            <span className="iou-stamp">ALL SQUARE · 0 GROUP CHAT FIGHTS</span>
          ) : (
            <>
              <p>
                The whole trip settles in <strong>{settlement.length}</strong> payment{settlement.length > 1 ? 's' : ''}. Not {naiveTransferCount} awkward texts.
              </p>
              <button className="btn primary" onClick={onSettle}>See who pays whom →</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
