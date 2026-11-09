import {
  isKnownOperator,
  LogicalJoin,
  OPERATORS_ABSENT_FROM_DESIGN,
  operatorLabel,
  ParameterType,
  REPORT_OPERATORS,
  resolveDateShortcut,
} from './record-selection-data';

describe('record-selection-data (Phase 0 spike 0.3)', () => {
  it('carries all 14 legacy operators, by name', () => {
    expect(REPORT_OPERATORS.length).toBe(14);
    expect(REPORT_OPERATORS).toContain('IsNotLike');
    expect(REPORT_OPERATORS).toContain('NotInList');
    // The modern-only ParameterGroup member is a parameter TYPE, never an operator.
    expect(isKnownOperator('ParameterGroup')).toBeFalse();
  });

  it('names the two operators the design capture lacks', () => {
    expect(OPERATORS_ABSENT_FROM_DESIGN).toEqual(['IsNotLike', 'NotInList']);
  });

  it('derives a display label without changing the persisted name', () => {
    expect(operatorLabel('EqualTo')).toBe('Equal to');
    expect(operatorLabel('IsNotEntered')).toBe('Is not entered');
  });

  it('uses legacy join and parameter-type literals', () => {
    expect(LogicalJoin.And).toBe('AND');
    expect(ParameterType.ParameterGroup).toBe('ParameterGroup');
  });

  describe('resolveDateShortcut (legacy validate.vb grammar)', () => {
    const today = new Date(2026, 8, 28); // 28 Sep 2026

    it('resolves T, T+n and T-n to an absolute M/d/yyyy date', () => {
      expect(resolveDateShortcut('t', today)).toBe('9/28/2026');
      expect(resolveDateShortcut('T+7', today)).toBe('10/5/2026');
      expect(resolveDateShortcut('t-90', today)).toBe('6/30/2026');
    });

    it('treats a bare leading sign as relative to today', () => {
      expect(resolveDateShortcut('-1', today)).toBe('9/27/2026');
      expect(resolveDateShortcut('+3', today)).toBe('10/1/2026');
    });

    it('leaves anything else alone', () => {
      expect(resolveDateShortcut('9/1/2026', today)).toBeNull();
      expect(resolveDateShortcut('', today)).toBeNull();
      expect(resolveDateShortcut('M-1', today)).toBeNull();
    });
  });
});
