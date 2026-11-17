import {
  ARGB_BLACK,
  argbToHex,
  CSS_PX_PER_INCH,
  FontStyleFlag,
  groupSectionFieldName,
  groupSectionName,
  hasFontStyle,
  horizontalPaddingToInches,
  inchesToPx,
  isColumnPlacement,
  isGroupSectionName,
  isReportStyle,
  JoinType,
  Justification,
  newReportSkeleton,
  normalizeInches,
  pxToInches,
  ReportItemType,
  ReportStyle,
  SectionName,
  SPECIAL_FORMAT_CODES,
  specialFieldsForBand,
  toAlignment,
} from './report-canvas-data';

describe('report-canvas-data (Phase 0 spikes 0.1 / 0.2)', () => {
  describe('spike 0.1 — px ↔ inches', () => {
    it('snaps to the nearest 1/16 inch exactly as legacy Normalize does', () => {
      expect(normalizeInches(1.03)).toBe(1.0);
      expect(normalizeInches(1.04)).toBe(1.0625);
      // An exact half-step rounds to the EVEN sixteenth (VB CInt): 0.5 → 0, 1.5 → 2.
      expect(normalizeInches(0.03125)).toBe(0);
      expect(normalizeInches(0.09375)).toBe(0.125);
      // Negative values are returned unchanged, as in legacy (their Mod is not > 0).
      expect(normalizeInches(-0.3)).toBe(-0.3);
      expect(normalizeInches(NaN)).toBe(0);
    });

    it('converts inches to pixels without snapping (a stored value is drawn exactly as stored)', () => {
      expect(inchesToPx(8.5)).toBe(8.5 * CSS_PX_PER_INCH);
      expect(inchesToPx(0.03, 100)).toBeCloseTo(3, 10);
    });

    it('converts pixels to inches WITH snapping (the only direction that writes)', () => {
      expect(pxToInches(96)).toBe(1);
      expect(pxToInches(100)).toBe(1.0625); // 1.0417" → nearest 1/16
      expect(pxToInches(765, 90)).toBe(8.5); // the React prototype's density
    });

    it('round-trips any 1/16-aligned value with no drift across repeated cycles', () => {
      for (let sixteenths = 0; sixteenths <= 8.5 * 16; sixteenths++) {
        let inches = sixteenths / 16;
        for (let cycle = 0; cycle < 3; cycle++) {
          inches = pxToInches(inchesToPx(inches));
        }
        expect(inches).toBe(sixteenths / 16);
      }
    });

    it('also round-trips at a non-96 density', () => {
      const density = 90;
      for (let sixteenths = 0; sixteenths <= 40; sixteenths++) {
        expect(pxToInches(inchesToPx(sixteenths / 16, density), density)).toBe(sixteenths / 16);
      }
    });

    it('reads HorizontalFieldPadding as sixteenths of an inch', () => {
      expect(horizontalPaddingToInches(1)).toBe(0.0625);
      expect(horizontalPaddingToInches(16)).toBe(1);
    });
  });

  describe('spike 0.2 — enum numbering is the contract', () => {
    it('keeps ReportItemType numbered by declaration order', () => {
      expect(ReportItemType.SqlDataField).toBe(0);
      expect(ReportItemType.Section).toBe(2);
      expect(ReportItemType.Label).toBe(3);
      expect(ReportItemType.SpecialFieldConfidentialityStatement).toBe(17);
      expect(ReportItemType.SpecialFieldCptNotice).toBe(27);
    });

    it('keeps ReportStyle numbering and owns only Tabular / Worksheet', () => {
      expect(ReportStyle.Tabular).toBe(0);
      expect(ReportStyle.WordListing).toBe(5);
      expect(isReportStyle(ReportStyle.Tabular)).toBeTrue();
      expect(isReportStyle(ReportStyle.Worksheet)).toBeTrue();
      expect(isReportStyle(ReportStyle.WordDocument)).toBeFalse();
    });

    it('reads FontStyle as bit flags', () => {
      const boldItalic = FontStyleFlag.Bold | FontStyleFlag.Italic;
      expect(hasFontStyle(boldItalic, FontStyleFlag.Bold)).toBeTrue();
      expect(hasFontStyle(boldItalic, FontStyleFlag.Underline)).toBeFalse();
    });

    it('formats an ARGB integer for display without constraining it', () => {
      expect(argbToHex(ARGB_BLACK)).toBe('#000000');
      expect(argbToHex(-1)).toBe('#ffffff');
      expect(argbToHex(-65536)).toBe('#ff0000');
    });
  });

  describe('spike 0.2 — string literals', () => {
    it('names group bands the way legacy does and reads the field back out', () => {
      const name = groupSectionName('Payload ID');
      expect(name).toBe('--Payload ID (Footer)');
      expect(isGroupSectionName(name)).toBeTrue();
      expect(groupSectionFieldName(name)).toBe('Payload ID');
      expect(isGroupSectionName(SectionName.Details)).toBeFalse();
    });

    it('persists justification as one letter but reads every legacy form', () => {
      expect(Justification.Left).toBe('N');
      expect(toAlignment('N')).toBe('left');
      expect(toAlignment('Near')).toBe('left');
      expect(toAlignment('C')).toBe('center');
      expect(toAlignment('Far')).toBe('right');
      // Old converted reports carry L / R, which legacy draws as Near.
      expect(toAlignment('R')).toBe('left');
    });

    it('uses legacy join literals', () => {
      expect(JoinType.Inner).toBe('equi');
      expect(JoinType.Outer).toBe('');
    });

    it('writes SpecialFormatCode only for the three date/time fields', () => {
      expect(SPECIAL_FORMAT_CODES[ReportItemType.SpecialFieldPrintDate]).toBe('M/d/yyyy');
      expect(SPECIAL_FORMAT_CODES[ReportItemType.SpecialFieldPageNumber]).toBeUndefined();
    });

    it('scopes the special-field menu per band (R-12)', () => {
      const header = specialFieldsForBand(SectionName.PageHeader, false).map((o) => o.type);
      const grand = specialFieldsForBand(SectionName.GrandTotal, false).map((o) => o.type);
      const group = specialFieldsForBand(groupSectionName('X'), false).map((o) => o.type);
      expect(header).toContain(ReportItemType.SpecialFieldPageNumber);
      expect(grand).not.toContain(ReportItemType.SpecialFieldPageNumber);
      expect(grand).toContain(ReportItemType.SpecialFieldReportTitle);
      expect(group).toContain(ReportItemType.SpecialFieldGroupedValue);
      expect(header).not.toContain(ReportItemType.SpecialFieldGroupedValue);
      expect(specialFieldsForBand(SectionName.Details, true)).toEqual([]);
    });

    it('places columns only in Tabular Details', () => {
      expect(isColumnPlacement(ReportStyle.Tabular, SectionName.Details)).toBeTrue();
      expect(isColumnPlacement(ReportStyle.Tabular, SectionName.GrandTotal)).toBeFalse();
      expect(isColumnPlacement(ReportStyle.Worksheet, SectionName.Details)).toBeFalse();
    });
  });

  describe('new-report skeleton', () => {
    it('carries legacy client defaults and the four band sections in order', () => {
      const report = newReportSkeleton('NEW_REPORT');
      expect(report.OID).toBe(0);
      expect(report.PageWidth).toBe(8.5);
      expect(report.PageLength).toBe(11);
      expect(report.MarginLeft).toBe(0.25);
      expect(report.MarginTop).toBe(0.5);
      expect(report.DataFont).toBe('Courier New');
      expect(report.ReportStyle).toBe(ReportStyle.Tabular);
      expect(report.ReportItems.map((i) => i.SectionName)).toEqual([
        SectionName.PageHeader,
        SectionName.Details,
        SectionName.GrandTotal,
        SectionName.PageFooter,
      ]);
      expect(report.ReportItems.every((i) => i.Type === ReportItemType.Section)).toBeTrue();
    });
  });
});
