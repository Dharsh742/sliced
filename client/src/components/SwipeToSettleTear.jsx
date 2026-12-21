import { useRef, useState } from 'react';
import { haptic } from '../lib/motion.js';

/**
 * <SwipeToSettleTear label="Slide to settle ₹88" onProgress={p => ...} onSettle={() => ...} />
 *
 * A drag track with a perforated tear line. Drag the knob to the right:
 *  - onProgress(0..1) lets the parent tilt the top half of the ticket,
 *  - at 90% we buzz, lock the knob at the end and call onSettle(),
 *  - let go before 90% and the knob springs back to the start.
 * Works with mouse, touch and pen (Pointer Events). For keyboard users,
 * the knob is a button: Enter / Space settles straight away.
 */
const THRESHOLD = 0.9;

export default function SwipeToSettleTear({ label, onProgress, onSettle, disabled }) {
  const track = useRef(null);
  const knob = useRef(null);
  const drag = useRef(null); // { startX, max }
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);

  function maxX() {
    return track.current.clientWidth - knob.current.offsetWidth - 8; // 4px padding each side
  }

  function finish() {
    setDone(true);
    setX(maxX());
    onProgress?.(1);
    haptic([18, 40, 30]);
    onSettle();
  }

  function onPointerDown(e) {
    if (done || disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX - x, max: maxX() };
    setDragging(true);
  }
  function onPointerMove(e) {
    if (!drag.current) return;
    const next = Math.max(0, Math.min(drag.current.max, e.clientX - drag.current.startX));
    setX(next);
    const p = next / drag.current.max;
    onProgress?.(p);
    if (p >= THRESHOLD) {
      drag.current = null;
      setDragging(false);
      finish();
    }
  }
  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    setX(0);            // spring back (CSS transition)
    onProgress?.(0);
  }

  const progress = track.current ? x / Math.max(1, maxX()) : 0;

  return (
    <div className={`swipe ${dragging ? 'dragging' : ''} ${done ? 'done' : ''}`} ref={track}>
      <div className="swipe-tear" aria-hidden="true" />
      <div className="swipe-fill" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <span className="swipe-label" style={{ opacity: 1 - progress * 1.4 }}><span>{label}</span></span>
      <button
        ref={knob}
        type="button"
        className="swipe-knob"
        style={{ transform: `translateX(${x}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && !done && (e.preventDefault(), finish())}
        aria-label={`${label}. Press Enter to settle.`}
        disabled={disabled}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  );
}
