import { SmarTrackRuleType } from 'projects/cm-midas-api';
import {
  DISPLAY_SYMBOL_MSG,
  DISPLAY_SYMBOL_PATTERN,
  INDICATOR_CREATE_TYPES,
  indicatorTypeLabel,
  INDICATOR_NOTES_MAX,
  NEW_INDICATOR_SEGMENT,
} from './indicator-definition';

describe('indicator-definition model', () => {
  it('lists the five creatable rule types in the legacy menu order', () => {
    expect(INDICATOR_CREATE_TYPES.map((t) => t.key)).toEqual([
      SmarTrackRuleType.Count,
      SmarTrackRuleType.Sum,
      SmarTrackRuleType.Rate,
      SmarTrackRuleType.DaysAtRisk,
      SmarTrackRuleType.ManualIndicator,
    ]);
  });

  it('labels a known rule type', () => {
    expect(indicatorTypeLabel(SmarTrackRuleType.DaysAtRisk)).toBe('Days At Risk');
    expect(indicatorTypeLabel(SmarTrackRuleType.ManualIndicator)).toBe('Manual Entry');
  });

  it('falls back to the raw value for an unknown type, and to blank for none', () => {
    expect(indicatorTypeLabel('Other' as SmarTrackRuleType)).toBe('Other');
    expect(indicatorTypeLabel(undefined)).toBe('');
  });

  it('accepts letters with an optional $ and % as a display symbol', () => {
    ['', 'days', 'USD$', 'pct%', 'x$%'].forEach((symbol) => expect(DISPLAY_SYMBOL_PATTERN.test(symbol)).toBeTrue());
    ['5', 'a b', '%$', 'a$$'].forEach((symbol) => expect(DISPLAY_SYMBOL_PATTERN.test(symbol)).toBeFalse());
    expect(DISPLAY_SYMBOL_MSG).toContain('$');
  });

  it('caps indicator notes', () => {
    expect(INDICATOR_NOTES_MAX).toBe(32500);
  });

  it('parses the unsaved-record path segment', () => {
    expect(NEW_INDICATOR_SEGMENT.exec('new-Rate-42')?.slice(1)).toEqual(['Rate', '42']);
    expect(NEW_INDICATOR_SEGMENT.test('123')).toBeFalse();
  });
});
