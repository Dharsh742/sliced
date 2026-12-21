import { useEffect, useState } from 'react';
import { formatINR } from '../lib/money.js';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * <Odometer paise={8800} sign />  ->  "+₹88.00" with rolling digits.
 *
 * Every digit is a column showing a strip of 0-9 stacked vertically.
 * To show digit d we move the strip up by d * 10% of its height
 * (translateY), and a 400ms CSS transition makes it roll.
 * On first render every column sits at 0, then one frame later
 * moves to its real digit, so numbers roll up when the page opens
 * and roll again whenever the value changes (e.g. a new expense).
 * Columns are keyed from the RIGHT, so ₹88 -> ₹288 keeps "88" in place.
 */
export default function Odometer({ paise, sign = false, className = '' }) {
  const text = (sign && paise > 0 ? '+' : '') + formatINR(paise);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // wait two frames so the browser paints the "0" state first
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setReady(true)); });
    return () => cancelAnimationFrame(id);
  }, []);

  const chars = text.split('');
  return (
    <span className={`odo ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="odo-row">
        {chars.map((ch, i) => {
          const fromRight = chars.length - i;
          if (!/\d/.test(ch)) return <span key={'c' + fromRight} className="odo-ch">{ch}</span>;
          const d = ready ? Number(ch) : 0;
          return (
            <span key={'d' + fromRight} className="odo-col">
              <span className="odo-strip" style={{ transform: `translateY(${-d * 10}%)` }}>
                {DIGITS.map(n => <span key={n}>{n}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
