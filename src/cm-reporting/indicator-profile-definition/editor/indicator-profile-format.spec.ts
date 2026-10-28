import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TEXT_COLOR,
  decodeLegacyColor,
  encodeLegacyColor,
  formatFontSize,
  formatFontStyle,
  isBold,
  parseFontSize,
  parseFontStyle,
  valuesCaption,
  withBold,
} from './indicator-profile-format';

describe('indicator-profile-format', () => {
  // ---------------------------------------------------------------------------
  // parseFontStyle / formatFontStyle / isBold / withBold
  // ---------------------------------------------------------------------------
  describe('parseFontStyle', () => {
    // Null/undefined/empty all parse to no flags.
    it('should return an empty set for null, undefined, or empty input', () => {
      expect(parseFontStyle(null).size).toBe(0);
      expect(parseFontStyle(undefined).size).toBe(0);
      expect(parseFontStyle('').size).toBe(0);
    });

    // "Regular" is .NET's name for the zero-flag state.
    it('should return an empty set for "Regular"', () => {
      expect(parseFontStyle('Regular').size).toBe(0);
    });

    // A single known flag.
    it('should parse a single flag', () => {
      const flags = parseFontStyle('Bold');
      expect(flags.has('Bold')).toBeTrue();
      expect(flags.size).toBe(1);
    });

    // Multiple comma-separated flags, as .NET's FontStyle.ToString() emits them.
    it('should parse multiple comma-separated flags', () => {
      const flags = parseFontStyle('Bold, Italic');
      expect(flags.has('Bold')).toBeTrue();
      expect(flags.has('Italic')).toBeTrue();
      expect(flags.size).toBe(2);
    });

    // Matching is case-insensitive and tolerant of extra whitespace.
    it('should parse flags case-insensitively and trim whitespace', () => {
      const flags = parseFontStyle('  bold ,ITALIC');
      expect(flags.has('Bold')).toBeTrue();
      expect(flags.has('Italic')).toBeTrue();
    });

    // An unrecognised token is dropped rather than throwing.
    it('should ignore unknown flag names', () => {
      const flags = parseFontStyle('Bold, Nonsense');
      expect(flags.has('Bold')).toBeTrue();
      expect(flags.size).toBe(1);
    });
  });

  describe('formatFontStyle', () => {
    // Empty set serialises to "Regular", matching .NET's FontStyle.ToString().
    it('should serialise an empty flag set as "Regular"', () => {
      expect(formatFontStyle(new Set())).toBe('Regular');
    });

    // Flags are joined in ascending enum-value order, regardless of insertion order.
    it('should join flags in ascending enum-value order', () => {
      expect(formatFontStyle(new Set(['Italic', 'Bold']))).toBe('Bold, Italic');
    });

    // A single flag has no separator.
    it('should serialise a single flag without a separator', () => {
      expect(formatFontStyle(new Set(['Underline']))).toBe('Underline');
    });
  });

  describe('isBold', () => {
    // Bold present.
    it('should return true when the style string carries Bold', () => {
      expect(isBold('Bold, Italic')).toBeTrue();
    });

    // Bold absent.
    it('should return false when the style string does not carry Bold', () => {
      expect(isBold('Italic')).toBeFalse();
    });

    // Null input.
    it('should return false for null input', () => {
      expect(isBold(null)).toBeFalse();
    });
  });

  describe('withBold', () => {
    // Setting Bold true must not disturb other flags already present.
    it('should add Bold without disturbing Italic/Underline already set', () => {
      expect(withBold('Italic, Underline', true)).toBe('Bold, Italic, Underline');
    });

    // Clearing Bold must leave the other flags intact.
    it('should remove Bold without disturbing other flags', () => {
      expect(withBold('Bold, Italic', false)).toBe('Italic');
    });

    // Clearing Bold when it is the only flag yields "Regular".
    it('should return "Regular" when removing the only flag set', () => {
      expect(withBold('Bold', false)).toBe('Regular');
    });

    // Adding Bold to an empty/Regular style yields just "Bold".
    it('should add Bold to a Regular style', () => {
      expect(withBold('Regular', true)).toBe('Bold');
    });
  });

  // ---------------------------------------------------------------------------
  // parseFontSize / formatFontSize
  // ---------------------------------------------------------------------------
  describe('parseFontSize', () => {
    // A normal, valid size string.
    it('should parse a valid numeric string', () => {
      expect(parseFontSize('12')).toBe(12);
    });

    // Legacy writes the invariant "." decimal separator, but a "," might appear from other locales — tolerate it.
    it('should treat a comma as a decimal separator', () => {
      expect(parseFontSize('8,25')).toBe(8.25);
    });

    // Empty/null/undefined all fall back to the default.
    it('should fall back to the default size for empty, null, or undefined', () => {
      expect(parseFontSize('')).toBe(DEFAULT_FONT_SIZE);
      expect(parseFontSize(null)).toBe(DEFAULT_FONT_SIZE);
      expect(parseFontSize(undefined)).toBe(DEFAULT_FONT_SIZE);
    });

    // Non-numeric, zero, and negative values are all invalid and fall back to the default.
    it('should fall back to the default size for non-numeric, zero, or negative values', () => {
      expect(parseFontSize('abc')).toBe(DEFAULT_FONT_SIZE);
      expect(parseFontSize('0')).toBe(DEFAULT_FONT_SIZE);
      expect(parseFontSize('-5')).toBe(DEFAULT_FONT_SIZE);
    });
  });

  describe('formatFontSize', () => {
    // A finite number is stringified as-is.
    it('should stringify a finite number', () => {
      expect(formatFontSize(10)).toBe('10');
    });

    // Non-finite values (NaN/Infinity) fall back to the default.
    it('should fall back to the default size for non-finite values', () => {
      expect(formatFontSize(Number.NaN)).toBe(`${DEFAULT_FONT_SIZE}`);
      expect(formatFontSize(Number.POSITIVE_INFINITY)).toBe(`${DEFAULT_FONT_SIZE}`);
    });
  });

  // ---------------------------------------------------------------------------
  // decodeLegacyColor / encodeLegacyColor
  // ---------------------------------------------------------------------------
  describe('decodeLegacyColor', () => {
    // Empty/null/undefined decode to legacy's default black.
    it('should decode empty, null, or undefined to the default colour', () => {
      expect(decodeLegacyColor('')).toBe(DEFAULT_TEXT_COLOR);
      expect(decodeLegacyColor(null)).toBe(DEFAULT_TEXT_COLOR);
      expect(decodeLegacyColor(undefined)).toBe(DEFAULT_TEXT_COLOR);
    });

    // The "&hRRGGBB" encoding decodes directly to the hex value.
    it('should decode a valid "&h" hex encoding', () => {
      expect(decodeLegacyColor('&hff8800')).toBe('#ff8800');
    });

    // Case-insensitive prefix match.
    it('should decode an "&H" (uppercase) prefix the same way', () => {
      expect(decodeLegacyColor('&HFF8800')).toBe('#ff8800');
    });

    // A malformed hex payload after "&h" falls back to the default rather than producing garbage.
    it('should fall back to the default colour for an invalid "&h" payload', () => {
      expect(decodeLegacyColor('&hzzzzzz')).toBe(DEFAULT_TEXT_COLOR);
    });

    // A known .NET system-colour name not in the CSS palette (SYSTEM_COLORS map).
    it('should resolve a known .NET system colour name', () => {
      expect(decodeLegacyColor('ControlText')).toBe('#000000');
      expect(decodeLegacyColor('GrayText')).toBe('#6d6d6d');
    });

    // A CSS-recognised named colour resolves via the browser's own colour parser (real Chrome in Karma).
    it('should resolve a CSS-recognised named colour', () => {
      expect(decodeLegacyColor('red')).toBe('#ff0000');
    });

    // An unrecognised name decodes to the default (readable) black rather than invisible transparent.
    it('should fall back to the default colour for an unrecognised name', () => {
      expect(decodeLegacyColor('NotARealColourName')).toBe(DEFAULT_TEXT_COLOR);
    });
  });

  describe('encodeLegacyColor', () => {
    // A valid #rrggbb (with #) encodes to legacy's "&h" + hex form.
    it('should encode a valid hex colour with a leading "#"', () => {
      expect(encodeLegacyColor('#ff8800')).toBe('&hff8800');
    });

    // A valid hex colour without a leading "#" is also accepted.
    it('should encode a valid hex colour without a leading "#"', () => {
      expect(encodeLegacyColor('aabbcc')).toBe('&haabbcc');
    });

    // Uppercase hex is normalised to lowercase.
    it('should normalise uppercase hex to lowercase', () => {
      expect(encodeLegacyColor('#AABBCC')).toBe('&haabbcc');
    });

    // An invalid/malformed value encodes to an empty string rather than garbage.
    it('should return an empty string for an invalid hex value', () => {
      expect(encodeLegacyColor('not-a-colour')).toBe('');
      expect(encodeLegacyColor('')).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // valuesCaption
  // ---------------------------------------------------------------------------
  describe('valuesCaption', () => {
    // Empty/null/undefined all produce the bare caption.
    it('should return the bare caption for empty, null, or undefined', () => {
      expect(valuesCaption('')).toBe('Values for');
      expect(valuesCaption(null)).toBe('Values for');
      expect(valuesCaption(undefined)).toBe('Values for');
    });

    // No colon at all — the whole string is the tail.
    it('should use the whole string when there is no colon', () => {
      expect(valuesCaption('Unit')).toBe('Values for Unit');
    });

    // One colon — everything after it is the tail.
    it('should use the text after the colon', () => {
      expect(valuesCaption('Risk Management:Location')).toBe('Values for Location');
    });

    // Multiple colons — only the text after the LAST colon is used.
    it('should use the text after the LAST colon when there are multiple', () => {
      expect(valuesCaption('Risk Management:Sub:Location')).toBe('Values for Location');
    });

    // A trailing colon with nothing after it falls back to the bare caption.
    it('should return the bare caption when the colon is the last character', () => {
      expect(valuesCaption('Risk Management:')).toBe('Values for');
    });
  });
});
