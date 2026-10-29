/**
 * Per-indicator print formatting — the six hidden `grdIndicators` columns of legacy
 * `SmarTrackReporting/IndicatorProfileDefn.vb`, and the exact encodings legacy writes and reads back.
 *
 * These columns are the **only** persistence channel for an indicator's font and colour: legacy writes them in
 * `ApplyFormat` (:1036-1063) and reads them in `UpdateIndicatorGrid` (:1150-1190). An Angular save that holds
 * formatting anywhere but these exact members, in exactly these encodings, saves without error and renders
 * unformatted in the WinForms client (CF-018 / CF-027). Every helper here is the inverse of a specific legacy line.
 */

/** Legacy's default `IndicatorFormat.TextFont` (`IndicatorProfileDefn.vb:1646`): `New Font("Tahoma", 8.25)`. */
export const DEFAULT_FONT_NAME = 'Tahoma';
export const DEFAULT_FONT_SIZE = 8.25;
/** `GdiCharSet` legacy assumes when `FontScript` is empty (`CByte` default, :1179-1181). */
export const DEFAULT_FONT_SCRIPT = '1';
/** Legacy's default text colour (`IndicatorFormat.TextColor = Color.Black`, :1645). */
export const DEFAULT_TEXT_COLOR = '#000000';

/** Font sizes the Display-properties panel accepts (prototype's 5-25pt). */
export const MIN_FONT_SIZE = 5;
export const MAX_FONT_SIZE = 25;

/**
 * `System.Drawing.FontStyle` is a [Flags] enum; legacy persists `Style.ToString()` (:1057), which joins the set
 * flag NAMES in ascending value order with ", " and is re-parsed with `Enum.Parse` (:1176-1177). So the stored
 * value is a NAME list ("Regular", "Bold", "Bold, Italic"), never a number.
 */
/** The flag names in ascending enum value order (Bold = 1, Italic = 2, Underline = 4, Strikeout = 8). */
const FONT_STYLE_FLAGS: ReadonlyArray<string> = ['Bold', 'Italic', 'Underline', 'Strikeout'];

/** Parses a legacy `FontStyle` string into its set of flag names. Unknown / empty / "Regular" ⇒ no flags. */
export const parseFontStyle = (style: string | null | undefined): Set<string> =>
  new Set(
    `${style ?? ''}`
      .split(',')
      .map((part) => part.trim().toLowerCase())
      .map((part) => FONT_STYLE_FLAGS.find((flag) => flag.toLowerCase() === part))
      .filter((flag): flag is string => !!flag)
  );

/** Serialises a flag set exactly as .NET's `FontStyle.ToString()` does — ascending value order, ", " joined. */
export const formatFontStyle = (flags: Set<string>): string => {
  const names = FONT_STYLE_FLAGS.filter((flag) => flags.has(flag));
  return names.length ? names.join(', ') : 'Regular';
};

/** True when a legacy `FontStyle` string carries Bold. */
export const isBold = (style: string | null | undefined): boolean => parseFontStyle(style).has('Bold');

/**
 * Sets or clears Bold **without disturbing** Italic/Underline/Strikeout a legacy user may have set through the
 * `PropertyGrid` — the panel only offers a weight toggle, so dropping the other flags would be silent data loss.
 */
export const withBold = (style: string | null | undefined, bold: boolean): string => {
  const flags = parseFontStyle(style);
  if (bold) {
    flags.add('Bold');
  } else {
    flags.delete('Bold');
  }
  return formatFontStyle(flags);
};

/**
 * `Font.SizeInPoints.ToString()` (:1058), read back with `CSng` (:1178). Written with the invariant `.` decimal
 * separator — JavaScript's `String(number)` already is — so a value saved here parses on an en-US legacy client.
 */
