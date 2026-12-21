import { useEffect, useRef, useState } from 'react';

/**
 * Line icons for each category, drawn as tiny SVGs (no icon library needed).
 * All use a 24x24 box and the current text colour.
 */
const PATHS = {
  // bowl with steam
  food: 'M3 12h18a9 9 0 0 1-18 0Z M8 8c0-1.5 1-1.5 1-3 M12 8c0-1.5 1-1.5 1-3 M16 8c0-1.5 1-1.5 1-3',
  // car
  travel: 'M4 16v-4l2-5h12l2 5v4Z M4 16v2h3v-2 M17 16v2h3v-2 M7.5 13.5h.01 M16.5 13.5h.01 M6 12h12',
  // house
  stay: 'M3 11 12 4l9 7 M5 10v10h14V10 M10 20v-5h4v5',
  // cup
  snacks: 'M5 8h11v6a5 5 0 0 1-10 0Z M16 10h2a2 2 0 0 1 0 4h-2 M8 3v2 M12 3v2',
  // ticket
  activity: 'M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3Z M14 6v12',
  // receipt
  other: 'M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z M9 8h6 M9 12h6 M9 16h3',
};

export function CategoryGlyph({ category, size = 20 }) {
  const d = PATHS[category] || PATHS.other;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Static badge used in the trip log. */
export function CategoryBadge({ category }) {
  return (
    <span className={`cat-badge cat-${category in PATHS ? category : 'other'}`}>
      <CategoryGlyph category={category} />
    </span>
  );
}

// Short rubber-stamp words for each category
export const STAMP_WORDS = { travel: 'CAB', food: 'FOOD', stay: 'STAY', snacks: 'SNACKS', activity: 'TIX', other: 'CHAOS' };

/**
 * <SmartCategoryIcon category="travel" />
 * A rotated rubber-stamp badge ("CAB", "FOOD", "STAY", "CHAOS"...).
 * When `category` changes, the old stamp lifts away and the new one
 * slams down: scale(1.4) -> scale(1) at a -6deg tilt with a spring
 * bounce (CSS in motion.css: .stamp-badge ...).
 */
export function SmartCategoryIcon({ category }) {
  const [current, setCurrent] = useState(category);
  const [leaving, setLeaving] = useState(null);
  const timer = useRef();

  useEffect(() => {
    if (category === current) return;
    setLeaving(current); // keep the old stamp on screen while it animates out
    setCurrent(category);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLeaving(null), 220);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <span className="stamp-slot" aria-hidden="true">
      {leaving && (
        <span className={`stamp-badge out cat-${leaving}`} key={'out-' + leaving}>{STAMP_WORDS[leaving] || 'CHAOS'}</span>
      )}
      <span className={`stamp-badge in cat-${current}`} key={'in-' + current}>{STAMP_WORDS[current] || 'CHAOS'}</span>
    </span>
  );
}
