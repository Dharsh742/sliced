import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import './Intro.css';

/* ============================================================
   Sliced opening animation (GSAP).
   A receipt drops in, gets sliced into one piece per friend,
   the pieces drift apart showing each share, collapse, and the
   "Sliced." logo appears, gets cut, and snaps back together.

   It ends by wiping the dark stage away upwards to reveal the
   paper-coloured app underneath. That happens either when you
   press "Start a trip", press Skip / Esc, or 2.5s after the
   animation finishes.
   ============================================================ */

// The right edge of each cut sits 12% higher, which makes it diagonal
const SKEW = 12;

// Each friend's share of the ₹2,400 bill. They add up exactly to the total.
// The bigger the share, the thicker that person's slice.
const FRIENDS = [
  { name: 'Riya', share: 540 },
  { name: 'Zoya', share: 780 },
  { name: 'You', share: 420 },
  { name: 'Kabir', share: 660 },
];
const TOTAL = FRIENDS.reduce((sum, f) => sum + f.share, 0); // 2400

// Where to cut. Thickness is measured down the middle of the receipt
// (x = 50%), where a diagonal line sits SKEW/2 below its left-edge value.
const CUTS = [-20]; // first band starts above the receipt
{
  let running = 0;
  for (let i = 0; i < FRIENDS.length - 1; i++) {
    running += (FRIENDS[i].share / TOTAL) * 100;
    CUTS.push(running + SKEW / 2); // left-edge position of this cut
  }
}
CUTS.push(120); // last band ends below the receipt

// Pills alternate right and left so they fit on phones too.
// Each pill sits at the middle of its slice on that side of the receipt.
const TAG_POS = FRIENDS.map((_, i) => {
  const side = i % 2 === 0 ? 'right' : 'left';
  const shift = side === 'right' ? SKEW : 0; // right edge is SKEW higher
  const top = Math.max(0, CUTS[i] - shift);
  const bottom = Math.min(100, CUTS[i + 1] - shift);
  return { side, top: (top + bottom) / 2 };
});

// Blade angle matches the clip-path slope: SKEW% of height over width, 3:4 receipt
const CUT_ANGLE = (Math.atan((SKEW / 100) * (4 / 3)) * 180) / Math.PI;

const rupees = n => '₹' + n.toLocaleString('en-IN');

/** The receipt itself. It is drawn once per friend and each copy is clipped to one band. */
function Paper() {
  return (
    <>
      <div className="op-p-head"><span>SLICED</span><span>#0001</span></div>
      <div className="op-p-title">The Usual Chaos</div>
      <div className="op-p-sub">4 friends · 1 bill · 0 clue</div>
      <div className="op-p-rule" />
      <div className="op-p-row"><span>Dinner (unplanned)</span><span>1,240.00</span></div>
      <div className="op-p-row"><span>Cab, "pay u later"</span><span>560.00</span></div>
      <div className="op-p-row"><span>Snacks, somehow</span><span>600.00</span></div>
      <div className="op-p-row op-p-joke"><span>Group chat fights</span><span>∞</span></div>
      <div className="op-p-row op-p-joke"><span>IOUs remembered</span><span>0</span></div>
      <div className="op-p-rule" />
      <div className="op-p-row op-p-total"><span>TOTAL</span><span>₹2,400</span></div>
      <div className="op-p-bar" />
      <div className="op-p-foot">friendships saved: 4</div>
    </>
  );
}

