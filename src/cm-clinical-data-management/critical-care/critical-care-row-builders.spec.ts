import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { CriticalCareMonitors, CriticalCareSupports } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

import {
  buildMonitorRow,
  buildSupportRow,
  criticalCareDateLOS,
  recomputeRowDays,
} from './critical-care-row-builders';

describe('critical-care-row-builders', () => {
  let fb: UntypedFormBuilder;
  let cv: CMValidators;

  beforeEach(() => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
  });

  const emptyDict = { OID: 0, Code: '', Name: '' };

  /** Formats a Date as the MM/DD/YYYY string the cm-date controls carry. */
  const fmt = (d: Date): string =>
    `${(d.getMonth() + 1).toString().padStart(2, '0')}/${d
      .getDate()
      .toString()
      .padStart(2, '0')}/${d.getFullYear()}`;

  /** Today, and today shifted by a whole number of days, as MM/DD/YYYY. */
  const daysFromToday = (offset: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return fmt(d);
  };

  // ===========================================================================
  // buildSupportRow — the Support Systems grid row (CriticalCare_Supports)
  // ===========================================================================
  describe('buildSupportRow', () => {
    // Verifies the full control set the DTO and cm-app-grid both depend on.
    it('should build every control the Supports DTO and the grid require', () => {
      const row = buildSupportRow(fb, cv);
      ['FieldID', 'Support', 'SupportStartDate', 'SupportEndDate', 'SupportTotalDays', 'isNew'].forEach(
        (name) => expect(row.get(name)).withContext(name).toBeTruthy()
      );
    });

    // isNew is read UNGUARDED by cm-app-grid, so its presence and default both matter.
    it('should default isNew to true when no existing row is supplied', () => {
      expect(buildSupportRow(fb, cv).get('isNew').value).toBeTrue();
    });

    it('should set isNew to false when hydrating from an existing row', () => {
      const row = buildSupportRow(fb, cv, {} as CriticalCareSupports);
      expect(row.get('isNew').value).toBeFalse();
    });

    // FieldID is the grid's dataKey for expand/collapse tracking.
    it('should default FieldID to 0 and honour an explicit fieldId', () => {
      expect(buildSupportRow(fb, cv).get('FieldID').value).toBe(0);
      expect(buildSupportRow(fb, cv, undefined, 7).get('FieldID').value).toBe(7);
    });

    it('should default Support to the empty-dictionary sentinel', () => {
      expect(buildSupportRow(fb, cv).get('Support').value).toEqual(emptyDict);
    });

    // Legacy's "no selection" is OID 0, which is why dictionaryRequiredValidator is used rather
    // than Validators.required (the sentinel object is truthy).
    it('should treat the empty-dictionary sentinel as invalid on the mandatory Support column', () => {
      const row = buildSupportRow(fb, cv);
      expect(row.get('Support').hasError('required')).toBeTrue();
    });

    it('should become valid on Support once a real term is selected', () => {
      const row = buildSupportRow(fb, cv);
      row.get('Support').setValue({ OID: 15, Code: 'VENT', Name: 'Ventilator' });
      expect(row.get('Support').valid).toBeTrue();
    });

    it('should require SupportStartDate (legacy grid IsMandatory)', () => {
      expect(buildSupportRow(fb, cv).get('SupportStartDate').hasError('required')).toBeTrue();
    });

    // D-9, user-directed 2026-08-13: the DESIGN marks End Date with an asterisk. Legacy has it
    // OPTIONAL, so this assertion is deliberately pinning the design decision, not legacy.
    it('should require SupportEndDate per D-9, even though legacy has it optional', () => {
      expect(buildSupportRow(fb, cv).get('SupportEndDate').hasError('required')).toBeTrue();
    });

    it('should flag SupportStartDate with invalid date syntax', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setValue('not-a-date');
      expect(row.get('SupportStartDate').hasError('dateSyntax')).toBeTrue();
    });

    it('should flag SupportEndDate with invalid date syntax', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportEndDate').setValue('not-a-date');
      expect(row.get('SupportEndDate').hasError('dateSyntax')).toBeTrue();
    });

    // The control-level ordering pair (notAfterOtherDateValidator / notBeforeOtherDateValidator) —
    // startNotAfterEndValidator does not exist in this branch.
    it('should flag SupportStartDate when it falls AFTER SupportEndDate', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportEndDate').setValue('01/10/2026');
      row.get('SupportStartDate').setValue('01/20/2026');
      expect(row.get('SupportStartDate').hasError('dateAfterEvent')).toBeTrue();
    });

    it('should flag SupportEndDate when it falls BEFORE SupportStartDate', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setValue('01/20/2026');
      row.get('SupportEndDate').setValue('01/10/2026');
      expect(row.get('SupportEndDate').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should accept a correctly ordered SupportStartDate / SupportEndDate pair', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      expect(row.get('SupportStartDate').hasError('dateAfterEvent')).toBeFalse();
      expect(row.get('SupportEndDate').hasError('dateBeforeEvent')).toBeFalse();
    });

    // CF-018: read-only in the UI (legacy MakeControlReadOnly) but PERSISTED. Disabled is what makes
    // the parent's getRawValue() override necessary.
    it('should build SupportTotalDays disabled, since it is computed rather than entered', () => {
      expect(buildSupportRow(fb, cv).get('SupportTotalDays').disabled).toBeTrue();
    });

    // D-9: no blocking validator on a disabled control — it would be unsatisfiable by construction.
    // NOTE: `.valid` is false on ANY disabled control (status is DISABLED, not VALID), so the meaningful
    // assertions are the absent validator and the absent errors, not `.valid`.
    it('should attach no blocking validator to SupportTotalDays', () => {
      const row = buildSupportRow(fb, cv);
      expect(row.get('SupportTotalDays').validator).toBeNull();
      expect(row.get('SupportTotalDays').errors).toBeNull();
    });

    // Regression: a validator here would make the ROW permanently invalid and unsubmittable, because
    // the user cannot type into a disabled control to satisfy it.
    it('should not let SupportTotalDays contribute invalidity to the row', () => {
      const row = buildSupportRow(fb, cv);
      row.get('Support').setValue({ OID: 15, Code: 'VENT', Name: 'Ventilator' });
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      expect(row.valid).toBeTrue();
    });

    it('should hydrate every field from an existing Supports row', () => {
      const existing = {
        Support: { OID: 15, Code: 'VENT', Name: 'Ventilator' },
        SupportStartDate: '01/10/2026',
        SupportEndDate: '01/20/2026',
        SupportTotalDays: '10',
      } as CriticalCareSupports;
      const row = buildSupportRow(fb, cv, existing, 3);
      expect(row.get('FieldID').value).toBe(3);
      expect(row.get('Support').value).toEqual(existing.Support);
      expect(row.get('SupportStartDate').value).toBe('01/10/2026');
      expect(row.get('SupportEndDate').value).toBe('01/20/2026');
      expect(row.get('SupportTotalDays').value).toBe('10');
      expect(row.get('isNew').value).toBeFalse();
    });

    // Nullish coalescing on every hydrated field — a partial server row must not produce undefined.
    it('should fall back to empty defaults when the existing row omits fields', () => {
      const row = buildSupportRow(fb, cv, {} as CriticalCareSupports, 1);
      expect(row.get('Support').value).toEqual(emptyDict);
      expect(row.get('SupportStartDate').value).toBe('');
      expect(row.get('SupportEndDate').value).toBe('');
      expect(row.get('SupportTotalDays').value).toBe('');
    });
  });

  // ===========================================================================
  // buildMonitorRow — structurally identical, Monitor* control names (CF-017)
  // ===========================================================================
  describe('buildMonitorRow', () => {
    it('should build every control the Monitors DTO and the grid require', () => {
      const row = buildMonitorRow(fb, cv);
      ['FieldID', 'Monitor', 'MonitorStartDate', 'MonitorEndDate', 'MonitorTotalDays', 'isNew'].forEach(
        (name) => expect(row.get(name)).withContext(name).toBeTruthy()
      );
    });

    // CF-017 — the two builders must NOT share control names, or the two grids would collide.
    it('should NOT carry any of the Support* control names', () => {
      const row = buildMonitorRow(fb, cv);
      expect(row.get('Support')).toBeNull();
      expect(row.get('SupportStartDate')).toBeNull();
      expect(row.get('SupportEndDate')).toBeNull();
      expect(row.get('SupportTotalDays')).toBeNull();
    });

    it('should default isNew to true when no existing row is supplied', () => {
      expect(buildMonitorRow(fb, cv).get('isNew').value).toBeTrue();
    });

    it('should set isNew to false when hydrating from an existing row', () => {
      expect(buildMonitorRow(fb, cv, {} as CriticalCareMonitors).get('isNew').value).toBeFalse();
    });

    it('should default FieldID to 0 and honour an explicit fieldId', () => {
      expect(buildMonitorRow(fb, cv).get('FieldID').value).toBe(0);
      expect(buildMonitorRow(fb, cv, undefined, 9).get('FieldID').value).toBe(9);
    });

    it('should treat the empty-dictionary sentinel as invalid on the mandatory Monitor column', () => {
      expect(buildMonitorRow(fb, cv).get('Monitor').hasError('required')).toBeTrue();
    });

    it('should become valid on Monitor once a real term is selected', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('Monitor').setValue({ OID: 14, Code: 'ECG', Name: 'Cardiac Monitor' });
      expect(row.get('Monitor').valid).toBeTrue();
    });

    it('should require MonitorStartDate (legacy grid IsMandatory)', () => {
      expect(buildMonitorRow(fb, cv).get('MonitorStartDate').hasError('required')).toBeTrue();
    });

    // D-9 again — design-required, legacy optional.
    it('should require MonitorEndDate per D-9, even though legacy has it optional', () => {
      expect(buildMonitorRow(fb, cv).get('MonitorEndDate').hasError('required')).toBeTrue();
    });

    it('should flag MonitorStartDate with invalid date syntax', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorStartDate').setValue('not-a-date');
      expect(row.get('MonitorStartDate').hasError('dateSyntax')).toBeTrue();
    });

    it('should flag MonitorEndDate with invalid date syntax', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorEndDate').setValue('not-a-date');
      expect(row.get('MonitorEndDate').hasError('dateSyntax')).toBeTrue();
    });

    it('should flag MonitorStartDate when it falls AFTER MonitorEndDate', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorEndDate').setValue('02/01/2026');
      row.get('MonitorStartDate').setValue('02/15/2026');
      expect(row.get('MonitorStartDate').hasError('dateAfterEvent')).toBeTrue();
    });

    it('should flag MonitorEndDate when it falls BEFORE MonitorStartDate', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorStartDate').setValue('02/15/2026');
      row.get('MonitorEndDate').setValue('02/01/2026');
      expect(row.get('MonitorEndDate').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should accept a correctly ordered MonitorStartDate / MonitorEndDate pair', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorStartDate').setValue('02/01/2026');
      row.get('MonitorEndDate').setValue('02/15/2026');
      expect(row.get('MonitorStartDate').hasError('dateAfterEvent')).toBeFalse();
      expect(row.get('MonitorEndDate').hasError('dateBeforeEvent')).toBeFalse();
    });

    // CF-018 — persisted at ServerClasses.vb:942, same obligation as SupportTotalDays.
    it('should build MonitorTotalDays disabled, since it is computed rather than entered', () => {
      expect(buildMonitorRow(fb, cv).get('MonitorTotalDays').disabled).toBeTrue();
    });

    it('should attach no blocking validator to MonitorTotalDays', () => {
      const row = buildMonitorRow(fb, cv);
      expect(row.get('MonitorTotalDays').validator).toBeNull();
      expect(row.get('MonitorTotalDays').errors).toBeNull();
    });

    it('should not let MonitorTotalDays contribute invalidity to the row', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('Monitor').setValue({ OID: 14, Code: 'ECG', Name: 'Cardiac Monitor' });
      row.get('MonitorStartDate').setValue('02/01/2026');
      row.get('MonitorEndDate').setValue('02/15/2026');
      expect(row.valid).toBeTrue();
    });

    it('should hydrate every field from an existing Monitors row', () => {
      const existing = {
        Monitor: { OID: 14, Code: 'ECG', Name: 'Cardiac Monitor' },
        MonitorStartDate: '02/01/2026',
        MonitorEndDate: '02/15/2026',
        MonitorTotalDays: '14',
      } as CriticalCareMonitors;
      const row = buildMonitorRow(fb, cv, existing, 4);
      expect(row.get('FieldID').value).toBe(4);
      expect(row.get('Monitor').value).toEqual(existing.Monitor);
      expect(row.get('MonitorStartDate').value).toBe('02/01/2026');
      expect(row.get('MonitorEndDate').value).toBe('02/15/2026');
      expect(row.get('MonitorTotalDays').value).toBe('14');
      expect(row.get('isNew').value).toBeFalse();
    });

    it('should fall back to empty defaults when the existing row omits fields', () => {
      const row = buildMonitorRow(fb, cv, {} as CriticalCareMonitors, 1);
      expect(row.get('Monitor').value).toEqual(emptyDict);
      expect(row.get('MonitorStartDate').value).toBe('');
      expect(row.get('MonitorEndDate').value).toBe('');
      expect(row.get('MonitorTotalDays').value).toBe('');
    });
  });

  // ===========================================================================
  // criticalCareDateLOS — the faithful port of legacy DateLOS (Utilities.vb:429-447).
  //
  // This is the divergence the static deep compare caught: the SHARED helper
  // Utilities.calculateDays() gives 0 for a same-day range (legacy gives 1) and a NEGATIVE number for
  // an inverted range (legacy clamps to 0). Both cases are pinned below.
  // ===========================================================================
  describe('criticalCareDateLOS', () => {
    it('should return an empty string when start is missing', () => {
      expect(criticalCareDateLOS('', '01/20/2026')).toBe('');
    });

    it('should return an empty string when end is missing', () => {
      expect(criticalCareDateLOS('01/10/2026', '')).toBe('');
    });

    it('should return an empty string when both are missing', () => {
      expect(criticalCareDateLOS('', '')).toBe('');
    });

    it('should return an empty string when start is null or undefined', () => {
      expect(criticalCareDateLOS(null, '01/20/2026')).toBe('');
      expect(criticalCareDateLOS(undefined, '01/20/2026')).toBe('');
    });

    it('should return an empty string when end is null or undefined', () => {
      expect(criticalCareDateLOS('01/10/2026', null)).toBe('');
      expect(criticalCareDateLOS('01/10/2026', undefined)).toBe('');
    });

    it('should return an empty string when start cannot be parsed', () => {
      expect(criticalCareDateLOS('not-a-date', '01/20/2026')).toBe('');
    });

    it('should return an empty string when end cannot be parsed', () => {
      expect(criticalCareDateLOS('01/10/2026', 'not-a-date')).toBe('');
    });

    // THE same-day case: legal and reachable (admitted and discharged on one day). Legacy DateLOS
    // gives 1; Utilities.calculateDays() would give 0 and silently store a value no legacy record holds.
    it('should return "1" for a same-day range, matching legacy DateLOS rather than calculateDays', () => {
      expect(criticalCareDateLOS('01/10/2026', '01/10/2026')).toBe('1');
    });

    it('should count a one-day range as "1"', () => {
      expect(criticalCareDateLOS('01/10/2026', '01/11/2026')).toBe('1');
    });

    it('should count a multi-day range as the calendar day difference', () => {
      expect(criticalCareDateLOS('01/10/2026', '01/20/2026')).toBe('10');
    });

    it('should count a range spanning a month boundary', () => {
      expect(criticalCareDateLOS('01/25/2026', '02/05/2026')).toBe('11');
    });

    it('should count a range spanning a year boundary', () => {
      expect(criticalCareDateLOS('12/25/2025', '01/05/2026')).toBe('11');
    });

    // Legacy clamps rather than storing a negative. Validation now blocks this, but the clamp is
    // the documented legacy behaviour and must survive.
    it('should clamp an inverted range to "0" rather than returning a negative number', () => {
      expect(criticalCareDateLOS('01/20/2026', '01/10/2026')).toBe('0');
    });

    it('should clamp a one-day inverted range to "0"', () => {
      expect(criticalCareDateLOS('01/11/2026', '01/10/2026')).toBe('0');
    });

    // Day counting is done on UTC-normalised date PARTS, so a DST transition inside the range cannot
    // turn 24h into 23h and truncate a day away. Legacy is immune by construction (.NET Date subtraction).
    it('should count exact calendar days across a spring-forward DST boundary', () => {
      // 2026-03-08 is the US spring-forward date, so 03/07 -> 03/09 is only 47 real hours.
      expect(criticalCareDateLOS('03/07/2026', '03/09/2026')).toBe('2');
    });

    it('should count exact calendar days across a fall-back DST boundary', () => {
      // 2026-11-01 is the US fall-back date, so 10/31 -> 11/02 is 49 real hours.
      expect(criticalCareDateLOS('10/31/2026', '11/02/2026')).toBe('2');
    });

    it('should ignore the time-of-day component and count whole calendar days', () => {
      expect(criticalCareDateLOS('01/10/2026 23:59', '01/11/2026 00:01')).toBe('1');
    });

    // Legacy persists both fields as String, and '' (not 0, not null) is its empty state.
    it('should return a string, never a number', () => {
      expect(typeof criticalCareDateLOS('01/10/2026', '01/20/2026')).toBe('string');
      expect(typeof criticalCareDateLOS('', '')).toBe('string');
    });
  });

  // ===========================================================================
  // recomputeRowDays — CF-018 for a grid row, reproducing legacy DaysCalc (:1396-1418)
  // ===========================================================================
  describe('recomputeRowDays', () => {
    let row: UntypedFormGroup;

    beforeEach(() => {
      row = buildSupportRow(fb, cv);
    });

    const recompute = (target: UntypedFormGroup = row): void =>
      recomputeRowDays(target, 'SupportStartDate', 'SupportEndDate', 'SupportTotalDays');

    // DaysCalc branch 1: Start empty -> '' (the row shows nothing).
    it('should write an empty string when Start Date is empty', () => {
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('');
    });

    it('should write an empty string when both dates are empty', () => {
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('');
    });

    // DaysCalc branch 2: End empty -> Start..TODAY ("if no end date, assume today", :1405-1408).
    it('should substitute TODAY for an empty End Date', () => {
      row.get('SupportStartDate').setValue(daysFromToday(-5));
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('5');
    });

    it('should give "1" when Start Date is today and End Date is empty (same-day rule)', () => {
      row.get('SupportStartDate').setValue(daysFromToday(0));
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('1');
    });

    // DaysCalc branch 3: both populated -> Start..End.
    it('should compute Start..End when both dates are populated', () => {
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('10');
    });

    it('should compute "1" for a same-day populated range', () => {
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/10/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('1');
    });

    // The recompute must write onto the DTO-mapped control even though it is DISABLED — that is the
    // whole of CF-018's first half. getRawValue() then picks it up.
    it('should write onto the DISABLED SupportTotalDays control, not skip it', () => {
      expect(row.get('SupportTotalDays').disabled).toBeTrue();
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/15/2026');
      recompute();
      expect(row.getRawValue().SupportTotalDays).toBe('5');
    });

    // { emitEvent: false } keeps the write from re-entering the subscription that fired it.
    it('should write with emitEvent false so it cannot re-enter the firing subscription', () => {
      const spy = jasmine.createSpy('valueChanges');
      row.get('SupportTotalDays').valueChanges.subscribe(spy);
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('10');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should overwrite a previously computed value when the dates change', () => {
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('10');
      row.get('SupportEndDate').setValue('01/15/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('5');
    });

    it('should blank a previously computed value when Start Date is cleared', () => {
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      row.get('SupportStartDate').setValue('');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('');
    });

    it('should work identically on a Monitors row', () => {
      const monitorRow = buildMonitorRow(fb, cv);
      monitorRow.get('MonitorStartDate').setValue('02/01/2026');
      monitorRow.get('MonitorEndDate').setValue('02/15/2026');
      recomputeRowDays(monitorRow, 'MonitorStartDate', 'MonitorEndDate', 'MonitorTotalDays');
      expect(monitorRow.getRawValue().MonitorTotalDays).toBe('14');
    });

    // Optional-chaining guards — the handler can fire before a row exists.
    it('should not throw when the row is null', () => {
      expect(() => recomputeRowDays(null, 'SupportStartDate', 'SupportEndDate', 'SupportTotalDays')).not.toThrow();
    });

    it('should not throw when the row is undefined', () => {
      expect(() =>
        recomputeRowDays(undefined, 'SupportStartDate', 'SupportEndDate', 'SupportTotalDays')
      ).not.toThrow();
    });

    it('should not throw when a named control does not exist on the row', () => {
      expect(() => recomputeRowDays(row, 'NoSuchStart', 'NoSuchEnd', 'NoSuchTotal')).not.toThrow();
    });

    it('should leave the total untouched when only the total control name is wrong', () => {
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      recomputeRowDays(row, 'SupportStartDate', 'SupportEndDate', 'NoSuchTotal');
      expect(row.get('SupportTotalDays').value).toBe('');
    });

    // The ?? '' fallbacks: a control holding null must behave as empty, not as the string 'null'.
    it('should treat a null Start Date control value as empty', () => {
      row.get('SupportStartDate').setValue(null);
      row.get('SupportEndDate').setValue('01/20/2026');
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('');
    });

    it('should treat a null End Date control value as an empty End Date and assume today', () => {
      row.get('SupportStartDate').setValue(daysFromToday(-3));
      row.get('SupportEndDate').setValue(null);
      recompute();
      expect(row.get('SupportTotalDays').value).toBe('3');
    });
  });
});
