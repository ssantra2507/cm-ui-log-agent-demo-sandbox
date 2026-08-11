import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { MemberRelationsReferralsGridComponent } from './referrals-grid.component';
import { MemberRelReferralTab } from '../member-relations.component';

describe('MemberRelationsReferralsGridComponent', () => {
  let component: MemberRelationsReferralsGridComponent;
  let fixture: ComponentFixture<MemberRelationsReferralsGridComponent>;
  let fb: UntypedFormBuilder;

  /** The descriptor every referral tab is driven from - mirrors the Department entry in member-relations.component.ts. */
  const referralTab: MemberRelReferralTab = {
    arrayName: 'DepartmentReferrals',
    heading: 'Department Referrals',
    keyFieldName: 'RefDepartment',
    keyDictionary: 'MemRelDepartment',
    keyColumnHeader: 'Department',
    sectionHeading: 'Departments',
    emptyGridMessage: 'No departments have been added.',
    deleteText: 'department referral </br> and all its associated information',
    deleteTitle: 'department referral?',
    fieldNames: {
      person: 'RefDeptPerson',
      dateReferred: 'RefDeptDateReferred',
      reason: 'RefDeptReason',
      dateResponseExpected: 'RefDeptDateResponseExpected',
      dateResponseReceived: 'RefDeptDateResponseReceived',
      action: 'RefDeptAction',
      comments: 'RefDeptComments',
      disposition: 'RefDeptDisposition',
    },
  };

  /** One referral row's FormGroup, shaped like buildReferralGroup() on the parent. */
  function buildRow(overrides: Record<string, unknown> = {}): UntypedFormGroup {
    return fb.group({
      RefDepartment: [overrides.RefDepartment ?? null, Validators.required],
      RefDeptPerson: [overrides.RefDeptPerson ?? ''],
      RefDeptDateReferred: [overrides.RefDeptDateReferred ?? ''],
      RefDeptDateResponseExpected: [overrides.RefDeptDateResponseExpected ?? ''],
      RefDeptDateResponseReceived: [overrides.RefDeptDateResponseReceived ?? ''],
      RefDeptReason: [overrides.RefDeptReason ?? ''],
      RefDeptComments: [overrides.RefDeptComments ?? ''],
      RefDeptAction: [overrides.RefDeptAction ?? ''],
      RefDeptDisposition: [overrides.RefDeptDisposition ?? null],
    });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MemberRelationsReferralsGridComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = new UntypedFormBuilder();
    fixture = TestBed.createComponent(MemberRelationsReferralsGridComponent);
    component = fixture.componentInstance;
    component.referralTab = referralTab;
    component.theForm = fb.array([]);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit / initialConfig', () => {
    it('should build the four collapsed columns from the descriptor', () => {
      component.ngOnInit();

      expect(component.tableData.length).toBe(4);
      expect(component.tableData[0].tableHeader.headerName).toBe('Department');
      expect(component.tableData[0].formControl).toBe('RefDepartment');
      expect(component.tableData[1].formControl).toBe('RefDeptPerson');
      expect(component.tableData[2].formControl).toBe('RefDeptDateReferred');
      expect(component.tableData[3].formControl).toBe('RefDeptDateResponseExpected');
    });

    // Button/expansion-header copy is lowercased ("+ Add department", not "+ Add Department") per the design -
    // the grid column header itself (tableData[0].tableHeader.headerName, asserted above) stays Title Case.
    it('should derive a lowercased addText and editText from the keyColumnHeader', () => {
      component.ngOnInit();

      expect(component.tableParam.addText).toBe('Add department');
      expect(component.tableParam.editText).toBe('Edit department');
    });

    it('should derive lowercased addText/editText for a different tab from that tab keyColumnHeader', () => {
      component.referralTab = { ...referralTab, keyColumnHeader: 'Agency' };

      component.ngOnInit();

      expect(component.tableParam.addText).toBe('Add agency');
      expect(component.tableParam.editText).toBe('Edit agency');
    });

    it('should carry the emptyGridMessage, deleteText and deleteTitle through unchanged', () => {
      component.ngOnInit();

      expect(component.tableParam.emptyGridMessage).toBe('No departments have been added.');
      expect(component.tableParam.deleteText).toBe(referralTab.deleteText);
      expect(component.tableParam.deleteTitle).toBe(referralTab.deleteTitle);
    });

    it('should keep a row left in error reachable via isExpandInError', () => {
      component.ngOnInit();

      expect(component.tableParam.isExpandInError).toBe(true);
    });

    it('should key the grid on the tab arrayName', () => {
      component.ngOnInit();

      expect(component.tableParam.id).toBe('DepartmentReferrals');
      expect(component.tableParam.dataKey).toBe('value.FieldID');
    });
  });

  describe('readOnly', () => {
    // Read-only for either reason: inquiry mode, or a privacy profile that grants view-only on the tab.
    it('should be false when neither isInquiry nor disableReferralsForm is set', () => {
      component.isInquiry = false;
      component.disableReferralsForm = false;

      expect(component.readOnly).toBe(false);
    });

    it('should be true when isInquiry is set', () => {
      component.isInquiry = true;
      component.disableReferralsForm = false;

      expect(component.readOnly).toBe(true);
    });

    it('should be true when disableReferralsForm is set', () => {
      component.isInquiry = false;
      component.disableReferralsForm = true;

      expect(component.readOnly).toBe(true);
    });

    it('should be true when both are set', () => {
      component.isInquiry = true;
      component.disableReferralsForm = true;

      expect(component.readOnly).toBe(true);
    });
  });

  describe('hasKeySelected', () => {
    // Every detail field on the row stays disabled until the key (Department/Agency/Provider) is actually
    // picked - an unselected cm-dictionary control holds the empty dictionary entry ({OID: 0, ...}), not null.
    it('should return false when the row is null/undefined', () => {
      expect(component.hasKeySelected(null)).toBe(false);
      expect(component.hasKeySelected(undefined)).toBe(false);
    });

    it('should return false when the key control has no value', () => {
      const row = buildRow();

      expect(component.hasKeySelected(row)).toBe(false);
    });

    it('should return false when the key control holds the empty dictionary entry', () => {
      const row = buildRow({ RefDepartment: { OID: 0, Code: '', Name: '' } });

      expect(component.hasKeySelected(row)).toBe(false);
    });

    it('should return true once the key control holds a real dictionary selection', () => {
      const row = buildRow({ RefDepartment: { OID: 12, Code: 'CARD', Name: 'Cardiology' } });

      expect(component.hasKeySelected(row)).toBe(true);
    });
  });

  describe('hasError', () => {
    // This is the "no validation errors until the form is touched" contract - Utilities.hasError() on its own
    // reports a syntactically-invalid value the moment the control is built.
    it('should return false for a null/undefined field', () => {
      expect(component.hasError(null)).toBe(false);
      expect(component.hasError(undefined)).toBe(false);
    });

    it('should return false for an untouched, non-dirty invalid field when no save was attempted', () => {
      const field = fb.control(null, Validators.required);

      expect(component.hasError(field)).toBe(false);
    });

    // Utilities.hasError() itself suppresses a lone 'required' error unless submittedInvalid is set (that is what
    // keeps a brand-new blank row silent), so touched/dirty is exercised here with a non-required error instead.
    it('should return true for a touched field with a non-required error', () => {
      const field = fb.control('bad', Validators.pattern(/^\d+$/));
      field.markAsTouched();

      expect(component.hasError(field)).toBe(true);
    });

    it('should return true for a dirty field with a non-required error', () => {
      const field = fb.control('bad', Validators.pattern(/^\d+$/));
      field.markAsDirty();

      expect(component.hasError(field)).toBe(true);
    });

    it('should return false for a touched, required-only invalid field when no save was attempted', () => {
      const field = fb.control(null, Validators.required);
      field.markAsTouched();

      expect(component.hasError(field)).toBe(false);
    });

    it('should return true for an untouched invalid field once submittedInvalid is set', () => {
      const field = fb.control(null, Validators.required);
      component.submittedInvalid = true;

      expect(component.hasError(field)).toBe(true);
    });

    it('should return false for a touched but valid field', () => {
      const field = fb.control('Department 1', Validators.required);
      field.markAsTouched();

      expect(component.hasError(field)).toBe(false);
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError with the field label and submittedInvalid flag', () => {
      const field = fb.control(null, Validators.required);
      field.markAsTouched();
      component.submittedInvalid = true;

      expect(component.validationError(field, 'Department')).toBe('Department is required');
    });

    it('should default the field label to an empty string', () => {
      const field = fb.control(null, Validators.required);
      component.submittedInvalid = true;

      expect(component.validationError(field)).toBe('Required');
    });
  });

  describe('detailsHeading', () => {
    // "Details for <key>" - the sub-heading the Figma frames put above the detail fields.
    it('should return the default heading when the row key has not been picked yet', () => {
      const row = buildRow();

      expect(component.detailsHeading(row)).toBe('Details');
    });

    it('should return "Details for <Name>" once the key dictionary value is picked', () => {
      const row = buildRow({ RefDepartment: { Name: 'Cardiology' } });

      expect(component.detailsHeading(row)).toBe('Details for Cardiology');
    });

    it('should return the default heading when the row is null', () => {
      expect(component.detailsHeading(null)).toBe('Details');
    });
  });

  describe('updateSelectedIndex', () => {
    // cm-app-grid reports every expand/collapse through this - the parent owns the stored copy.
    it('should emit the expanded row it is given', () => {
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex({ ID: 2, Status: true });

      expect(spy).toHaveBeenCalledWith({ ID: 2, Status: true });
    });

    it('should emit a collapsed row unchanged', () => {
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex({ ID: -1, Status: false });

      expect(spy).toHaveBeenCalledWith({ ID: -1, Status: false });
    });
  });
});