export const parseFontSize = (size: string | null | undefined): number => {
  const parsed = Number.parseFloat(`${size ?? ''}`.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_FONT_SIZE;
};

export const formatFontSize = (size: number): string => `${Number.isFinite(size) ? size : DEFAULT_FONT_SIZE}`;

/**
 * .NET known colours that are not CSS colour names (system colours). Legacy's grid fore colour is a system
 * colour, so these can appear in stored data. Values are the Windows defaults.
 */
const SYSTEM_COLORS: Readonly<Record<string, string>> = {
  controltext: '#000000',
  windowtext: '#000000',
  infotext: '#000000',
  menutext: '#000000',
  graytext: '#6d6d6d',
  highlighttext: '#ffffff',
  hottrack: '#0066cc',
  activecaptiontext: '#000000',
  control: '#f0f0f0',
  window: '#ffffff',
  transparent: '#ffffff',
};

/** Resolves a CSS / .NET named colour to `#rrggbb` through the browser's own colour parser. */
const namedColorToHex = (name: string): string | null => {
  const key = name.trim().toLowerCase();
  if (SYSTEM_COLORS[key]) {
    return SYSTEM_COLORS[key];
  }
  if (typeof document === 'undefined') {
    return null;
  }
  const context = document.createElement('canvas').getContext('2d');
  if (!context) {
    return null;
  }
  // An unrecognised name leaves fillStyle unchanged, so a sentinel tells "unknown" apart from black.
  context.fillStyle = '#010203';
  context.fillStyle = key;
  const resolved = `${context.fillStyle}`.toLowerCase();
  return resolved === '#010203' ? null : resolved;
};

/**
 * Decodes legacy's **dual colour encoding** (:1161-1169) to `#rrggbb` for display:
 * - `"&hRRGGBB"` (a non-named ARGB colour with its alpha byte stripped) ⇒ that hex;
 * - anything else is a `Color.Name` (`"Red"`, `"ControlText"`) ⇒ the named colour.
 * Empty ⇒ legacy's default black. An unrecognised name decodes to black too (legacy's `Color.FromName` would give
 * transparent black, which a white page also shows as invisible text — black is the readable equivalent).
 */
export const decodeLegacyColor = (stored: string | null | undefined): string => {
  const value = `${stored ?? ''}`.trim();
  if (!value) {
    return DEFAULT_TEXT_COLOR;
  }
  if (/^&h/i.test(value)) {
    const hex = value.replace(/^&h/i, '').padStart(6, '0').slice(-6);
    return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : DEFAULT_TEXT_COLOR;
  }
  return namedColorToHex(value) ?? DEFAULT_TEXT_COLOR;
};

/**
 * Encodes a picked `#rrggbb` the way legacy's `ApplyFormat` encodes a colour that is not a known/named colour
 * (:1041-1044): `"&h"` + `Color.Name.Substring(2)` — .NET's `Name` of an ARGB colour is lowercase `aarrggbb`, so
 * dropping two characters drops the alpha byte. A colour from a picker is never `IsKnownColor`/`IsNamedColor`,
 * so this branch is always the right one for a user-picked value. Alpha is lost by design: legacy cannot read it.
 */
export const encodeLegacyColor = (hex: string): string => {
  const clean = `${hex ?? ''}`.replace('#', '').trim().toLowerCase();
  return /^[0-9a-f]{6}$/.test(clean) ? `&h${clean}` : '';
};

/** `"Values for " + <text after the last colon>` — legacy `ValuesCaption` (:1016-1034) + `UpdateValuesGrid` (:1223). */
export const valuesCaption = (crosstabVariableName: string | null | undefined): string => {
  const text = `${crosstabVariableName ?? ''}`;
  if (!text) {
    return 'Values for';
  }
  const colon = text.lastIndexOf(':');
  const tail = colon === -1 ? text : text.substring(colon + 1);
  return tail ? `Values for ${tail}` : 'Values for';
};

/** What the Display-properties panel hands back on Apply. */
export interface IndicatorFormatChange {
  labelText: string;
  /** `#rrggbb` as picked. */
  color: string;
  colorChanged: boolean;
  bold: boolean;
  size: number;
  fontChanged: boolean;
}

/** The Display-properties panel's unfinished (invalid) entry, kept across a pill round trip. */
export interface IndicatorFormatDraft {
  labelText: string;
  color: string;
  fontSize: string;
  bold: boolean;
}

/** Session storage is client-writable — accept a stored draft only if every field has the right type. */
export const toIndicatorFormatDraft = (value: unknown): IndicatorFormatDraft | null => {
  const d = value as Partial<IndicatorFormatDraft> | null;
  return d &&
    typeof d.labelText === 'string' &&
    typeof d.color === 'string' &&
    typeof d.fontSize === 'string' &&
    typeof d.bold === 'boolean'
    ? { labelText: d.labelText, color: d.color, fontSize: d.fontSize, bold: d.bold }
    : null;
};
