import { FormBuilder, UntypedFormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  EmployeeHealthTabHeaders,
  EmployeeHealthTabs,
  GetEmployeeHealthTabReference,
} from 'src/cm-model/employee-health';
import { buildEmployeeHealthRow } from './employee-health-row-builders';

/** Contract tests for the Employee Health tab/field mapping.
 *
 *  `GetEmployeeHealthTabReference()` is what `ModuleComponent` uses to route a validation failure to
 *  the tab that owns the offending field, and `EmployeeHealthTabs`/`EmployeeHealthTabHeaders` are what
 *  `getFirstInvalidTabIndex()` walks to pick the tab to open. A tab reorganisation (moving a grid to a
 *  different tab, merging two tabs, dropping one) has to update all three in step; updating only some
 *  of them fails silently — the form still saves, it just stops navigating to the invalid field.
 *
 *  The self-consistency specs below are deliberately written against the *shape* of the mapping rather
 *  than its current contents, so they keep their value after the mapping is legitimately changed. The
 *  one snapshot spec pins today's field->tab assignment so a move shows up as an explicit, reviewed
 *  test edit rather than an invisible behaviour change. */
describe('employee-health tab reference', () => {
  let fb: FormBuilder;
  let cv: CMValidators;

  /** The string keys of a numeric enum, excluding its reverse numeric mappings. */
  const enumNames = (e: object): string[] => Object.keys(e).filter((k) => Number.isNaN(Number(k)));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [CMValidators] });
    fb = new FormBuilder();
    cv = TestBed.inject(CMValidators);
  });

  describe('tab enums', () => {
    // getFirstInvalidTabIndex() derives its 1-based tab index from Object.keys(EmployeeHealthTabHeaders)
    // while ModuleComponent.addInvalidTab() keys invalidTabAndFields off EmployeeHealthTabs' key names.
    // The two only line up while both enums declare the same names in the same order.
    it('should declare the same tab keys, in the same order, in EmployeeHealthTabs and EmployeeHealthTabHeaders', () => {
      expect(enumNames(EmployeeHealthTabs)).toEqual(enumNames(EmployeeHealthTabHeaders));
    });

    it('should number EmployeeHealthTabs sequentially from 0 so ByField values double as tab indices', () => {
      enumNames(EmployeeHealthTabs).forEach((name, index) => {
        expect(EmployeeHealthTabs[name]).toEqual(index);
      });
    });

    it('should give every tab a non-empty display label', () => {
      enumNames(EmployeeHealthTabHeaders).forEach((name) => {
        expect(EmployeeHealthTabHeaders[name]).toBeTruthy();
      });
    });
  });

  describe('ByField / ByTab self-consistency', () => {
    it('should map every ByField entry to a declared EmployeeHealthTabs member', () => {
      const validIndices = enumNames(EmployeeHealthTabs).map((name) => EmployeeHealthTabs[name]);

      Object.entries(GetEmployeeHealthTabReference().ByField).forEach(([field, tab]) => {
        expect(validIndices)
          .withContext(`ByField.${field} points at an unknown tab`)
          .toContain(tab as number);
      });
    });

    it('should key ByTab off EmployeeHealthTabHeaders display labels', () => {
      const labels = enumNames(EmployeeHealthTabHeaders).map((name) => EmployeeHealthTabHeaders[name]);

      Object.keys(GetEmployeeHealthTabReference().ByTab).forEach((tabLabel) => {
        expect(labels).withContext(`ByTab["${tabLabel}"] is not a tab header`).toContain(tabLabel);
      });
    });

    // A half-finished move typically leaves the field on its old tab in one direction and the new tab
    // in the other, which this catches even though the individual entries all look valid.
    it('should be a mutual inverse — every ByTab field maps back to that same tab in ByField', () => {
      const { ByField, ByTab } = GetEmployeeHealthTabReference();

      Object.entries(ByTab as Record<string, string[]>).forEach(([tabLabel, fields]) => {
        const tabName = enumNames(EmployeeHealthTabHeaders).find(
          (name) => EmployeeHealthTabHeaders[name] === tabLabel
        );

        fields.forEach((field) => {
          expect(ByField[`${field}`])
            .withContext(`ByTab["${tabLabel}"] lists ${field}, but ByField sends it elsewhere`)
            .toEqual(EmployeeHealthTabs[tabName]);
        });
      });
    });

    it('should list every ByField field under its tab in ByTab', () => {
      const { ByField, ByTab } = GetEmployeeHealthTabReference();

      Object.entries(ByField as Record<string, number>).forEach(([field, tab]) => {
        const tabLabel = EmployeeHealthTabHeaders[enumNames(EmployeeHealthTabs)[tab]];

        expect(ByTab[`${tabLabel}`] ?? [])
          .withContext(`ByField.${field} points at "${tabLabel}", which does not list it back`)
          .toContain(field);
      });
    });

    // Guards against a grid array being renamed on the form but not in the map: buildEmployeeHealthRow
    // silently returns an empty group for an unrecognised array name, so a stale key here produces a
    // grid that never renders any fields rather than an error.
    it('should name a grid array that buildEmployeeHealthRow still recognises for every array-backed field', () => {
      const { ByField } = GetEmployeeHealthTabReference();
      // EmployeeHealthComments is an episode-level control, not a grid array.
      const gridFields = Object.keys(ByField).filter((field) => field !== 'EmployeeHealthComments');

      gridFields.forEach((arrayName) => {
        const row: UntypedFormGroup = buildEmployeeHealthRow(arrayName, fb, cv);

        expect(Object.keys(row.controls).length)
          .withContext(`buildEmployeeHealthRow fell through to the empty default for "${arrayName}"`)
          .toBeGreaterThan(0);
      });
    });
  });

  // Snapshot of today's assignment. A tab refactor is expected to change this spec — the point is that
  // it has to be changed deliberately, alongside the map, rather than drifting unnoticed.
  describe('current field -> tab assignment', () => {
    it('should assign each grid to its present tab', () => {
      expect(GetEmployeeHealthTabReference().ByField).toEqual({
        Medications: EmployeeHealthTabs.Medical,
        Allergies: EmployeeHealthTabs.Medical,
        PastHistory: EmployeeHealthTabs.Medical,
        Visits: EmployeeHealthTabs.Medical,
        Risks: EmployeeHealthTabs.Medical,
        EmployeeHealthComments: EmployeeHealthTabs.Medical,
        Immunizations: EmployeeHealthTabs.ImmunizationsTesting,
        StdDxTests: EmployeeHealthTabs.ImmunizationsTesting,
        Injuries: EmployeeHealthTabs.Injuries,
        CommunicableExposures: EmployeeHealthTabs.Exposures,
        EnvironmentalExposures: EmployeeHealthTabs.Exposures,
        Followup: EmployeeHealthTabs.FollowupInterviews,
        Interviews: EmployeeHealthTabs.FollowupInterviews,
      });
    });

    it('should expose the 6 tabs in their present order', () => {
      expect(enumNames(EmployeeHealthTabs)).toEqual([
        'Medical',
        'ImmunizationsTesting',
        'Exposures',
        'Injuries',
        'FollowupInterviews',
        'UserFields',
      ]);
    });
  });
});
