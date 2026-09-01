import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { MemberRelationsReferralsGridComponent } from './referrals-grid.component';
import { MemberRelReferralTab } from '../member-relations.component';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';

describe('MemberRelationsReferralsGridComponent', () => {
  let component: MemberRelationsReferralsGridComponent;
  let fixture: ComponentFixture<MemberRelationsReferralsGridComponent>;
  let fb: UntypedFormBuilder;
  let modalService: jasmine.SpyObj<BsModalService>;

  /** A fake BsModalRef whose onHidden the test fires manually, standing in for the user clicking OK/Cancel. */
  function fakeModalRef(value = ''): { onHidden: Subject<void>; content: { value: string } } {
    return { onHidden: new Subject<void>(), content: { value } };
  }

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

  /** Agency referral tab descriptor for testing different tab variations */
  const agencyReferralTab: MemberRelReferralTab = {
    arrayName: 'AgencyReferrals',
    heading: 'Agency Referrals',
    keyFieldName: 'RefAgency',
    keyDictionary: 'Agency',
    keyColumnHeader: 'Agency',
    sectionHeading: 'Agencies',
    emptyGridMessage: 'No agencies have been added.',
    deleteText: 'agency referral </br> and all its associated information',
    deleteTitle: 'agency referral?',
    fieldNames: {
      person: 'RefAgencyPerson',
      dateReferred: 'RefAgencyDateReferred',
      reason: 'RefAgencyReason',
      dateResponseExpected: 'RefAgencyDateResponseExpected',
      dateResponseReceived: 'RefAgencyDateResponseReceived',
      action: 'RefAgencyAction',
      comments: 'RefAgencyComments',
      disposition: 'RefAgencyDisposition',
    },
  };

  /** Provider referral tab descriptor for testing */
  const providerReferralTab: MemberRelReferralTab = {
    arrayName: 'ProviderReferrals',
    heading: 'Provider Referrals',
    keyFieldName: 'RefProvider',
    keyDictionary: 'Providers',
    keyColumnHeader: 'Provider',
    sectionHeading: 'Providers',
    emptyGridMessage: 'No providers have been added.',
    deleteText: 'provider referral </br> and all its associated information',
    deleteTitle: 'provider referral?',
    fieldNames: {
      person: 'RefProvPerson',
      dateReferred: 'RefProvDateReferred',
      reason: 'RefProvReason',
      dateResponseExpected: 'RefProvDateResponseExpected',
      dateResponseReceived: 'RefProvDateResponseReceived',
      action: 'RefProvAction',
      comments: 'RefProvComments',
      disposition: 'RefProvDisposition',
    },
  };

  /** One referral row's FormGroup, shaped like buildReferralGroup() on the parent. */
  function buildRow(overrides: Record<string, unknown> = {}): UntypedFormGroup {
    return fb.group({
      FieldID: [overrides.FieldID ?? 0],
      isNew: [overrides.isNew ?? false],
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
    modalService = jasmine.createSpyObj('BsModalService', ['show']);

    await TestBed.configureTestingModule({
      imports: [MemberRelationsReferralsGridComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: BsModalService, useValue: modalService }],
    }).compileComponents();

    fb = new UntypedFormBuilder();
    fixture = TestBed.createComponent(MemberRelationsReferralsGridComponent);
    component = fixture.componentInstance;
    component.referralTab = referralTab;
    component.theForm = fb.array([]);
    // BsModalService is providedIn: 'platform', which the TestBed providers override above does not reliably
    // shadow (the platform injector sits above the testing module's root injector) - assigning directly is the
    // only way to guarantee the component calls our spy rather than the real singleton.
    (component as unknown as { modalService: BsModalService }).modalService = modalService;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should have default input values', () => {
      expect(component.isInquiry).toBe(false);
      expect(component.disableReferralsForm).toBe(false);
      expect(component.submittedInvalid).toBe(false);
      expect(component.secureOverride).toBe(false);
      expect(component.secureReason).toBe(false);
      expect(component.secureComments).toBe(false);
    });

    it('should have default expandedRowIndex', () => {
      expect(component.expandedRowIndex).toEqual({ ID: -1, Status: false });
    });

    it('should initialize empty tableData and tableParam', () => {
      expect(component.tableData).toEqual([]);
      expect(component.tableParam).toBeUndefined();
    });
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

    it('should set all columns as non-sortable', () => {
      component.ngOnInit();

      // Verify sorting is disabled for all columns
      expect(component.tableData[0].tableHeader.isSortEnabled).toBe(false);
      expect(component.tableData[1].tableHeader.isSortEnabled).toBe(false);
      expect(component.tableData[2].tableHeader.isSortEnabled).toBe(false);
      expect(component.tableData[3].tableHeader.isSortEnabled).toBe(false);
    });

    it('should set headerConfigSort to empty array', () => {
      component.ngOnInit();

      expect(component.tableParam.headerConfigSort).toEqual([]);
    });

    it('should set all columns as searchable', () => {
      component.ngOnInit();

      expect(component.tableData[0].isSearchable).toBe(true);
      expect(component.tableData[1].isSearchable).toBe(true);
      expect(component.tableData[2].isSearchable).toBe(true);
      expect(component.tableData[3].isSearchable).toBe(true);
    });

    it('should set correct CSS classes for columns', () => {
      component.ngOnInit();

      expect(component.tableData[0].tableHeader.headerCssClass).toBe('key-col');
      expect(component.tableData[1].tableHeader.headerCssClass).toBe('person-col');
      expect(component.tableData[2].tableHeader.headerCssClass).toBe('date-col');
      expect(component.tableData[3].tableHeader.headerCssClass).toBe('date-col');
    });

    // Button/expansion-header copy is lowercased ("+ Add department", not "+ Add Department") per the design -
    // the grid column header itself (tableData[0].tableHeader.headerName, asserted above) stays Title Case.
    it('should derive a lowercased addText and editText from the keyColumnHeader', () => {
      component.ngOnInit();

      expect(component.tableParam.addText).toBe('Add department');
      expect(component.tableParam.editText).toBe('Edit department');
    });

    it('should derive lowercased addText/editText for Agency tab', () => {
      component.referralTab = agencyReferralTab;

      component.ngOnInit();

      expect(component.tableParam.addText).toBe('Add agency');
      expect(component.tableParam.editText).toBe('Edit agency');
    });

    it('should derive lowercased addText/editText for Provider tab', () => {
      component.referralTab = providerReferralTab;

      component.ngOnInit();

      expect(component.tableParam.addText).toBe('Add provider');
      expect(component.tableParam.editText).toBe('Edit provider');
    });

    it('should carry the emptyGridMessage, deleteText and deleteTitle through unchanged', () => {
      component.ngOnInit();

      expect(component.tableParam.emptyGridMessage).toBe('No departments have been added.');
      expect(component.tableParam.deleteText).toBe(referralTab.deleteText);
      expect(component.tableParam.deleteTitle).toBe(referralTab.deleteTitle);
    });

    it('should set correct emptyGridMessage for Agency tab', () => {
      component.referralTab = agencyReferralTab;

      component.ngOnInit();

      expect(component.tableParam.emptyGridMessage).toBe('No agencies have been added.');
    });

    it('should set correct emptyGridMessage for Provider tab', () => {
      component.referralTab = providerReferralTab;

      component.ngOnInit();

      expect(component.tableParam.emptyGridMessage).toBe('No providers have been added.');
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

    it('should set correct id for Agency tab', () => {
      component.referralTab = agencyReferralTab;

      component.ngOnInit();

      expect(component.tableParam.id).toBe('AgencyReferrals');
    });

    it('should set correct id for Provider tab', () => {
      component.referralTab = providerReferralTab;

      component.ngOnInit();

      expect(component.tableParam.id).toBe('ProviderReferrals');
    });

    it('should set correct grid parameters', () => {
      component.ngOnInit();

      expect(component.tableParam.cssClass).toBe('color-table');
      expect(component.tableParam.scrollHeight).toBe(240);
      expect(component.tableParam.lazy).toBe(true);
      expect(component.tableParam.responsiveLayout).toBe('scroll');
      expect(component.tableParam.actionsRowFrozen).toBe(false);
      expect(component.tableParam.tableHeight).toBe('224px');
      expect(component.tableParam.heightPro).toBe('224px');
      // false (AB#1742959) - true made cm-app-grid's removeRow() collapse an unrelated expanded row whenever
      // a different, collapsed row was deleted; see referrals-grid.component.ts's SelectionRequired comment.
      expect(component.tableParam.SelectionRequired).toBe(false);
    });

    it('should set tooltipOnBody so long department names show a body-level tooltip', () => {
      component.ngOnInit();

      expect(component.tableParam.tooltipOnBody).toBe(true);
    });

    it('should assign key-col to the Department column for table-layout: fixed ellipsis', () => {
      component.ngOnInit();

      expect(component.tableData[0].tableHeader.headerCssClass).toBe('key-col');
    });

    it('should assign person-col to the Person For column', () => {
      component.ngOnInit();

      expect(component.tableData[1].tableHeader.headerCssClass).toBe('person-col');
    });

    it('should assign date-col to both date columns', () => {
      component.ngOnInit();

      expect(component.tableData[2].tableHeader.headerCssClass).toBe('date-col');
      expect(component.tableData[3].tableHeader.headerCssClass).toBe('date-col');
    });

    it('should initialize tableData before tableParam', () => {
      const initSpy = spyOn<any>(component, 'initialConfig').and.callThrough();

      component.ngOnInit();

      expect(initSpy).toHaveBeenCalled();
      expect(component.tableData.length).toBeGreaterThan(0);
      expect(component.tableParam).toBeDefined();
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

    it('should be reactive to isInquiry changes', () => {
      component.isInquiry = false;
      expect(component.readOnly).toBe(false);

      component.isInquiry = true;
      expect(component.readOnly).toBe(true);
    });

    it('should be reactive to disableReferralsForm changes', () => {
      component.disableReferralsForm = false;
      expect(component.readOnly).toBe(false);

      component.disableReferralsForm = true;
      expect(component.readOnly).toBe(true);
    });
  });

  describe('hasKeySelected', () => {
    // Every detail field on the row stays disabled until the key (Department/Agency/Provider) is actually
    // picked - an unselected cm-dictionary control holds the empty dictionary entry ({OID: 0, ...}), not null.
    it('should return false when the row is null', () => {
      expect(component.hasKeySelected(null)).toBe(false);
    });

    it('should return false when the row is undefined', () => {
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

    it('should return false when key has OID but is falsy (0)', () => {
      const row = buildRow({ RefDepartment: { OID: 0, Code: 'TEST', Name: 'Test' } });

      expect(component.hasKeySelected(row)).toBe(false);
    });

    it('should return true once the key control holds a real dictionary selection', () => {
      const row = buildRow({ RefDepartment: { OID: 12, Code: 'CARD', Name: 'Cardiology' } });

      expect(component.hasKeySelected(row)).toBe(true);
    });

    it('should return true for any positive OID value', () => {
      const row = buildRow({ RefDepartment: { OID: 1, Code: 'TEST', Name: 'Test' } });

      expect(component.hasKeySelected(row)).toBe(true);
    });

    it('should handle key control with missing OID property', () => {
      const row = buildRow({ RefDepartment: { Code: 'TEST', Name: 'Test' } });

      expect(component.hasKeySelected(row)).toBe(false);
    });

    it('should work with Agency tab key field', () => {
      component.referralTab = agencyReferralTab;
      const row = fb.group({
        RefAgency: [{ OID: 5, Name: 'Test Agency' }],
      });

      expect(component.hasKeySelected(row)).toBe(true);
    });

    it('should work with Provider tab key field', () => {
      component.referralTab = providerReferralTab;
      const row = fb.group({
        RefProvider: [{ OID: 10, Name: 'Dr. Smith' }],
      });

      expect(component.hasKeySelected(row)).toBe(true);
    });
  });

  describe('hasError', () => {
    // This is the "no validation errors until the form is touched" contract - Utilities.hasError() on its own
    // reports a syntactically-invalid value the moment the control is built.
    it('should return false for a null field', () => {
      expect(component.hasError(null)).toBe(false);
    });

    it('should return false for an undefined field', () => {
      expect(component.hasError(undefined)).toBe(false);
    });

    it('should return false for an untouched, non-dirty invalid field when no save was attempted', () => {
      const field = fb.control(null, Validators.required);
      component.submittedInvalid = false;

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
      component.submittedInvalid = false;

      expect(component.hasError(field)).toBe(false);
    });

    it('should return true for an untouched invalid field once submittedInvalid is set', () => {
      const field = fb.control(null, Validators.required);
      component.submittedInvalid = true;

      expect(component.hasError(field)).toBe(true);
    });

    it('should return true for an untouched, dirty invalid field once submittedInvalid is set', () => {
      const field = fb.control('', Validators.required);
      field.markAsDirty();
      component.submittedInvalid = true;

      expect(component.hasError(field)).toBe(true);
    });

    it('should return false for a touched but valid field', () => {
      const field = fb.control('Department 1', Validators.required);
      field.markAsTouched();

      expect(component.hasError(field)).toBe(false);
    });

    it('should return false for a valid field regardless of submittedInvalid', () => {
      const field = fb.control('Valid Value', Validators.required);
      component.submittedInvalid = true;

      expect(component.hasError(field)).toBe(false);
    });

    it('should handle field with no errors', () => {
      const field = fb.control('test');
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

    it('should return empty string for valid field', () => {
      const field = fb.control('valid value', Validators.required);
      component.submittedInvalid = true;

      expect(component.validationError(field, 'Test')).toBe('');
    });

    it('should handle pattern validation errors', () => {
      const field = fb.control('abc', Validators.pattern(/^\d+$/));
      field.markAsTouched();
      component.submittedInvalid = true;

      const error = component.validationError(field, 'Field');
      expect(typeof error).toBe('string');
      expect(error).toBeTruthy();
    });

    it('should respect submittedInvalid flag', () => {
      const field = fb.control(null, Validators.required);
      component.submittedInvalid = false;

      // validationError delegates to Utilities.validationError which returns "Required" for required fields
      // In the template, this is gated by hasError() which would return false in this scenario
      expect(component.validationError(field, 'Test')).toBe('Required');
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

    it('should return the default heading when the row is undefined', () => {
      expect(component.detailsHeading(undefined)).toBe('Details');
    });

    it('should return the default heading when Name is empty string', () => {
      const row = buildRow({ RefDepartment: { Name: '' } });

      expect(component.detailsHeading(row)).toBe('Details');
    });

    it('should return the default heading when Name is null', () => {
      const row = buildRow({ RefDepartment: { Name: null } });

      expect(component.detailsHeading(row)).toBe('Details');
    });

    it('should work with Agency tab', () => {
      component.referralTab = agencyReferralTab;
      const row = fb.group({
        RefAgency: [{ Name: 'Test Agency' }],
      });

      expect(component.detailsHeading(row)).toBe('Details for Test Agency');
    });

    it('should work with Provider tab', () => {
      component.referralTab = providerReferralTab;
      const row = fb.group({
        RefProvider: [{ Name: 'Dr. Smith' }],
      });

      expect(component.detailsHeading(row)).toBe('Details for Dr. Smith');
    });

    it('should handle special characters in Name', () => {
      const row = buildRow({ RefDepartment: { Name: 'Department & Services' } });

      expect(component.detailsHeading(row)).toBe('Details for Department & Services');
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

    it('should emit when row expands', () => {
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex({ ID: 0, Status: true });

      expect(spy).toHaveBeenCalledWith({ ID: 0, Status: true });
    });

    it('should emit when row collapses', () => {
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex({ ID: 3, Status: false });

      expect(spy).toHaveBeenCalledWith({ ID: 3, Status: false });
    });

    it('should emit for multiple expand/collapse cycles', () => {
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex({ ID: 1, Status: true });
      component.updateSelectedIndex({ ID: 1, Status: false });
      component.updateSelectedIndex({ ID: 2, Status: true });

      expect(spy).toHaveBeenCalledTimes(3);
    });

    it('should emit exact object passed in', () => {
      const expandedRow: expandRowDetail = { ID: 5, Status: true };
      const spy = jasmine.createSpy('expandedRowIndexChanged');
      component.expandedRowIndexChanged.subscribe(spy);

      component.updateSelectedIndex(expandedRow);

      expect(spy).toHaveBeenCalledWith(expandedRow);
    });
  });

  describe('Input Properties', () => {
    it('should accept theForm input', () => {
      const formArray = fb.array([buildRow()]);
      component.theForm = formArray;

      expect(component.theForm).toBe(formArray);
    });

    it('should accept referralTab input', () => {
      component.referralTab = agencyReferralTab;

      expect(component.referralTab).toBe(agencyReferralTab);
    });

    it('should accept isInquiry input', () => {
      component.isInquiry = true;

      expect(component.isInquiry).toBe(true);
    });

    it('should accept disableReferralsForm input', () => {
      component.disableReferralsForm = true;

      expect(component.disableReferralsForm).toBe(true);
    });

    it('should accept submittedInvalid input', () => {
      component.submittedInvalid = true;

      expect(component.submittedInvalid).toBe(true);
    });

    it('should accept secureOverride input', () => {
      component.secureOverride = true;

      expect(component.secureOverride).toBe(true);
    });

    it('should accept secureReason input', () => {
      component.secureReason = true;

      expect(component.secureReason).toBe(true);
    });

    it('should accept secureComments input', () => {
      component.secureComments = true;

      expect(component.secureComments).toBe(true);
    });

    it('should accept expandedRowIndex input', () => {
      const expanded: expandRowDetail = { ID: 3, Status: true };
      component.expandedRowIndex = expanded;

      expect(component.expandedRowIndex).toBe(expanded);
    });
  });

  describe('Integration Tests', () => {
    it('should properly initialize with Department tab', () => {
      component.ngOnInit();

      expect(component.tableData.length).toBe(4);
      expect(component.tableParam.id).toBe('DepartmentReferrals');
      expect(component.tableParam.addText).toContain('department');
    });

    it('should properly initialize with Agency tab', () => {
      component.referralTab = agencyReferralTab;

      component.ngOnInit();

      expect(component.tableData[0].tableHeader.headerName).toBe('Agency');
      expect(component.tableParam.id).toBe('AgencyReferrals');
      expect(component.tableParam.addText).toContain('agency');
    });

    it('should properly initialize with Provider tab', () => {
      component.referralTab = providerReferralTab;

      component.ngOnInit();

      expect(component.tableData[0].tableHeader.headerName).toBe('Provider');
      expect(component.tableParam.id).toBe('ProviderReferrals');
      expect(component.tableParam.addText).toContain('provider');
    });

    it('should work in inquiry mode', () => {
      component.isInquiry = true;
      component.ngOnInit();

      expect(component.readOnly).toBe(true);
      expect(component.tableParam).toBeDefined();
    });

    it('should work when form is disabled', () => {
      component.disableReferralsForm = true;
      component.ngOnInit();

      expect(component.readOnly).toBe(true);
      expect(component.tableParam).toBeDefined();
    });

    it('should handle hasKeySelected workflow', () => {
      const row = buildRow();

      // Initially no key
      expect(component.hasKeySelected(row)).toBe(false);

      // Set a key
      row.get('RefDepartment').setValue({ OID: 1, Name: 'Test' });
      expect(component.hasKeySelected(row)).toBe(true);

      // Clear the key
      row.get('RefDepartment').setValue({ OID: 0, Name: '' });
      expect(component.hasKeySelected(row)).toBe(false);
    });

    it('should handle validation workflow', () => {
      const field = fb.control(null, Validators.required);

      // Initially no error shown
      expect(component.hasError(field)).toBe(false);

      // Touch the field
      field.markAsTouched();
      expect(component.hasError(field)).toBe(false); // Required error still suppressed

      // Attempt save
      component.submittedInvalid = true;
      expect(component.hasError(field)).toBe(true);

      // Fill in the field
      field.setValue('value');
      expect(component.hasError(field)).toBe(false);
    });

    it('should handle expand/collapse workflow', () => {
      const emissions: expandRowDetail[] = [];
      component.expandedRowIndexChanged.subscribe((row) => emissions.push(row));

      // Expand row 0
      component.updateSelectedIndex({ ID: 0, Status: true });
      expect(emissions[0]).toEqual({ ID: 0, Status: true });

      // Collapse row 0
      component.updateSelectedIndex({ ID: 0, Status: false });
      expect(emissions[1]).toEqual({ ID: 0, Status: false });

      // Expand row 1
      component.updateSelectedIndex({ ID: 1, Status: true });
      expect(emissions[2]).toEqual({ ID: 1, Status: true });

      expect(emissions.length).toBe(3);
    });
  });

  describe('Edge Cases', () => {
    it('should handle initialization without referralTab', () => {
      component.referralTab = null;

      // initialConfig needs referralTab to build tableData, so ngOnInit will throw
      // In real usage, referralTab is always set before initialization
      expect(() => component.ngOnInit()).toThrow();
    });

    it('should handle empty form array', () => {
      component.theForm = fb.array([]);
      component.ngOnInit();

      expect(component.tableParam).toBeDefined();
    });

    it('should handle form array with multiple rows', () => {
      component.theForm = fb.array([buildRow(), buildRow(), buildRow()]);
      component.ngOnInit();

      expect(component.tableParam).toBeDefined();
    });

    it('should handle hasKeySelected with malformed grid', () => {
      const malformedGrid = fb.group({});

      expect(component.hasKeySelected(malformedGrid)).toBe(false);
    });

    it('should handle detailsHeading with malformed grid', () => {
      const malformedGrid = fb.group({});

      expect(component.detailsHeading(malformedGrid)).toBe('Details');
    });

    it('should handle hasError with invalid AbstractControl', () => {
      const field = null;

      expect(component.hasError(field)).toBe(false);
    });
  });

  // AB#1739138 - clearing a referral row's key field (Department/Agency/Provider) while a detail field still
  // holds data should warn, exactly like legacy, instead of silently letting the row save in an inconsistent state.
  describe('clear-key warning (ngDoCheck / watchKeyField / confirmClearRow)', () => {
    it('should ignore a key-field emission that arrives while a restore is already in progress', () => {
      // restoreKeyField() writes with emitEvent:false specifically so this can't happen in real usage, but the
      // subscribe callback still guards against it defensively - this proves the guard itself, independent of
      // FormControl's emitEvent contract.
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([row]);
      component.ngDoCheck();
      (component as unknown as { restoringKey: WeakSet<UntypedFormGroup> }).restoringKey.add(row);

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' }, { emitEvent: true });

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should not prompt when the key is cleared but no detail field has data', () => {
      const row = buildRow({ RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' } });
      component.theForm = fb.array([row]);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should not prompt when the key field receives a real selection', () => {
      const row = buildRow({ RefDepartment: { OID: 0, Code: '', Name: '' } });
      component.theForm = fb.array([row]);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 7, Code: 'RAD', Name: 'Radiology' });

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should show the confirm modal when the key is cleared while a detail field still has data', () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.anything());
    });

    it('should treat a selected disposition dictionary value as detail data', () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptDisposition: { OID: 3, Code: 'RES', Name: 'Resolved' },
      });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('should not treat an unselected (empty) disposition value as detail data', () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptDisposition: { OID: 0, Code: '', Name: '' },
      });
      component.theForm = fb.array([row]);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it("should word the message with the Department tab's own entity noun", () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      const options = modalService.show.calls.mostRecent().args[1] as {
        initialState: { title: string; message: string };
      };
      expect(options.initialState.title).toBe('Update Will Remove Existing Data');
      expect(options.initialState.message).toBe(
        'Removing the Department will clear all details entered for this record. Do you want to continue?'
      );
    });

    it("should word the message with the Agency tab's own entity noun", () => {
      component.referralTab = agencyReferralTab;
      const row = fb.group({ RefAgency: [{ OID: 5, Name: 'Test Agency' }], RefAgencyPerson: ['John Doe'] });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      row.get('RefAgency').setValue({ OID: 0, Name: '' });

      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toBe(
        'Removing the Agency will clear all details entered for this record. Do you want to continue?'
      );
    });

    it("should word the message with the Provider tab's own entity noun", () => {
      component.referralTab = providerReferralTab;
      const row = fb.group({ RefProvider: [{ OID: 10, Name: 'Dr. Smith' }], RefProvPerson: ['Jane Roe'] });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      row.get('RefProvider').setValue({ OID: 0, Name: '' });

      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toBe(
        'Removing the Provider will clear all details entered for this record. Do you want to continue?'
      );
    });

    it('should clear every detail field on the row once the user confirms (OK)', () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
        RefDeptDateReferred: '01/01/2026',
        RefDeptReason: 'Referral reason',
        RefDeptDateResponseExpected: '01/08/2026',
        RefDeptDateResponseReceived: '01/09/2026',
        RefDeptAction: 'Followed up',
        RefDeptComments: 'Some comments',
        RefDeptDisposition: { OID: 3, Code: 'RES', Name: 'Resolved' },
      });
      component.theForm = fb.array([row]);
      const ref = fakeModalRef('OK');
      modalService.show.and.returnValue(ref as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });
      ref.onHidden.next();

      expect(row.get('RefDeptPerson').value).toBe('');
      expect(row.get('RefDeptDateReferred').value).toBe('');
      expect(row.get('RefDeptReason').value).toBe('');
      expect(row.get('RefDeptDateResponseExpected').value).toBe('');
      expect(row.get('RefDeptDateResponseReceived').value).toBe('');
      expect(row.get('RefDeptAction').value).toBe('');
      expect(row.get('RefDeptComments').value).toBe('');
      expect(row.get('RefDeptDisposition').value).toEqual({ OID: 0, Code: '', Name: '' });
      // The key itself stays cleared - only Cancel restores it.
      expect(row.get('RefDepartment').value).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should restore the key field to its last populated value when the user cancels', () => {
      const previousKey = { OID: 5, Code: 'CARD', Name: 'Cardiology' };
      const row = buildRow({ RefDepartment: previousKey, RefDeptPerson: 'John Doe' });
      component.theForm = fb.array([row]);
      const ref = fakeModalRef('Cancel');
      modalService.show.and.returnValue(ref as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });
      ref.onHidden.next();

      expect(row.get('RefDepartment').value).toEqual(previousKey);
      // Cancel keeps the row's data untouched.
      expect(row.get('RefDeptPerson').value).toBe('John Doe');
    });

    it('should not re-open the modal when restoring the key field after Cancel', () => {
      const previousKey = { OID: 5, Code: 'CARD', Name: 'Cardiology' };
      const row = buildRow({ RefDepartment: previousKey, RefDeptPerson: 'John Doe' });
      component.theForm = fb.array([row]);
      const ref = fakeModalRef('Cancel');
      modalService.show.and.returnValue(ref as never);
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });
      ref.onHidden.next();

      // restoreKeyField() writes with emitEvent:false, so it must not loop back into another confirm prompt.
      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('should treat the value restored after a prior Cancel as the new baseline for the next clear', () => {
      const row = buildRow({
        RefDepartment: { OID: 0, Code: '', Name: '' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([row]);
      component.ngDoCheck();

      // A real selection becomes the new "last known good" value.
      row.get('RefDepartment').setValue({ OID: 9, Code: 'ER', Name: 'Emergency' });

      const ref = fakeModalRef('Cancel');
      modalService.show.and.returnValue(ref as never);
      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });
      ref.onHidden.next();

      expect(row.get('RefDepartment').value).toEqual({ OID: 9, Code: 'ER', Name: 'Emergency' });
    });

    it('should not re-wire a row already guarded by an earlier ngDoCheck pass', () => {
      const row = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([row]);
      modalService.show.and.returnValue(fakeModalRef() as never);

      component.ngDoCheck();
      component.ngDoCheck();
      component.ngDoCheck();

      row.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('should wire a newly-added row on a later ngDoCheck pass without re-wiring the first', () => {
      const firstRow = buildRow({
        RefDepartment: { OID: 5, Code: 'CARD', Name: 'Cardiology' },
        RefDeptPerson: 'John Doe',
      });
      component.theForm = fb.array([firstRow]);
      modalService.show.and.returnValue(fakeModalRef() as never);
      component.ngDoCheck();

      const secondRow = buildRow({
        RefDepartment: { OID: 6, Code: 'ONC', Name: 'Oncology' },
        RefDeptPerson: 'Jane Roe',
      });
      component.theForm.push(secondRow);
      component.ngDoCheck();

      firstRow.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });
      secondRow.get('RefDepartment').setValue({ OID: 0, Code: '', Name: '' });

      expect(modalService.show).toHaveBeenCalledTimes(2);
    });

    it("should ignore rows without the referral tab's key field", () => {
      const malformedRow = fb.group({ SomeOtherField: [''] });
      component.theForm = fb.array([malformedRow]);

      expect(() => component.ngDoCheck()).not.toThrow();
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });
});
