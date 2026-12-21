export const CATEGORIES = [
  { value: 'food', label: 'Food', icon: 'FOOD' },
  { value: 'travel', label: 'Travel', icon: 'RIDE' },
  { value: 'stay', label: 'Stay', icon: 'STAY' },
  { value: 'snacks', label: 'Snacks', icon: 'SNCK' },
  { value: 'activity', label: 'Activity', icon: 'TKTS' },
  { value: 'other', label: 'Other', icon: 'MISC' },
];
export const categoryIcon = v => (CATEGORIES.find(c => c.value === v) || CATEGORIES[5]).icon;

export const SPLIT_LABELS = { equal: 'Equal split', subset: 'Subset split', itemized: 'Itemized bill' };

// A stable colour for each friend, based on their position in the trip
// Friends' colours: bright tiles that pop on the dark stage (initials are dark text)
const COLORS = ['#d4ff3a', '#9db4ff', '#ff9b7a', '#7fe3c4', '#f5d76e', '#c9a7ff', '#e8e8ea', '#7dd3fc'];
export const colorFor = index => COLORS[index % COLORS.length];
