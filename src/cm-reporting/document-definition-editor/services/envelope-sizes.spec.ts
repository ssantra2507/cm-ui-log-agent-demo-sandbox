import {
  CUSTOM_ENVELOPE_SIZE,
  DEFAULT_ENVELOPE_SIZE,
  ENVELOPE_HEIGHT_MIN,
  ENVELOPE_HEIGHT_ZERO,
  ENVELOPE_MIN_HEIGHT_IN,
  ENVELOPE_MIN_WIDTH_IN,
  ENVELOPE_SIZES,
  ENVELOPE_WIDTH_MIN,
  ENVELOPE_WIDTH_ZERO,
  findEnvelopeSize,
} from './envelope-sizes';

describe('envelope-sizes', () => {
  it('lists 26 sizes starting with Size 6 3/4 and ending with Custom size', () => {
    expect(ENVELOPE_SIZES.length).toBe(26);
    expect(ENVELOPE_SIZES[0].name).toBe('Size 6 3/4');
    expect(ENVELOPE_SIZES[ENVELOPE_SIZES.length - 1].name).toBe(CUSTOM_ENVELOPE_SIZE);
  });

  it('has unique names', () => {
    expect(new Set(ENVELOPE_SIZES.map((s) => s.name)).size).toBe(ENVELOPE_SIZES.length);
  });

  it('includes the default size', () => {
    expect(findEnvelopeSize(DEFAULT_ENVELOPE_SIZE)).toEqual({ name: 'Size 10', sizeText: '4 1/8 X 9 1/2 in', shortIn: 4.125, longIn: 9.5 });
  });

  it('converts millimetre sizes to inches', () => {
    const dl = findEnvelopeSize('DL');
    expect(dl?.shortIn).toBeCloseTo(110 / 25.4);
    expect(dl?.longIn).toBeCloseTo(220 / 25.4);
  });

  it('has a zero-dimension, blank-text Custom size row', () => {
    expect(findEnvelopeSize(CUSTOM_ENVELOPE_SIZE)).toEqual({ name: 'Custom size', sizeText: '', shortIn: 0, longIn: 0 });
  });

  it('returns undefined for an unknown name', () => {
    expect(findEnvelopeSize('Nope')).toBeUndefined();
  });

  it('exposes the custom-size limits and messages', () => {
    expect(ENVELOPE_MIN_WIDTH_IN).toBe(6.4);
    expect(ENVELOPE_MIN_HEIGHT_IN).toBe(4.0);
    expect(ENVELOPE_WIDTH_ZERO).toBe('Width cannot have a value of zero.');
    expect(ENVELOPE_WIDTH_MIN).toBe('Envelope Width cannot be less than 6.4 inches.');
    expect(ENVELOPE_HEIGHT_ZERO).toBe('Height cannot have a value of zero.');
    expect(ENVELOPE_HEIGHT_MIN).toBe('Envelope height cannot be less than 4.0 inches.');
  });
});
