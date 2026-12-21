import { useEffect, useRef, useState } from 'react';
import { haptic } from '../lib/motion.js';

const MAX_PULL = 110; // px of paper that can come out of the printer
const TRIGGER = 80;   // pull this far (or more) and let go to refresh

/**
 * <ReceiptPullToRefresh onRefresh={async () => ...}>
 *   ...feed...
 * </ReceiptPullToRefresh>
 *
 * On a phone, pull the feed down from the top of the page: a thermal
 * receipt feeds out of a slot. Past TRIGGER it buzzes; let go and it
 * "prints" (tick marks) while onRefresh() runs, then the paper snaps
 * back into the slot and the feed items fade in one after another.
 *
 * On a laptop there is no pull gesture, so the "Refresh" button in the
 * header runs the very same animation.
 *
 * Only transform / opacity are animated (smooth on cheap phones).
 */
export default function ReceiptPullToRefresh({ onRefresh, title, children }) {
  const [pull, setPull] = useState(0);              // current pull distance in px
  const [phase, setPhase] = useState('idle');       // idle | pulling | printing | done
  const [batch, setBatch] = useState(0);            // bumps after a refresh to replay the fade-in
  const [stamp, setStamp] = useState(() => new Date());
  const root = useRef(null);
  const start = useRef(null);
  const passed = useRef(false);
  const busy = useRef(false);

  async function refresh() {
    if (busy.current) return;
    busy.current = true;
    setPhase('printing');
    setPull(TRIGGER);
    const minTime = new Promise(r => setTimeout(r, 650)); // let the printer tick for a moment
    try {
      await Promise.all([onRefresh(), minTime]);
    } finally {
      setStamp(new Date());
      setPhase('done');
      setPull(0);                     // paper snaps back up
      setBatch(b => b + 1);           // re-run the staggered fade-in
      haptic(8);
      setTimeout(() => { setPhase('idle'); busy.current = false; }, 320);
    }
  }

  // Touch listeners are added by hand so touchmove can be non-passive
  // (needed to stop the browser's own pull-to-refresh while we pull).
  useEffect(() => {
    const el = root.current;
    const onStart = e => {
      if (busy.current || window.scrollY > 0) return;
      start.current = e.touches[0].clientY;
      passed.current = false;
    };
    const onMove = e => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0) { setPull(0); setPhase('idle'); return; }
      e.preventDefault();
      const distance = Math.min(MAX_PULL, dy * 0.5); // rubber-band: paper moves half as fast as the finger
      setPull(distance);
      setPhase('pulling');
      if (!passed.current && distance >= TRIGGER) { passed.current = true; haptic(10); }
      if (passed.current && distance < TRIGGER) passed.current = false;
    };
    const onEnd = () => {
      if (start.current === null) return;
      start.current = null;
      if (passed.current) refresh();
      else { setPull(0); setPhase('idle'); }
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = Math.min(1, pull / TRIGGER);
  const dragging = phase === 'pulling';
  const time = stamp.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const status = phase === 'printing' ? 'PRINTING LATEST CHAOS...' : progress >= 1 ? 'RELEASE TO SYNC' : 'PULL TO SYNC';

  return (
    <div className={`ptr ${dragging ? 'dragging' : ''} ${phase}`} ref={root}>
      <div className="ptr-head">
        <h2>{title}</h2>
        <button className="btn ghost small" onClick={refresh} disabled={phase === 'printing'}>
          {phase === 'printing' ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      <div className="ptr-stage">
        {/* the printer slot */}
        <div className="ptr-slot" style={{ opacity: phase === 'idle' ? 0 : 1 }} />
        {/* the paper strip, shown through a window under the slot */}
        <div className="ptr-window" aria-hidden="true">
          <div className="ptr-paper" style={{ transform: `translateY(${pull - MAX_PULL}px)` }}>
            <div className="ptr-line"><span>SLICED#0001</span><span>{time}</span></div>
            <div className="ptr-dash" style={{ transform: `scaleX(${progress})` }} />
            <div className="ptr-line"><span>{status}</span><span>{Math.round(progress * 100)}%</span></div>
            <div className="ptr-ticks"><span /><span /><span /><span /><span /></div>
          </div>
        </div>

        {/* the feed moves down with the paper */}
        <div className="ptr-content" style={{ transform: `translateY(${pull}px)` }} key={batch}>
          {children}
        </div>
      </div>
    </div>
  );
}
