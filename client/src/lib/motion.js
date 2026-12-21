import { useEffect, useState } from 'react';

/**
 * Small helpers shared by the animated components.
 */

/** A short buzz on phones that support it (Android Chrome). Does nothing elsewhere. */
export function haptic(ms = 12) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms);
}

/** True when the user asked their OS for less motion. Components then skip animations. */
export function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/**
 * Guess a category from what the user types as the expense name.
 * The first list whose keyword appears in the title wins.
 * "Shared Uber to Tawang" -> 'travel'
 */
const KEYWORDS = {
  travel: ['uber', 'ola', 'cab', 'auto', 'taxi', 'sumo', 'bus', 'train', 'flight', 'fuel', 'petrol', 'diesel', 'rickshaw', 'toll', 'parking', 'bike'],
  stay: ['airbnb', 'hotel', 'stay', 'homestay', 'hostel', 'room', 'resort', 'lodge', 'camp'],
  snacks: ['chai', 'tea', 'coffee', 'cafe', 'café', 'snack', 'maggi', 'chips', 'juice', 'ice cream', 'water'],
  food: ['pizza', 'dinner', 'lunch', 'breakfast', 'momo', 'thukpa', 'restaurant', 'biryani', 'meal', 'dhaba', 'food', 'thali', 'burger'],
  activity: ['movie', 'ticket', 'entry', 'museum', 'monastery', 'trek', 'rafting', 'permit', 'show', 'guide', 'paragliding'],
};
export function guessCategory(title) {
  const t = String(title || '').toLowerCase();
  for (const [category, words] of Object.entries(KEYWORDS)) {
    // whole words only (plurals allowed): "Ola cabs" matches, "chocolate" and "business" don't
    if (words.some(w => new RegExp('\\b' + w + '(s|es)?\\b').test(t))) return category;
  }
  return null; // no match -> keep whatever is selected
}