export default function Intro({ onDone }) {
  const root = useRef(null);
  const tlRef = useRef(null);
  const leaving = useRef(false);

  // Wipe the dark stage up and away, then tell App we're done.
  // startTrip = true when the user pressed "Start a trip".
  function exit(startTrip = false) {
    if (leaving.current) return;
    leaving.current = true;
    tlRef.current?.pause();
    gsap.to(root.current, {
      clipPath: 'inset(0% 0% 100% 0%)',
      duration: 0.8,
      ease: 'power4.inOut',
      onComplete: () => onDone(startTrip),
    });
  }

  useLayoutEffect(() => {
    // gsap.context scopes every ".op-..." selector to this component
    // and lets us undo everything in one call when it unmounts.
    let cancelled = false; // React StrictMode runs effects twice in development
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const receipt = q('.op-receipt')[0];
      const pieces = q('.op-piece');
      const blades = q('.op-blade');
      const word = q('.op-word')[0];
      const logoBlade = q('.op-logo-blade')[0];
      const flash = q('.op-flash')[0];

      gsap.set(blades, { rotation: -CUT_ANGLE, scaleX: 0, transformOrigin: '0% 50%' });

      // Logo blade: the angle depends on the word's real size, so measure it
      const placeLogoBlade = () => {
        const r = word.getBoundingClientRect();
        // the cut runs from (0, 60%) to (100%, 45%)
        const angle = (Math.atan2(0.15 * r.height, r.width) * 180) / Math.PI;
        logoBlade.style.top = 60 + 15 * 0.1 + '%'; // at x = -10% the line is 1.5% lower
        gsap.set(logoBlade, { rotation: -angle, transformOrigin: '0% 50%' });
      };

      /* ---------- THE TIMELINE ----------
         A label marks a moment; "label+=0.3" means 0.3s after it. */
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
      tlRef.current = tl;

      // Act 1: the receipt drops in
      tl.from(receipt, { y: -160, rotation: -10, opacity: 0, duration: 1, ease: 'back.out(1.4)' });

      // Act 2: three blades slice it
      tl.addLabel('cut', '+=0.25');
      blades.forEach((blade, i) => {
        const t = i * 0.18;
        tl.to(blade, { scaleX: 1, duration: 0.2, ease: 'power4.in' }, `cut+=${t}`)
          .to(blade, { opacity: 0, duration: 0.3, ease: 'power1.out' }, `cut+=${t + 0.2}`)
          .fromTo(receipt, { x: 0 }, { x: i % 2 ? -5 : 5, duration: 0.05, yoyo: true, repeat: 1 }, `cut+=${t + 0.2}`);
      });
      tl.fromTo(flash, { opacity: 0 }, { opacity: 0.25, duration: 0.05, yoyo: true, repeat: 1 }, 'cut+=0.56');

      // Act 3: slices drift apart and show each friend's share
      tl.addLabel('split', 'cut+=0.8');
      const SPREAD = [
        { y: -16, x: -7, r: -5 },
        { y: -5.5, x: 5, r: 2.5 },
        { y: 5.5, x: -5, r: -2.5 },
        { y: 16, x: 7, r: 5 },
      ];
      pieces.forEach((p, i) => {
        tl.to(p, { yPercent: SPREAD[i].y, xPercent: SPREAD[i].x, rotation: SPREAD[i].r, duration: 1.1, ease: 'expo.out' }, `split+=${i * 0.05}`);
      });
      tl.from(q('.op-tag'), {
        opacity: 0, scale: 0.6,
        x: (i, el) => (el.classList.contains('right') ? -20 : 20),
        duration: 0.6, ease: 'back.out(2)', stagger: 0.12,
      }, 'split+=0.35');

      // Act 4: slices collapse into the centre
      tl.addLabel('collapse', '+=1.2');
      tl.to(q('.op-tag'), { opacity: 0, scale: 0.8, duration: 0.3, stagger: 0.04 }, 'collapse');
      tl.to(pieces, {
        xPercent: 0, yPercent: 0, rotation: i => (i % 2 ? 90 : -90),
        scale: 0.05, opacity: 0, duration: 0.7, ease: 'power3.in', stagger: 0.05,
      }, 'collapse+=0.1');
      tl.fromTo(q('.op-ring'), { scale: 0, opacity: 0.9 }, { scale: 5, opacity: 0, duration: 1.1, ease: 'expo.out' }, 'collapse+=0.8');

      // Act 5: the logo appears, gets sliced, and snaps back together
      tl.addLabel('logo', 'collapse+=0.75');
      tl.fromTo(word, { opacity: 0, scale: 1.25, filter: 'blur(18px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'expo.out' }, 'logo');
      tl.fromTo(logoBlade, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.25, ease: 'power4.in' }, 'logo+=0.7');
      tl.to(logoBlade, { opacity: 0, duration: 0.35 }, 'logo+=0.95');
      tl.fromTo(flash, { opacity: 0 }, { opacity: 0.45, duration: 0.05, yoyo: true, repeat: 1 }, 'logo+=0.95');
      tl.to(q('.op-half.top'), { xPercent: -5, yPercent: -5, duration: 0.5, ease: 'expo.out' }, 'logo+=0.95');
      tl.to(q('.op-half.bot'), { xPercent: 5, yPercent: 5, duration: 0.5, ease: 'expo.out' }, 'logo+=0.95');
      tl.to(q('.op-half'), { xPercent: 0, yPercent: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)' }, 'logo+=1.6');
      tl.fromTo(q('.op-dot'), { y: -220, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'bounce.out' }, 'logo+=1.75');

      // Act 6: tagline and button
      tl.fromTo(q('.op-tagline .w > span'), { yPercent: 110 }, { yPercent: 0, duration: 0.7, stagger: 0.07, ease: 'expo.out' }, 'logo+=2.05');
      tl.fromTo(q('.op-cta'), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 }, 'logo+=2.45');
      tl.fromTo(q('.op-replay'), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 'logo+=2.7');

      // Act 7: hold on the logo for a moment, then hand over to the app
      tl.call(() => exit(false), null, '+=2.5');

      /* ---------- EXTRAS ---------- */
      // Subtle 3D tilt of the logo that follows the mouse
      const tiltX = gsap.quickTo(q('.op-brand'), 'rotationY', { duration: 0.8, ease: 'power3.out' });
      const tiltY = gsap.quickTo(q('.op-brand'), 'rotationX', { duration: 0.8, ease: 'power3.out' });
      const onMove = e => {
        tiltX((e.clientX / window.innerWidth - 0.5) * 14);
        tiltY(-(e.clientY / window.innerHeight - 0.5) * 14);
      };
      const onKey = e => (e.key === 'Escape' || e.key === 'Enter') && exit(e.key === 'Enter');
      window.addEventListener('pointermove', onMove);
      window.addEventListener('keydown', onKey);
      window.addEventListener('resize', placeLogoBlade);

      // Wait for fonts so the logo is measured at its real size, then play.
      // People who turn on "reduce motion" go straight to the final frame.
      document.fonts.ready.then(() => {
        if (cancelled || leaving.current) return;
        placeLogoBlade();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) tl.progress(0.999);
        else tl.play();
      });

      return () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', placeLogoBlade);
      };
    }, root);

    // Stop the page behind from scrolling while the intro is on screen
    document.body.style.overflow = 'hidden';
    return () => {
      cancelled = true;
      ctx.revert();
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="op" ref={root}>
      <main className="op-stage">
        <div className="op-receipt">
          {FRIENDS.map((f, i) => {
            const top = CUTS[i];
            const bottom = CUTS[i + 1];
            return (
              <div className="op-piece" key={f.name}>
                <div
                  className="op-paper"
                  style={{ clipPath: `polygon(0% ${top}%, 100% ${top - SKEW}%, 100% ${bottom - SKEW}%, 0% ${bottom}%)` }}
                >
                  <Paper />
                </div>
                <div className={`op-tag ${TAG_POS[i].side}`} style={{ top: TAG_POS[i].top + '%' }}>
                  <span>{f.name}</span>
                  <b>{rupees(f.share)}</b>
                </div>
              </div>
            );
          })}
          {/* One glowing blade per inner cut. It starts at x = -20%,
              where the line is SKEW * 0.2 % lower. */}
          {CUTS.slice(1, -1).map((cut, i) => (
            <div className="op-blade" key={i} style={{ top: cut + SKEW * 0.2 + '%' }} />
          ))}
        </div>

        <div className="op-ring" />

        <section className="op-brand">
          <div className="op-logo">
            <h1 className="op-word">
              <span className="op-half top">Sliced</span>
              <span className="op-half bot" aria-hidden="true">Sliced</span>
              <div className="op-logo-blade" />
            </h1>
            <span className="op-dot">.</span>
          </div>
          <p className="op-tagline">
            <span className="w"><span>Split</span></span>{' '}
            <span className="w"><span>bills.</span></span>{' '}
            <span className="w"><span><em>Not</em></span></span>{' '}
            <span className="w"><span><em>friendships.</em></span></span>
          </p>
          <button className="op-cta" onClick={() => exit(true)}>
            Start a trip <span>→</span>
          </button>
        </section>
      </main>

      <div className="op-flash" />
      <div className="op-grain" />
      <button className="op-btn op-skip" onClick={() => exit(false)}>Skip intro</button>
      <button className="op-btn op-replay" onClick={() => tlRef.current?.restart()}>↻ Replay</button>
    </div>
  );
}
