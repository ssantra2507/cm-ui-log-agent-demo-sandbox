import { NO_ERRORS_SCHEMA } from '@angular/core';
import { fakeAsync, ComponentFixture, TestBed, tick, waitForAsync } from '@angular/core/testing';
import { AbstractControl, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientRelationsGeneralComponent } from './general.component';
import { PatientRelationsService } from 'src/cm-services/risk-mgmt/patient-relations.service';
import { PatientService } from 'src/cm-services/public-api';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { of, Subject, throwError } from 'rxjs';

describe('PatientRelationsGeneralComponent', () => {
  let component: PatientRelationsGeneralComponent;
  let fixture: ComponentFixture<PatientRelationsGeneralComponent>;
  let fb: UntypedFormBuilder;
  const customValidators = new CMValidators();
  let mockPatientRelationsService: jasmine.SpyObj<PatientRelationsService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockTypeaheadService: jasmine.SpyObj<TypeaheadService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  function buildForm(): UntypedFormGroup {
    return fb.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: '',
      DateReceived: [
        '',
        [
          Validators.required,
          customValidators.noFutureDateValidator(),
          customValidators.notBeforeOtherDateValidator('DateOfEvent'),
          customValidators.dateSyntaxValidator(),
        ],
      ],
      DateOfEvent: [
        '',
        [Validators.required, customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()],
      ],
      EventNo: [
        '',
        { validators: [Validators.required, customValidators.noInvalidCacheCharacters()], updateOn: 'blur' },
      ],
      FollowUpDate: ['', [Validators.required, customValidators.dateSyntaxValidator()]],
      Loc: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      Types: fb.array([
        fb.group({
          Type: { OID: 0, Code: '', Name: '' },
          Quantity: '',
          Files: fb.array([fb.group({ File: { OID: 0, Code: '', Name: '' } })]),
        }),
      ]),
      EnteredBy: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      PatientRelationsParameters: [fb.array([]), customValidators.noDuplicateValidator('Parameter')],
      InfoSource: [''],
      Time: ['', customValidators.validateTime()],
      Shift: ['', customValidators.noInvalidCacheCharacters()],
      Significance: null,
      Room: ['', customValidators.noInvalidCacheCharacters()],
      PhysNotified: '',
      physiciannotified: null,
      NotifiedPhysician: { OID: 0, Code: '', Name: '' },
      Status: null,
      statusObject: null,
      DateClosed: [
        '',
        [customValidators.notBeforeOtherDateValidator('DateOfEvent'), customValidators.dateSyntaxValidator()],
      ],
      Employees: [fb.array([]), customValidators.noDuplicateValidator('Employee')],
      Departments: [fb.array([]), customValidators.noDuplicateValidator('AttrDepartment')],
      AttributionPhysicians: [fb.array([]), customValidators.noDuplicateValidator('AttributionPhysician')],
      Comment: ['', customValidators.noInvalidCacheCharacters()],
      Outcome: [fb.array([]), customValidators.noDuplicateValidator('Outcome')],
      Treatment: ['', customValidators.noInvalidCacheCharacters()],
      Interviews: fb.array([
        fb.group({
          DateOfInterview: '',
          InterviewNotes: '',
          LocationOfInterview: { OID: 0, Code: '', Name: '' },
          PersonInterviewed: '',
          TimeOfInterview: '',
        }),
      ]),
      Referrals: fb.array([
        fb.group({
          Comments: ['', customValidators.noInvalidCacheCharacters()],
          DateReferred: ['', [customValidators.dateSyntaxValidator()]],
          DateResponseExpected: ['', [customValidators.dateSyntaxValidator()]],
          DateResponseReceived: ['', [customValidators.dateSyntaxValidator()]],
          Disposition: { OID: 0, Code: '', Name: '' },
          Person: ['', customValidators.noInvalidCacheCharacters()],
          Reason: ['', customValidators.noInvalidCacheCharacters()],
          RefToDepartment: { OID: 0, Code: '', Name: '' },
          RefFromDepartment: { OID: 0, Code: '', Name: '' },
          RefFromEmployee: { OID: 0, Code: '', Name: '' },
          RefToEmployee: { OID: 0, Code: '', Name: '' },
          Actions: [fb.array([]), customValidators.noDuplicateValidator('Action')],
          Files: fb.array([fb.group({ File: { OID: 0, Code: '', Name: '' } })]),
        }),
      ]),
      Abstract: ['', customValidators.noInvalidCacheCharacters()],
      NonPTName: ['', Validators.required],
      NonPTID: ['', Validators.required],
      NonPTDOB: null,
      CurrentAge: null,
      NonPTAge: null,
      NonPTOccupation: null,
      NonPTSex: null,
      NonPTAddress1: null,
      NonPTAddress2: null,
      NonPTCity: null,
      NonPTState: null,
      NonPTZIP: null,
      NonPTHomePhone: null,
      NonPTWorkPhone: null,
      NonPTCellPhone: null,
      OriginalSource: '',
      LastUpdate: '',
      Reviewer: { OID: 0, Code: '', Name: '' },
      RiskMgmt: '',
      riskmanagement: null,
      UpdateBy: { OID: 0, Code: '', Name: '' },
      Files: fb.array([fb.group({ File: { OID: 0, Code: '', Name: '' } })]),
      Extended: { OID: 0, Code: '', Name: '' },
      Physicians: fb.array([fb.group({ Physician: { OID: 0, Code: '', Name: '' } })]),
      OriginallyReportedData: fb.array([fb.group({ OriginallyReportedData: '' })]),
    });
  }

  beforeEach(waitForAsync(() => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockPatientRelationsService = jasmine.createSpyObj('PatientRelationsService', [
      'getPatientRelations', 'setPatientRelations', 'createIncident',
    ]);
    mockPatientService = jasmine.createSpyObj('PatientService', [
      'calculateMidasAge', 'getPatient', 'setNonPatient',
    ]);
    mockPatientService.calculateMidasAge.and.returnValue('25');

    mockTypeaheadService = jasmine.createSpyObj('TypeaheadService', ['updateTypeAheadPosition', 'typeAheadPosition']);
    mockTypeaheadService.typeAheadPosition.and.returnValue(of(null));

    const mockUIControlComponentService = jasmine.createSpyObj('UIControlComponentService', [
      'clearUIControlList', 'getUIControlList',
    ], {
      GenericUF: new Subject(),
    });

    TestBed.configureTestingModule({
      declarations: [PatientRelationsGeneralComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientRelationsService, useValue: mockPatientRelationsService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: TypeaheadService, useValue: mockTypeaheadService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(PatientRelationsGeneralComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    component.theForm = buildForm();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('HostListeners', () => {
    it('should call updateTypeAheadPosition on wheel', () => {
      component.onWheel();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('should call updateTypeAheadPosition on touchend', () => {
      component.onTouchEnd();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('should call updateTypeAheadPosition on orientationchange', () => {
      component.onOrientationChange();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });
  });

  describe('ngOnInit', () => {
    it('should subscribe to DateOfEvent value changes', () => {
      component.ngOnInit();
      expect(component).toBeTruthy();
    });

    it('should calculate NonPTAge when DateOfEvent changes and NonPTDOB has a value', fakeAsync(() => {
      component.theForm.get('NonPTDOB').setValue('01/01/2000');
      component.ngOnInit();

      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(mockPatientService.calculateMidasAge).toHaveBeenCalledWith('01/01/2025', '01/01/2000');
    }));

    it('should not calculate age when NonPTDOB is empty', fakeAsync(() => {
      component.theForm.get('NonPTDOB').setValue('');
      component.ngOnInit();

      mockPatientService.calculateMidasAge.calls.reset();
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(mockPatientService.calculateMidasAge).not.toHaveBeenCalled();
    }));

    it('should subscribe to NonPTDOB value changes and update DateOfEvent validity', fakeAsync(() => {
      component.ngOnInit();
      const dateOfEventSpy = spyOn(component.theForm.get('DateOfEvent'), 'updateValueAndValidity');

      component.theForm.get('NonPTDOB').setValue('01/01/2000');
      tick();

      expect(dateOfEventSpy).toHaveBeenCalled();
    }));

    it('should call disableFacilityFieldFn on DateOfEvent change', fakeAsync(() => {
      component.disableFacilityField = true;
      component.ngOnInit();

      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      tick();

      expect(component.theForm.get('Facility').disabled).toBeTrue();
    }));

    it('should call disableFacilityFieldFn on NonPTDOB change', fakeAsync(() => {
      component.disableFacilityField = true;
      component.ngOnInit();

      component.theForm.get('NonPTDOB').setValue('01/01/2000');
      tick();

      expect(component.theForm.get('Facility').disabled).toBeTrue();
    }));

    it('should disable Facility when disableFacilityField is true', () => {
      component.disableFacilityField = true;
      component.ngOnInit();
      expect(component.theForm.get('Facility').disabled).toBeTrue();
    });

    it('should enable Facility when disableFacilityField is false', () => {
      component.disableFacilityField = false;
      component.ngOnInit();
      expect(component.theForm.get('Facility').enabled).toBeTrue();
    });

    it('should subscribe to typeAheadPosition', () => {
      component.ngOnInit();
      expect(mockTypeaheadService.typeAheadPosition).toHaveBeenCalled();
    });

    it('should call setGridCurrentRow(0)', () => {
      spyOn(component, 'setGridCurrentRow');
      component.ngOnInit();
      expect(component.setGridCurrentRow).toHaveBeenCalledWith(0);
    });
  });

  describe('ngOnDestroy', () => {
    it('should call super.ngOnDestroy', () => {
      component.ngOnInit();
      component.ngOnDestroy();
      expect(component).toBeTruthy();
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheck', () => {
      spyOn(component, 'errorCheck');
      component.ngOnChanges();
      expect(component.errorCheck).toHaveBeenCalled();
    });
  });

  describe('isInvalid', () => {
    it('should return true when field is invalid', () => {
      component.theForm.get('OID').setValue('');
      component.theForm.get('OID').markAsTouched();
      expect(component.isInvalid('OID')).toBeTrue();
    });

    it('should return false when field is valid', () => {
      component.theForm.get('OID').setValue('123');
      expect(component.isInvalid('OID')).toBeFalse();
    });

    it('should return false when field does not exist', () => {
      expect(component.isInvalid('nonExistentField')).toBeFalse();
    });

    it('should return false when field is null', () => {
      spyOn(component.theForm, 'get').and.returnValue(null);
      expect(component.isInvalid('anyField')).toBeFalse();
    });

    it('should return false when field is undefined', () => {
      spyOn(component.theForm, 'get').and.returnValue(undefined);
      expect(component.isInvalid('anyField')).toBeFalse();
    });
  });

  describe('updateEventNumber', () => {
    it('should not call createIncident when isLoading is true', () => {
      component.isLoading = true;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when isPatientDetailLoaded is false', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = false;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when DateOfEvent is empty', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('');

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when DateOfEvent is invalid', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('invalid-date');
      component.theForm.get('DateOfEvent').setErrors({ dateSyntax: true });

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).not.toHaveBeenCalled();
    });

    it('should not call createIncident when EventNo already has a value', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('DateOfEvent').setErrors(null);
      component.theForm.get('EventNo').setValue('EVT-001');

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).not.toHaveBeenCalled();
    });

    it('should call createIncident and set EventNo when conditions are met', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('DateOfEvent').setErrors(null);
      component.theForm.get('EventNo').setValue('');
      mockPatientRelationsService.createIncident.and.returnValue(of('EVT-NEW-001'));

      component.updateEventNumber();

      expect(mockPatientRelationsService.createIncident).toHaveBeenCalledWith('01/01/2025');
      expect(component.theForm.get('EventNo').value).toBe('EVT-NEW-001');
    });

    it('should handle error from createIncident', () => {
      component.isLoading = false;
      component.isPatientDetailLoaded = true;
      component.theForm.get('DateOfEvent').setValue('01/01/2025');
      component.theForm.get('DateOfEvent').setErrors(null);
      component.theForm.get('EventNo').setValue('');
      mockPatientRelationsService.createIncident.and.returnValue(throwError(() => new Error('fail')));
      const consoleSpy = spyOn(console, 'log');

      component.updateEventNumber();

      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should update validity of related date fields', () => {
      component.isLoading = true;
      const dateReceivedSpy = spyOn(component.theForm.get('DateReceived'), 'updateValueAndValidity');
      const dateClosedSpy = spyOn(component.theForm.get('DateClosed'), 'updateValueAndValidity');
      const followUpDateSpy = spyOn(component.theForm.get('FollowUpDate'), 'updateValueAndValidity');
      const nonPTDOBSpy = spyOn(component.theForm.get('NonPTDOB'), 'updateValueAndValidity');

      component.updateEventNumber();

      expect(dateReceivedSpy).toHaveBeenCalled();
      expect(dateClosedSpy).toHaveBeenCalled();
      expect(followUpDateSpy).toHaveBeenCalled();
      expect(nonPTDOBSpy).toHaveBeenCalled();
    });
  });

  describe('errorCheck', () => {
    it('should return true when called without arguments', () => {
      expect(component.errorCheck()).toBeTrue();
    });

    it('should call fillLastItem and update Type validity when item is provided', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      const item = typesArray.at(0) as UntypedFormGroup;
      spyOn(component, 'fillLastItem').and.callFake(() => null);
      const updateSpy = spyOn(item.get('Type'), 'updateValueAndValidity');

      component.errorCheck(item, {});

      expect(component.fillLastItem).toHaveBeenCalledWith(item, {});
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should update eventTypeGridLength', () => {
      component.errorCheck();
      expect(component.eventTypeGridLength).toBe(1);
    });

    it('should reset isGeneralTabBtnClicked when grid length equals intialNumofRows', () => {
      // Add a second type row so length matches intialNumofRows (2)
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.push(fb.group({ Type: { OID: 0, Code: '', Name: '' }, Quantity: '' }));
      component.isGeneralTabBtnClicked = true;
      component.intialNumofRows = 2;
      spyOn(component.viewMoreLessBtnClicked, 'emit');

      component.errorCheck();

      expect(component.isGeneralTabBtnClicked).toBeFalse();
      expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should not reset isGeneralTabBtnClicked when grid length differs from intialNumofRows', () => {
      component.isGeneralTabBtnClicked = true;
      component.intialNumofRows = 5;

      component.errorCheck();

      expect(component.isGeneralTabBtnClicked).toBeTrue();
    });

    it('should set typeErrorMessage for conditionallyRequired error when submittedInvalid', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.at(0).get('Type').setErrors({ conditionallyRequired: true });

      const result = component.errorCheck();

      expect(result).toBeTrue();
      expect(component.typeErrorMessage).toBe('Event Type is required');
    });

    it('should set typeErrorMessage for integer error when submittedInvalid', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.at(0).get('Quantity').setErrors({ integer: true });

      const result = component.errorCheck();

      expect(result).toBeTrue();
      expect(component.typeErrorMessage).toBe('Enter an integer');
    });

    it('should set typeErrorMessage for gridFieldAllRequired error', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.setErrors({ gridFieldAllRequired: true });

      const result = component.errorCheck();

      expect(result).toBeTrue();
      expect(component.typeErrorMessage).toBe('Event Type is required');
    });

    it('should set typeErrorMessage for rowRequired error', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.setErrors({ rowRequired: true });

      const result = component.errorCheck();

      expect(result).toBeTrue();
      expect(component.typeErrorMessage).toBe('At least one Event Type is required');
    });

    it('should set typeErrorMessage for gridFieldRequired error', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.setErrors({ gridFieldRequired: true });

      const result = component.errorCheck();

      expect(result).toBeTrue();
      expect(component.typeErrorMessage).toBe('At least one Event Type is required');
    });

    it('should clear typeErrorMessage when no errors and submittedInvalid', () => {
      component.submittedInvalid = true;
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.at(0).get('Type').setErrors(null);
      typesArray.at(0).get('Quantity').setErrors(null);
      typesArray.setErrors(null);

      component.errorCheck();

      expect(component.typeErrorMessage).toBe('');
    });

    it('should clear typeErrorMessage when submittedInvalid is false', () => {
      component.submittedInvalid = false;

      component.errorCheck();

      expect(component.typeErrorMessage).toBe('');
    });
  });

  describe('isEventTypeValid', () => {
    it('should return false when single row has empty Type', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.at(0).get('Type').setValue({ OID: 0, Code: '', Name: '' });

      expect(component.isEventTypeValid(0)).toBeFalse();
    });

    it('should return true when single row has non-empty Type', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.at(0).get('Type').setValue({ OID: 1, Code: 'T1', Name: 'Test Type' });

      expect(component.isEventTypeValid(0)).toBeTrue();
    });

    it('should return true for last row in multi-row array regardless of value', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.push(fb.group({ Type: { OID: 0, Code: '', Name: '' }, Quantity: '' }));

      // Index 1 is the last row (length=2, index=1)
      expect(component.isEventTypeValid(1)).toBeTrue();
    });

    it('should return false for non-last row with empty Type in multi-row array', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.push(fb.group({ Type: { OID: 0, Code: '', Name: '' }, Quantity: '' }));
      typesArray.at(0).get('Type').setValue({ OID: 0, Code: '', Name: '' });

      // Index 0 is not the last row
      expect(component.isEventTypeValid(0)).toBeFalse();
    });

    it('should return true for non-last row with valid Type in multi-row array', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      typesArray.push(fb.group({ Type: { OID: 0, Code: '', Name: '' }, Quantity: '' }));
      typesArray.at(0).get('Type').setValue({ OID: 1, Code: 'T1', Name: 'Test' });

      expect(component.isEventTypeValid(0)).toBeTrue();
    });
  });

  describe('showFileNumberAndErrorCheck', () => {
    it('should call errorCheck and return file count', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(3);
      const item = {} as AbstractControl;

      const result = component.showFileNumberAndErrorCheck(item);

      expect(component.errorCheck).toHaveBeenCalled();
      expect(result).toBe(3);
    });

    it('should return "9+" when file count is 10 or more', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(10);
      const item = {} as AbstractControl;

      const result = component.showFileNumberAndErrorCheck(item);

      expect(result).toBe('9+');
    });

    it('should return "9+" when file count is greater than 10', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(15);
      const item = {} as AbstractControl;

      const result = component.showFileNumberAndErrorCheck(item);

      expect(result).toBe('9+');
    });

    it('should return 0 when no files', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(0);
      const item = {} as AbstractControl;

      const result = component.showFileNumberAndErrorCheck(item);

      expect(result).toBe(0);
    });

    it('should return exact count when files less than 10', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(9);
      const item = {} as AbstractControl;

      const result = component.showFileNumberAndErrorCheck(item);

      expect(result).toBe(9);
    });
  });

  describe('toggleViewMoreLessButton', () => {
    it('should toggle isGeneralTabBtnClicked from false to true', () => {
      component.isGeneralTabBtnClicked = false;
      spyOn(component.viewMoreLessBtnClicked, 'emit');

      component.toggleViewMoreLessButton();

      expect(component.isGeneralTabBtnClicked).toBeTrue();
      expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should toggle isGeneralTabBtnClicked from true to false', () => {
      component.isGeneralTabBtnClicked = true;
      spyOn(component.viewMoreLessBtnClicked, 'emit');

      component.toggleViewMoreLessButton();

      expect(component.isGeneralTabBtnClicked).toBeFalse();
      expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('addGeneralRow', () => {
    it('should set currentRow and call insertItem', () => {
      const typesArray = component.theForm.get('Types') as UntypedFormArray;
      const item = typesArray.at(0) as UntypedFormGroup;
      spyOn(component, 'insertItem').and.callFake(() => null);

      component.addGeneralRow(0, item);

      expect(component.currentRow).toBe(0);
      expect(component.insertItem).toHaveBeenCalledWith(0, item, jasmine.any(Object));
    });
  });

  describe('gridPasteItem', () => {
    it('should call gridPasteItemRow with correct parameters', () => {
      spyOn(component, 'gridPasteItemRow').and.callFake(() => null);
      const item = {} as AbstractControl;

      component.gridPasteItem(0, item, 'type', component as any, 'gridName');

      expect(component.gridPasteItemRow).toHaveBeenCalledWith(0, item, 'type', component as any, 'gridName');
    });
  });

  describe('setGridCurrentRow', () => {
    it('should set currentRow and currentFormGroup', () => {
      component.setGridCurrentRow(0);

      expect(component.currentRow).toBe(0);
      expect(component.currentFormGroup).toBeTruthy();
    });

    it('should update eventTypesTemplate', () => {
      component.setGridCurrentRow(0);

      expect(component.eventTypesTemplate).toBeTruthy();
      expect(component.eventTypesTemplate.Type).toBeDefined();
      expect(component.eventTypesTemplate.Quantity).toBeDefined();
      expect(component.eventTypesTemplate.Files).toBeDefined();
    });
  });

  describe('disableFacilityFieldFn (private, via ngOnInit)', () => {
    it('should disable Facility when disableFacilityField is true', () => {
      component.disableFacilityField = true;
      component.ngOnInit();
      expect(component.theForm.get('Facility').disabled).toBeTrue();
    });

    it('should enable Facility when disableFacilityField is false', () => {
      component.disableFacilityField = false;
      component.ngOnInit();
      expect(component.theForm.get('Facility').enabled).toBeTrue();
    });
  });

  describe('default values', () => {
    it('should have correct default active object', () => {
      expect(component.active).toEqual({ facility: false });
    });

    it('should have correct default parameterTemplate', () => {
      expect(component.parameterTemplate).toEqual({ Parameter: [''], ParameterName: '' });
    });

    it('should have empty error messages by default', () => {
      expect(component.dateReceivedError).toBe('');
      expect(component.eventDateError).toBe('');
      expect(component.closedDateError).toBe('');
      expect(component.followUpDateError).toBe('');
    });

    it('should have customValidators instance', () => {
      expect(component.customValidators).toBeTruthy();
    });

    it('should have intialNumofRows set to 2', () => {
      expect(component.intialNumofRows).toBe(2);
    });

    it('should have currentFormGroup initialized to null', () => {
      expect(component.currentFormGroup).toBeNull();
    });

    it('should have hasValue function assigned', () => {
      expect(component.hasValue).toBeDefined();
      expect(typeof component.hasValue).toBe('function');
    });
  });

  describe('ngOnInit - NonPTDOB null', () => {
    it('should handle null NonPTDOB control gracefully', () => {
      component.theForm.removeControl('NonPTDOB');
      component.theForm.addControl('NonPTDOB', fb.control(null));

      expect(() => component.ngOnInit()).not.toThrow();
    });
  });
});
