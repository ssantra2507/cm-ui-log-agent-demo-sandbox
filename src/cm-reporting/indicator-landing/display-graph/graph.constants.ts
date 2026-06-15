/**
 * Graph component shared constants
 * Centralized color values, fonts, and default configurations for graph components
 */

/** Chart text and label colors */
export const GRAPH_COLORS = {
  TEXT_PRIMARY: '#292e35',
  TEXT_SECONDARY: '#767676',
} as const;

/** Default font configurations */
export const GRAPH_FONTS = {
  FAMILY: 'Tahoma',
  FAMILY_TITLE: 'Lato',
  SIZE: '12',
  STYLE: 'regular',
} as const;

/** Default alignment options */
export const GRAPH_ALIGNMENT = {
  CENTER: 'center',
  LEFT: 'left',
  RIGHT: 'right',
} as const;

/**
 * Helper function to create lookup maps with multiple key formats
 */
const createLookupMap = <T extends string | number>(entries: Array<[T, ...string[]]>): Record<string, T> => {
  const map: Record<string, T> = {};
  entries.forEach(([value, ...keys]) => {
    keys.forEach((key) => (map[key] = value));
  });
  return map;
};

/**
 * Month name to number mapping (supports both short and full month names)
 * Format: [monthNumber, shortName, fullName]
 */
export const MONTH_MAP: Record<string, number> = createLookupMap([
  [1, 'Jan', 'January'],
  [2, 'Feb', 'February'],
  [3, 'Mar', 'March'],
  [4, 'Apr', 'April'],
  [5, 'May'], // May has no separate long form
  [6, 'Jun', 'June'],
  [7, 'Jul', 'July'],
  [8, 'Aug', 'August'],
  [9, 'Sep', 'September'],
  [10, 'Oct', 'October'],
  [11, 'Nov', 'November'],
  [12, 'Dec', 'December'],
]);

/**
 * Quarter to starting month number mapping
 * Format: [startingMonth, shortName, longName]
 */
export const QUARTER_MAP: Record<string, number> = createLookupMap([
  [1, 'Q1', 'Quarter 1'],
  [4, 'Q2', 'Quarter 2'],
  [7, 'Q3', 'Quarter 3'],
  [10, 'Q4', 'Quarter 4'],
]);
