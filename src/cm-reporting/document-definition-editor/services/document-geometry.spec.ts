import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { DEFAULT_LABEL, envelopeIndicator, envelopePageGeometry, labelIndicator, labelPageGeometry } from './document-geometry';

describe('document-geometry', () => {
  describe('labelPageGeometry', () => {
    it('falls back to the default 5160 label for null and undefined', () => {
      const expected = labelPageGeometry(DEFAULT_LABEL);
      expect(labelPageGeometry(null)).toEqual(expected);
      expect(labelPageGeometry(undefined)).toEqual(expected);
    });

    it('sizes the page as label plus 0.5 wide and plus 1.0 high', () => {
      const geometry = labelPageGeometry({ Width: 4, Height: 2 } as ReporTrackDocumentLabel);
      expect(geometry.widthIn).toBeCloseTo(4.5);
      expect(geometry.heightIn).toBeCloseTo(3);
    });

    it('uses the fixed margins and portrait orientation', () => {
      const geometry = labelPageGeometry(DEFAULT_LABEL);
      expect(geometry.margins).toEqual({ top: 0.5, bottom: 0, left: 0.25, right: 0 });
      expect(geometry.landscape).toBeFalse();
    });

    it('treats missing Width and Height as zero', () => {
      const geometry = labelPageGeometry({} as ReporTrackDocumentLabel);
      expect(geometry.widthIn).toBeCloseTo(0.5);
      expect(geometry.heightIn).toBeCloseTo(1);
    });
  });

  describe('envelopePageGeometry', () => {
    it('uses Size 10 when the size is empty', () => {
      const geometry = envelopePageGeometry('', 0, 0);
      expect(geometry.widthIn).toBe(9.5);
      expect(geometry.heightIn).toBe(4.125);
      expect(geometry.landscape).toBeTrue();
    });

    it('uses the long and short dimensions of a known size', () => {
      const geometry = envelopePageGeometry('Size 12', 0, 0);
      expect(geometry.widthIn).toBe(11);
      expect(geometry.heightIn).toBe(4.75);
    });

    it('converts millimetre sizes to inches', () => {
      const geometry = envelopePageGeometry('DL', 0, 0);
      expect(geometry.widthIn).toBeCloseTo(220 / 25.4);
      expect(geometry.heightIn).toBeCloseTo(110 / 25.4);
    });

    it('uses the stored width and height for Custom size', () => {
      const geometry = envelopePageGeometry('Custom size', 5, 7);
      expect(geometry.widthIn).toBe(7);
      expect(geometry.heightIn).toBe(5);
    });

    it('falls back to Size 10 dimensions for an unknown name', () => {
      const geometry = envelopePageGeometry('Bogus', 5, 7);
      expect(geometry.widthIn).toBe(9.5);
      expect(geometry.heightIn).toBe(4.125);
    });

    it('uses 0.5 inch margins', () => {
      expect(envelopePageGeometry('Size 10', 0, 0).margins).toEqual({ top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 });
    });
  });

  describe('labelIndicator', () => {
    it('returns empty string for null and undefined', () => {
      expect(labelIndicator(null)).toBe('');
      expect(labelIndicator(undefined)).toBe('');
    });

    it('joins product and label names', () => {
      expect(labelIndicator({ ProductName: 'Avery', Name: '5160' } as ReporTrackDocumentLabel)).toBe('Avery - 5160');
    });

    it('substitutes empty strings for missing parts', () => {
      expect(labelIndicator({} as ReporTrackDocumentLabel)).toBe(' - ');
    });
  });

  describe('envelopeIndicator', () => {
    it('shows the given size', () => {
      expect(envelopeIndicator('DL')).toBe('Envelope - DL');
    });

    it('defaults to Size 10 when empty', () => {
      expect(envelopeIndicator('')).toBe('Envelope - Size 10');
    });
  });
});
