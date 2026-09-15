import { AbstractControl, FormBuilder, UntypedFormGroup, ValidatorFn, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { defaultExpandableRowMenuItems, duplicateFormGroupRow, withRowId } from 'src/cm-core/classes/expandable-row';

/** Empty Dictionary Entry used by every dictionary-backed row control. */
const emptyDictEntry = { OID: 0, Code: '', Name: '' };

/** Re-exported from the shared `cm-eh-expandable-grid` home (`cm-core/classes/expandable-row.ts`) now
 *  that WC's Treatment tab also builds `_rowId`-stamped rows for that grid — kept here too so existing
 *  Employee Health imports don't need to change. */
export { withRowId };

/** Row-action menu shown by `sympl-quick-menu` (see `common-components.md`) on every Employee Health
 *  grid row — Duplicate + Delete, the modern analog of legacy MGrid's Cut+Paste (AB#1711218). */
export const employeeHealthRowMenuItems = defaultExpandableRowMenuItems;

/** Deep-clones a row's controls (incl. nested FormArrays), preserving validators. Shared by every
 *  Employee Health grid's `duplicateRow`, mirroring `avoidable-denied/grid/grid.component.ts:474-524`. */
export const duplicateEmployeeHealthRow = (fb: FormBuilder, originalFormGroup: UntypedFormGroup): UntypedFormGroup =>
  duplicateFormGroupRow(fb, originalFormGroup);

/** Conditional mandatory: Person Interviewed required when Date OR Time entered. */
export const personInterviewedRequired = (): ValidatorFn => {
  return (group: AbstractControl): { [key: string]: boolean } | null => {
    const date = group.get('DateOfInterview')?.value;
    const time = group.get('TimeOfInterview')?.value;
    const person = group.get('PersonInterviewed')?.value;
    if ((date || time) && !person) {
      return { personInterviewedRequired: true };
    }
    return null;
  };
};

const buildImmunizationRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return withRowId(
    fb.group({
      Immunization: emptyDictEntry,
      DateOfImmunization: ['', cv.dateSyntaxValidator()],
      FollowUpAction: emptyDictEntry,
      FollowUpDate: ['', cv.dateSyntaxValidator()],
      AdministeredBy: emptyDictEntry,
      Manufacturer: emptyDictEntry,
      Route: emptyDictEntry,
      LotNo: ['', cv.noInvalidCacheCharacters()],
      Site: emptyDictEntry,
      ExpirationDate: ['', cv.dateSyntaxValidator()],
      Comments: ['', cv.noInvalidCacheCharacters()],
      Files: fb.array([]),
    })
  );
};

/** Diagnostic Testing grid — reduced to the 4 Figma-confirmed columns (Test, Date, Result [=FinalResult],
 * Follow-up Date). `ResultDate` and `FollowUpAction` are dropped entirely per the product-confirmed
 * decision (design-risk-emplhealth-tabs.md); this is an Angular-only model change — the WebAPI DTO /
 * `ServerClasses.vb` round-trip for these two fields is untouched, so a save will simply stop sending them. */
const buildStdDxTestRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return withRowId(
    fb.group({
      Test: emptyDictEntry,
      DateOfTest: ['', cv.dateSyntaxValidator()],
      FinalResult: emptyDictEntry,
      FollowUpDate: ['', cv.dateSyntaxValidator()],
      AnatomicSite: emptyDictEntry,
      Comments: ['', cv.noInvalidCacheCharacters()],
      Files: fb.array([]),
    })
  );
};

const buildInjuryRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return withRowId(
    fb.group({
      Event: emptyDictEntry,
      EventDate: ['', cv.dateSyntaxValidator()],
      AnatomicSite: emptyDictEntry,
      Comments: ['', cv.noInvalidCacheCharacters()],
      EventNo: [''],
      EventLocation: emptyDictEntry,
      WitnesstoEvent: [''],
      ManagerNotified: [''],
      ManagerName: emptyDictEntry,
      NeededToLeaveWork: [''],
      MedicalTreatmentNecessary: [''],
      Location: emptyDictEntry,
      Files: fb.array([]),
    })
  );
};

const buildCommunicableExposureRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return withRowId(
    fb.group({
      Type: emptyDictEntry,
      DateOfExposure: ['', cv.dateSyntaxValidator()],
      Result: emptyDictEntry,
      FollowUpAction: emptyDictEntry,
      FollowUpDate: ['', cv.dateSyntaxValidator()],
      Patient: ['', cv.noInvalidCacheCharacters()],
      Test: emptyDictEntry,
      Location: emptyDictEntry,
      TestDate: ['', cv.dateSyntaxValidator()],
      ResultDate: ['', cv.dateSyntaxValidator()],
      TransmissionMode: emptyDictEntry,
      TestResult: emptyDictEntry,
      Comments: ['', cv.noInvalidCacheCharacters()],
      Files: fb.array([]),
    })
  );
};

const buildEnvironmentalExposureRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return fb.group(
    {
      Exposure: emptyDictEntry,
      Location: emptyDictEntry,
      DateFrom: ['', cv.dateSyntaxValidator()],
      DateTo: ['', cv.dateSyntaxValidator()],
      Files: fb.array([]),
    },
    { validators: cv.startNotAfterEndValidator('DateFrom', 'DateTo', 'To Date cannot be before From Date.') }
  );
};

const buildInterviewRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  return withRowId(
    fb.group(
      {
        DateOfInterview: ['', cv.dateSyntaxValidator()],
        TimeOfInterview: ['', cv.validateTime()],
        PersonInterviewed: ['', [Validators.maxLength(40), cv.noInvalidCacheCharacters()]],
        InterviewNotes: ['', cv.noInvalidCacheCharacters()],
        Files: fb.array([]),
      },
      { validators: personInterviewedRequired() }
    )
  );
};

/** buildEmployeeHealthRow returns a fresh row FormGroup for the given Employee Health grid array.
 *  Shared by the parent (hydrate) and the tab children (runtime add) so row shape stays identical. */
export const buildEmployeeHealthRow = (arrayName: string, fb: FormBuilder, cv: CMValidators): UntypedFormGroup => {
  switch (arrayName) {
    case 'Medications':
      return fb.group({ Medication: emptyDictEntry });
    case 'Allergies':
      return fb.group({ Allergy: emptyDictEntry });
    case 'Immunizations':
      return buildImmunizationRow(fb, cv);
    case 'PastHistory':
      return fb.group({ PastHistory: emptyDictEntry, Restriction: emptyDictEntry });
    case 'Visits':
      return fb.group({
        Visit: emptyDictEntry,
        DateOfVisit: ['', cv.dateSyntaxValidator()],
        Disposition: emptyDictEntry,
      });
    case 'Risks':
      return fb.group(
        {
          Risk: emptyDictEntry,
          DateRiskStarts: ['', cv.dateSyntaxValidator()],
          DateRiskEnds: ['', cv.dateSyntaxValidator()],
        },
        {
          validators: cv.startNotAfterEndValidator(
            'DateRiskStarts',
            'DateRiskEnds',
            'End Date cannot be before Start Date.'
          ),
        }
      );
    case 'StdDxTests':
      return buildStdDxTestRow(fb, cv);
    case 'Injuries':
      return buildInjuryRow(fb, cv);
    case 'CommunicableExposures':
      return buildCommunicableExposureRow(fb, cv);
    case 'EnvironmentalExposures':
      return buildEnvironmentalExposureRow(fb, cv);
    case 'Followup':
      return fb.group({
        Followup: ['', [Validators.maxLength(75), cv.noInvalidCacheCharacters()]],
        DateOfFollowup: ['', cv.dateSyntaxValidator()],
      });
    case 'Interviews':
      return buildInterviewRow(fb, cv);
    default:
      return fb.group({});
  }
};
