import { FormBuilder, UntypedFormArray } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  buildDocumentListRow,
  buildExpenseAmountRow,
  buildExpenseRow,
  buildOffWorkRow,
  buildRestrictionRow,
} from './workers-compensation-row-builders';

describe('workers-compensation-row-builders', () => {
  let fb: FormBuilder;
  let cv: CMValidators;

  beforeEach(() => {
    fb = new FormBuilder();
    cv = new CMValidators();
  });

  // verifies buildOffWorkRow produces the Off-Work Days grid row shape (Start/End/computed Days/free-entry Time Lost)
  describe('buildOffWorkRow', () => {
    it('should create a form group with DateFrom, DateTo, ComputedDays, and Duration controls', () => {
      const row = buildOffWorkRow(fb, cv);

      expect(row.get('DateFrom')).toBeTruthy();
      expect(row.get('DateTo')).toBeTruthy();
      expect(row.get('ComputedDays')).toBeTruthy();
      expect(row.get('Duration')).toBeTruthy();
    });

    it('should default all controls to empty string', () => {
      const row = buildOffWorkRow(fb, cv);

      expect(row.get('DateFrom').value).toEqual('');
      expect(row.get('DateTo').value).toEqual('');
      expect(row.get('ComputedDays').value).toEqual('');
      expect(row.get('Duration').value).toEqual('');
    });

    // ComputedDays must be disabled (read-only, derived from Start/End) while Duration (Time Lost) stays free-entry
    it('should disable ComputedDays (read-only, computed) but leave Duration enabled (free-entry)', () => {
      const row = buildOffWorkRow(fb, cv);

      expect(row.get('ComputedDays').disabled).toBeTrue();
      expect(row.get('Duration').disabled).toBeFalse();
    });

    it('should flag an invalid DateFrom via the date-syntax validator', () => {
      const row = buildOffWorkRow(fb, cv);

      row.get('DateFrom').setValue('!!!');

      expect(row.get('DateFrom').valid).toBeFalse();
    });

    it('should accept a syntactically valid DateFrom', () => {
      const row = buildOffWorkRow(fb, cv);

      row.get('DateFrom').setValue('01/01/2024');

      expect(row.get('DateFrom').valid).toBeTrue();
    });
  });

  // verifies buildRestrictionRow produces the Restricted Days grid row shape (mirrors Off-Work but with Restriction-prefixed field names)
  describe('buildRestrictionRow', () => {
    it('should create a form group with RestrictionFromDate, RestrictionToDate, RestrictionComputedDays, and RestrictionDuration controls', () => {
      const row = buildRestrictionRow(fb, cv);

      expect(row.get('RestrictionFromDate')).toBeTruthy();
      expect(row.get('RestrictionToDate')).toBeTruthy();
      expect(row.get('RestrictionComputedDays')).toBeTruthy();
      expect(row.get('RestrictionDuration')).toBeTruthy();
    });

    it('should disable RestrictionComputedDays (read-only, computed) but leave RestrictionDuration enabled (free-entry)', () => {
      const row = buildRestrictionRow(fb, cv);

      expect(row.get('RestrictionComputedDays').disabled).toBeTrue();
      expect(row.get('RestrictionDuration').disabled).toBeFalse();
    });

    it('should flag an invalid RestrictionToDate via the date-syntax validator', () => {
      const row = buildRestrictionRow(fb, cv);

      row.get('RestrictionToDate').setValue('!!!');

      expect(row.get('RestrictionToDate').valid).toBeFalse();
    });

    it('should accept a syntactically valid RestrictionToDate', () => {
      const row = buildRestrictionRow(fb, cv);

      row.get('RestrictionToDate').setValue('12/31/2024');

      expect(row.get('RestrictionToDate').valid).toBeTrue();
    });
  });

  // verifies buildExpenseRow produces the parent Expenses grid row (Item/Source dictionaries, computed Total, child Amount[] array)
  describe('buildExpenseRow', () => {
    it('should create a form group with Item, Source, Total, and an Amount FormArray', () => {
      const row = buildExpenseRow(fb);

      expect(row.get('Item')).toBeTruthy();
      expect(row.get('Source')).toBeTruthy();
      expect(row.get('Total')).toBeTruthy();
      expect(row.get('Amount')).toBeTruthy();
    });

    it('should default Item and Source to an empty dictionary entry', () => {
      const row = buildExpenseRow(fb);

      expect(row.get('Item').value).toEqual({ OID: 0, Code: '', Name: '' });
      expect(row.get('Source').value).toEqual({ OID: 0, Code: '', Name: '' });
    });

    // Total (Expense Amount) is a read-only computed sum of the child Amount rows, so it must be disabled
    it('should disable the Total control (computed line total, read-only)', () => {
      const row = buildExpenseRow(fb);

      expect(row.get('Total').disabled).toBeTrue();
    });

    it('should start the Amount detail FormArray empty', () => {
      const row = buildExpenseRow(fb);

      expect((row.get('Amount') as import('@angular/forms').UntypedFormArray).length).toEqual(0);
    });
  });

  // verifies buildExpenseAmountRow produces the child expense-detail row (Date/Amount/Files)
  describe('buildExpenseAmountRow', () => {
    it('should create a form group with DateOfExpenditure, Amount, and a Files FormArray', () => {
      const row = buildExpenseAmountRow(fb, cv);

      expect(row.get('DateOfExpenditure')).toBeTruthy();
      expect(row.get('Amount')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should leave Amount enabled (free-entry currency)', () => {
      const row = buildExpenseAmountRow(fb, cv);

      expect(row.get('Amount').disabled).toBeFalse();
    });

    it('should start the Files FormArray empty', () => {
      const row = buildExpenseAmountRow(fb, cv);

      expect((row.get('Files') as import('@angular/forms').UntypedFormArray).length).toEqual(0);
    });

    it('should flag an invalid DateOfExpenditure via the date-syntax validator', () => {
      const row = buildExpenseAmountRow(fb, cv);

      row.get('DateOfExpenditure').setValue('!!!');

      expect(row.get('DateOfExpenditure').valid).toBeFalse();
    });

    it('should accept a syntactically valid DateOfExpenditure', () => {
      const row = buildExpenseAmountRow(fb, cv);

      row.get('DateOfExpenditure').setValue('06/15/2024');

      expect(row.get('DateOfExpenditure').valid).toBeTrue();
    });

    it('should flag an Amount value exceeding the currency max-length/format constraint', () => {
      const row = buildExpenseAmountRow(fb, cv);

      row.get('Amount').setValue('1'.repeat(20));

      expect(row.get('Amount').valid).toBeFalse();
    });

    it('should accept a valid currency Amount value', () => {
      const row = buildExpenseAmountRow(fb, cv);

      row.get('Amount').setValue('123.45');

      expect(row.get('Amount').valid).toBeTrue();
    });
  });

  // verifies buildDocumentListRow produces the Documents-panel row slot used to hydrate a relaunched
  // pill's stored rows. The shape must stay key-for-key identical to the group
  // DocumentListComponent.createFormArrayFromItems builds, because that component clears and
  // repopulates the same array from the API when the panel opens.
  describe('buildDocumentListRow', () => {
    /** The exact control set DocumentListComponent.createFormArrayFromItems builds
     *  (document-list.component.ts:658-672). A drift on either side leaves the grid reading undefined
     *  on rows seeded here, so the key set is asserted rather than only spot-checked. */
    const expectedControls = [
      'FieldID',
      'DocumentName',
      'SentDate',
      'SentBy',
      'DocumentComment',
      'DocumentOID',
      'Files',
      'Document',
      'DisplayFields',
      'Function',
      'Patient',
      'Encounter',
      'IsInquiryOnly',
    ];

    it('should create exactly the control set the Documents panel grid binds to', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(Object.keys(row.controls).sort()).toEqual([...expectedControls].sort());
    });

    it('should default DocumentOID to 0 so an unsaved row does not look like a persisted document', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(row.get('DocumentOID').value).toEqual(0);
    });

    it('should default IsInquiryOnly to false so the seeded row stays editable', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(row.get('IsInquiryOnly').value).toBeFalse();
    });

    it('should default the text controls to empty string', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(row.get('DocumentName').value).toEqual('');
      expect(row.get('SentDate').value).toEqual('');
      expect(row.get('SentBy').value).toEqual('');
      expect(row.get('DocumentComment').value).toEqual('');
    });

    // Files is a FormArray (not a control) so pushFilePlaceholders can add one slot per stored
    // attachment before patchValue runs.
    it('should expose Files as an empty FormArray', () => {
      const row = buildDocumentListRow(fb, cv);
      const files = row.get('Files') as UntypedFormArray;

      expect(files instanceof UntypedFormArray).toBeTrue();
      expect(files.length).toEqual(0);
    });

    it('should leave every control enabled so a restored row can still be edited', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(row.enabled).toBeTrue();
    });

    // DocumentComment carries the same cache-character validator the panel applies, so an invalid
    // restored comment still blocks the save after a pill switch.
    it('should flag a DocumentComment containing an invalid cache character', () => {
      const row = buildDocumentListRow(fb, cv);

      row.get('DocumentComment').setValue('bad ^ comment');

      expect(row.get('DocumentComment').valid).toBeFalse();
      expect(row.get('DocumentComment').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should accept a DocumentComment with no invalid cache characters', () => {
      const row = buildDocumentListRow(fb, cv);

      row.get('DocumentComment').setValue('a normal comment');

      expect(row.get('DocumentComment').valid).toBeTrue();
    });

    it('should not mark any control required (a blank restored row must not block the save)', () => {
      const row = buildDocumentListRow(fb, cv);

      expect(row.valid).toBeTrue();
    });
  });
});
