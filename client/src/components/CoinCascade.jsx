import { useMemo } from 'react';
import { usePrefersReducedMotion } from '../lib/motion.js';

// lime, white and grey: the intro's palette
const COLORS = ['var(--lime)', '#f4f4f5', '#8b8b94'];

/**
 * <CoinCascade count={15} />  (render it inside a position:relative box)
 * <CoinCascade count={18} fullscreen />  rains pieces down the whole screen instead
 *
 * Bursts flat coins and little strips of receipt "confetti" out of the
 * centre of the parent, in lime, white and grey. Each piece gets a
 * random sideways distance, jump height, spin and delay through CSS
 * variables; the keyframes in motion.css do the "physics":
 *   - the outer span moves sideways at a constant speed,
 *   - the inner span goes up (ease-out) then falls (ease-in), like gravity,
 *   - everything fades out by 1.1s and ignores clicks, so it never blocks the UI.
 */
export default function CoinCascade({ count = 15, fullscreen = false }) {
  const reduced = usePrefersReducedMotion();
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        kind: i % 3 === 2 ? 'strip' : 'coin',                 // every third piece is receipt confetti
        color: COLORS[i % COLORS.length],
        x: Math.round(Math.random() * 100),                   // vw start (fullscreen only)
        dx: Math.round((Math.random() - 0.5) * 280),         // px left/right
        up: Math.round(70 + Math.random() * 90),              // px jump height
        fall: Math.round(70 + Math.random() * 70),            // px below start when it fades
        spin: Math.round((Math.random() - 0.5) * 720),        // deg
        delay: Math.round(i * 16 + Math.random() * 40),       // ms
        size: Math.round(14 + Math.random() * 8),             // px
      })),
    [count]
  );
  if (reduced) return null;

  if (fullscreen) {
    // Rain mode: each piece starts above the screen at a random x and falls
    // past the "ALL SQUARE" banner, drifting sideways and spinning.
    return (
      <div className="coin-rain" aria-hidden="true">
        {pieces.map((c, i) => (
          <span
            key={i}
            className={`rain-piece ${c.kind}`}
            style={{
              left: `${c.x}vw`, '--dx': `${c.dx / 3}px`, '--spin': `${c.spin}deg`, '--delay': `${c.delay * 1.5}ms`,
              '--c': c.color,
              width: c.kind === 'coin' ? c.size + 4 : 7,
              height: c.kind === 'coin' ? c.size + 4 : 20,
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="coins" aria-hidden="true">
      {pieces.map((c, i) => (
        <span key={i} className="coin-x" style={{ '--dx': `${c.dx}px`, '--delay': `${c.delay}ms` }}>
          <span
            className={`coin-y ${c.kind}`}
            style={{
              '--up': `-${c.up}px`, '--fall': `${c.fall}px`, '--spin': `${c.spin}deg`, '--delay': `${c.delay}ms`,
              '--c': c.color,
              width: c.kind === 'coin' ? c.size : 6,
              height: c.kind === 'coin' ? c.size : 16,
            }}
          />
        </span>
      ))}
    </div>
  );
}
