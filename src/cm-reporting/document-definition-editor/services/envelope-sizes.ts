/** One legacy envelope size: name, legacy size text, and its short x long dimensions in inches. */
export interface EnvelopeSize {
  name: string;
  /** Legacy grid text verbatim (`EnvelopeOptions.vb:51-104`). */
  sizeText: string;
  shortIn: number;
  longIn: number;
}

/** Name legacy uses for a user-sized envelope (`EnvelopeOptions.vb:103`). */
export const CUSTOM_ENVELOPE_SIZE = 'Custom size';

/** Default when none is stored (`EnvelopeOptions.vb:106-107`; `ReporTrack.vb:7084`). */
export const DEFAULT_ENVELOPE_SIZE = 'Size 10';

const mm = (value: number): number => value / 25.4;

/** The 26 legacy sizes in legacy order (`EnvelopeOptions.vb:51-104`); stray ")" on Size 12 dropped (`:63`, X-17). */
export const ENVELOPE_SIZES: readonly EnvelopeSize[] = [
  { name: 'Size 6 3/4', sizeText: '3 5/8 X 6 1/2 in', shortIn: 3.625, longIn: 6.5 },
  { name: 'Size 9', sizeText: '3 7/8 X 8 7/8 in', shortIn: 3.875, longIn: 8.875 },
  { name: 'Size 10', sizeText: '4 1/8 X 9 1/2 in', shortIn: 4.125, longIn: 9.5 },
  { name: 'Size 11', sizeText: '4 1/2 X 10 3/8 in', shortIn: 4.5, longIn: 10.375 },
  { name: 'Size 12', sizeText: '4 3/4 X 11 in', shortIn: 4.75, longIn: 11 },
  { name: 'Size 14', sizeText: '5 X 11 1/2 in', shortIn: 5, longIn: 11.5 },
  { name: 'B4', sizeText: '250 X 353 mm', shortIn: mm(250), longIn: mm(353) },
  { name: 'B5', sizeText: '176 X 250 mm', shortIn: mm(176), longIn: mm(250) },
  { name: 'B6', sizeText: '125 X 175 mm', shortIn: mm(125), longIn: mm(175) },
  { name: 'C3', sizeText: '324 X 458 mm', shortIn: mm(324), longIn: mm(458) },
  { name: 'C4', sizeText: '229 X 324 mm', shortIn: mm(229), longIn: mm(324) },
  { name: 'C5', sizeText: '162 X 229 mm', shortIn: mm(162), longIn: mm(229) },
  { name: 'C6', sizeText: '114 X 162 mm', shortIn: mm(114), longIn: mm(162) },
  { name: 'C65', sizeText: '114 X 229 mm', shortIn: mm(114), longIn: mm(229) },
  { name: 'DL', sizeText: '110 X 220 mm', shortIn: mm(110), longIn: mm(220) },
  { name: 'E4', sizeText: '220 X 310 mm', shortIn: mm(220), longIn: mm(310) },
  { name: 'E5', sizeText: '155 x 220 mm', shortIn: mm(155), longIn: mm(220) },
  { name: 'E6', sizeText: '110 X 155 mm', shortIn: mm(110), longIn: mm(155) },
  { name: 'E65', sizeText: '110 X 220 mm', shortIn: mm(110), longIn: mm(220) },
  { name: 'Italian', sizeText: '110 X 230 mm', shortIn: mm(110), longIn: mm(230) },
  { name: 'M5', sizeText: '155 X 223 mm', shortIn: mm(155), longIn: mm(223) },
  { name: 'M65', sizeText: '112 x 223 mm', shortIn: mm(112), longIn: mm(223) },
  { name: 'Monarch', sizeText: '3 7/8 X 7 1/2 in', shortIn: 3.875, longIn: 7.5 },
  { name: 'US Legal', sizeText: '8 1/2 X 14 in', shortIn: 8.5, longIn: 14 },
  { name: 'US Letter', sizeText: '8 1/2 X 11 in', shortIn: 8.5, longIn: 11 },
  { name: CUSTOM_ENVELOPE_SIZE, sizeText: '', shortIn: 0, longIn: 0 },
];

/** Custom-size limits and messages verbatim (`EnvelopeOptions.vb:198-220`). */
export const ENVELOPE_MIN_WIDTH_IN = 6.4;
export const ENVELOPE_MIN_HEIGHT_IN = 4.0;
export const ENVELOPE_WIDTH_ZERO = 'Width cannot have a value of zero.';
export const ENVELOPE_WIDTH_MIN = 'Envelope Width cannot be less than 6.4 inches.';
export const ENVELOPE_HEIGHT_ZERO = 'Height cannot have a value of zero.';
export const ENVELOPE_HEIGHT_MIN = 'Envelope height cannot be less than 4.0 inches.';

/** The size row for a stored name, or undefined. */
export const findEnvelopeSize = (name: string): EnvelopeSize | undefined => ENVELOPE_SIZES.find((s) => s.name === name);
