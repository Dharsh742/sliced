import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import Avatar from './Avatar.jsx';
import SwipeToSettleTear from './SwipeToSettleTear.jsx';
import CoinCascade from './CoinCascade.jsx';
import { usePrefersReducedMotion } from '../lib/motion.js';
import { formatINR, toPaise } from '../lib/money.js';

/** Standard UPI deep link: opens GPay / PhonePe / Paytm with the amount filled in. */
function upiLink(upiId, payeeName, paise, note) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: (paise / 100).toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * One settlement "ticket". The top half (who pays whom) sits above a
 * perforated tear line; the bottom half is the swipe track.
 * Swiping past 90% tears the ticket, slams a SETTLED stamp on it,
 * fires the coin cascade, and then records the payment.
 */
function TransferTicket({ t, people, onPay, onShowQr }) {
  const [progress, setProgress] = useState(0);
  const [settled, setSettled] = useState(false);
  const [partial, setPartial] = useState(null);
  const reduced = usePrefersReducedMotion();
  const name = id => people[id]?.name || '?';
  const payee = people[t.to];

  function settle() {
    setSettled(true);
    // let the stamp + coins play, then save. The server's answer removes this ticket.
    setTimeout(async () => {
      const ok = await onPay({ from: t.from, to: t.to, amount: t.amount / 100, note: 'Full settlement' });
      if (!ok) setSettled(false); // save failed: put the ticket back
    }, reduced ? 0 : 1200);
  }

  async function payPartial(e) {
    e.preventDefault();
    const ok = await onPay({ from: t.from, to: t.to, amount: partial, note: 'Partial payment' });
    if (ok) setPartial(null);
  }

  return (
    <li className={`transfer ${settled ? 'settled' : ''}`}>
      <div
        className="transfer-main"
        style={{ transform: settled ? undefined : `translateX(${progress * 6}px) rotate(${progress * 2}deg)` }}
      >
        <span className="person"><Avatar person={people[t.from]} /> {name(t.from)}</span>
        <span className="arrow">pays <strong>{formatINR(t.amount)}</strong> →</span>
        <span className="person"><Avatar person={payee} /> {name(t.to)}</span>
      </div>

      <SwipeToSettleTear
        label={`Slide to settle ${formatINR(t.amount)}`}
        onProgress={setProgress}
        onSettle={settle}
        disabled={settled}
      />

      <div className="transfer-actions">
        <button className="btn ghost small" onClick={() => setPartial('')} disabled={settled}>Partial</button>
        {payee?.upiId ? (
          <button className="btn ghost small" onClick={() => onShowQr(t)} disabled={settled}>UPI / QR</button>
        ) : (
          <span className="muted small">Add {payee?.name}'s UPI ID in Friends for a pay link</span>
        )}
      </div>

      {partial !== null && !settled && (
        <form className="partial-form" onSubmit={payPartial}>
          <input
            type="number" min="0.01" step="0.01" max={t.amount / 100} inputMode="decimal" autoFocus
            placeholder={`Up to ${formatINR(t.amount)}`}
            value={partial}
            onChange={e => setPartial(e.target.value)}
            required
          />
          <button className="btn primary small" disabled={toPaise(partial) <= 0 || toPaise(partial) > t.amount}>
            Record ₹{partial || 0}
          </button>
          <button type="button" className="btn ghost small" onClick={() => setPartial(null)}>Cancel</button>
        </form>
      )}

      {settled && (
        <>
          <span className="stamp" aria-live="polite">SETTLED · FRIENDSHIP SAVED</span>
          <CoinCascade count={16} />
        </>
      )}
    </li>
  );
}

export default function Settlement({ trip, people, onPay }) {
  const { settlement, greedyTransferCount, naiveTransferCount } = trip.summary;
  const [qr, setQr] = useState(null); // transfer shown as QR
  const name = id => people[id]?.name || '?';

  // Celebrate when the last debt disappears (count goes from >0 to 0)
  const prevCount = useRef(settlement.length);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (prevCount.current > 0 && settlement.length === 0) {
      setCelebrate(true);
      const timer = setTimeout(() => setCelebrate(false), 1300);
      prevCount.current = 0;
      return () => clearTimeout(timer);
    }
    prevCount.current = settlement.length;
  }, [settlement.length]);

  return (
    <div className="settlement">
      <div className="card">
        <h2>Fewest payments to <em>settle</em> the trip</h2>
        {settlement.length === 0 ? (
          <div className="all-settled">
            <span className="iou-stamp">ALL SQUARE · 0 GROUP CHAT FIGHTS</span>
            <p className="muted small">Nobody owes anybody. The group chat is safe.</p>
            {celebrate && <CoinCascade count={18} fullscreen />}
          </div>
        ) : (
          <>
            <p className="muted small">
              {settlement.length} payment{settlement.length > 1 ? 's' : ''} clear every debt
              {naiveTransferCount > settlement.length && ` (paying bill-by-bill would take ${naiveTransferCount})`}.
              {greedyTransferCount > settlement.length &&
                ` The optimiser found a plan ${greedyTransferCount - settlement.length} shorter than the simple greedy method.`}
              {' '}Slide a ticket to mark it paid.
            </p>
            <ul className="transfers">
              {settlement.map(t => (
                <TransferTicket
                  key={`${t.from}-${t.to}-${t.amount}`}
                  t={t}
                  people={people}
                  onPay={onPay}
                  onShowQr={setQr}
                />
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="card">
        <h2>How this is <em>calculated</em></h2>
        <ol className="explain">
          <li>Each friend's <strong>net</strong> = what they paid − what they consumed (± repayments already made).</li>
          <li>People with a negative net owe money; people with a positive net get money back. The nets always add up to ₹0.</li>
          <li>We look for the biggest number of small groups whose nets cancel out to ₹0. Each group of k people settles in k − 1 payments, so more groups means fewer payments overall.</li>
          <li>Inside each group, the person who owes the most pays the person owed the most, until everyone is at ₹0.</li>
        </ol>
      </div>

      {qr && (
        <div className="modal-backdrop" onClick={() => setQr(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>{name(qr.from)} → {name(qr.to)}</h3>
            <p className="big">{formatINR(qr.amount)}</p>
            <div className="qr-box">
              <QRCodeSVG value={upiLink(people[qr.to].upiId, people[qr.to].name, qr.amount, `Sliced: ${trip.name}`)} size={200} includeMargin />
            </div>
            <p className="muted small">Scan with any UPI app, or on a phone tap the button. Paying to {people[qr.to].upiId}</p>
            <div className="form-actions">
              <a className="btn ghost" href={upiLink(people[qr.to].upiId, people[qr.to].name, qr.amount, `Sliced: ${trip.name}`)}>
                Open UPI app
              </a>
              <button className="btn primary" onClick={() => { onPay({ from: qr.from, to: qr.to, amount: qr.amount / 100, note: 'Paid via UPI' }); setQr(null); }}>
                I've paid
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
