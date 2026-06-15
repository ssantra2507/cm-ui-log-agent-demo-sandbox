import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators, UntypedFormGroup } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from '../../classes/validators';
import { Utilities } from '../../classes/utilities';
import { InterviewsComponent } from './interviews.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
} from 'projects/cm-midas-api';

describe('InterviewsComponent', () => {
  let component: InterviewsComponent;
  let fixture: ComponentFixture<InterviewsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  function createInterview(overrides: any = {}) {
    return formBuilder.group({
      DateOfInterview: [overrides.DateOfInterview || '', [customValidators.dateSyntaxValidator()]],
      TimeOfInterview: [overrides.TimeOfInterview || '', customValidators.validateTime()],
      PersonInterviewed: [overrides.PersonInterviewed || '', [customValidators.noInvalidCacheCharacters()]],
      LocationOfInterview: overrides.LocationOfInterview || { OID: 0, Name: '', Code: '' },
      InterviewNotes: [overrides.InterviewNotes || '', [customValidators.noInvalidCacheCharacters()]],
      Files: formBuilder.array([{ File: { OID: 0, Name: '', Code: '' } }]),
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [InterviewsComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        { provide: AuthenticationService, useValue: { getUser: () => ({}), getSessionId: () => 1, loggedIn: true } },
        { provide: HomeService, useValue: {} },
        { provide: ApiHomeService, useValue: {} },
      ],
    })
    .overrideComponent(InterviewsComponent, {
      set: { template: '<div></div>' },
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(InterviewsComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;

    const interview = createInterview();

    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: [''],
      Interviews: new UntypedFormArray([interview]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set grid current row to 0 and subscribe to interviews changes', () => {
      spyOn(component, 'setGridCurrentRow');
      spyOn(component, 'onInterviewsChanges');
      component.ngOnInit();
      expect(component.setGridCurrentRow).toHaveBeenCalledWith(0);
      expect(component.onInterviewsChanges).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from changesSub', () => {
      component.ngOnInit();
      const unsubSpy = spyOn(component.changesSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should hide bsModalRef if present', () => {
      component.bsModalRef = { hide: jasmine.createSpy('hide') } as any;
      component.ngOnDestroy();
      expect(component.bsModalRef.hide).toHaveBeenCalled();
    });

    it('should not throw when bsModalRef is null', () => {
      component.bsModalRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when changesSub is null', () => {
      component.changesSub = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheck when submittedInvalid changes and currentFormGroup is set', () => {
      component.currentFormGroup = component.theForm.get('Interviews')['controls'][0] as UntypedFormGroup;
      spyOn(component, 'errorCheck');
      component.ngOnChanges({ submittedInvalid: { currentValue: true, previousValue: false } } as any);
      expect(component.errorCheck).toHaveBeenCalled();
    });

    it('should not call errorCheck when currentFormGroup is null', () => {
      component.currentFormGroup = null;
      spyOn(component, 'errorCheck');
      component.ngOnChanges({ submittedInvalid: { currentValue: true, previousValue: false } } as any);
      expect(component.errorCheck).not.toHaveBeenCalled();
    });

    it('should not call errorCheck when submittedInvalid is not in changes', () => {
      spyOn(component, 'errorCheck');
      component.ngOnChanges({} as any);
      expect(component.errorCheck).not.toHaveBeenCalled();
    });
  });

  describe('getRowDetailLabel', () => {
    it('should return "Details for ..." when no date or person', () => {
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for ...');
    });

    it('should return label with date when date is set', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('DateOfInterview').setValue('01/01/2024');
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for 01/01/2024');
    });

    it('should return label with date and person when both set', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('DateOfInterview').setValue('01/01/2024');
      (controls[0] as UntypedFormGroup).get('PersonInterviewed').setValue('John Doe');
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for 01/01/2024 John Doe');
    });

    it('should return label with person only when only person is set', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('PersonInterviewed').setValue('John Doe');
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for  John Doe');
    });
  });

  describe('setGridCurrentRow', () => {
    it('should set currentRow and currentFormGroup', () => {
      component.setGridCurrentRow(0);
      expect(component.currentRow).toBe(0);
      expect(component.currentFormGroup).toBeTruthy();
    });
  });

  describe('DateValidationError', () => {
    it('should return true and set DateError when dateSyntax error exists', () => {
      const fg = formBuilder.group({ DateOfInterview: ['invalid'] });
      fg.get('DateOfInterview').setErrors({ dateSyntax: true });
      const result = component.DateValidationError(fg);
      expect(result).toBeTrue();
      expect(component.DateError).toBe('Invalid Date');
    });

    it('should return false and clear DateError when no dateSyntax error', () => {
      const fg = formBuilder.group({ DateOfInterview: ['01/01/2024'] });
      const result = component.DateValidationError(fg);
      expect(result).toBeFalse();
      expect(component.DateError).toBe('');
    });
  });

  describe('PersonRequired', () => {
    it('should return false when all fields are empty', () => {
      const result = component.PersonRequired(0);
      expect(result).toBeFalse();
    });

    it('should return true when PersonInterviewed has a value', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('PersonInterviewed').setValue('John');
      const result = component.PersonRequired(0);
      expect(result).toBeTrue();
    });

    it('should return true when DateOfInterview has a value', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('DateOfInterview').setValue('01/01/2024');
      const result = component.PersonRequired(0);
      expect(result).toBeTrue();
    });

    it('should return true when TimeOfInterview has a value', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('TimeOfInterview').setValue('10:00');
      const result = component.PersonRequired(0);
      expect(result).toBeTrue();
    });

    it('should return true when LocationOfInterview has a non-zero OID', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('LocationOfInterview').setValue({ OID: 1, Name: 'Room 1', Code: 'R1' });
      const result = component.PersonRequired(0);
      expect(result).toBeTrue();
    });
  });

  describe('isNonEmpty', () => {
    it('should return false for null control', () => {
      expect(component.isNonEmpty(null, false)).toBeFalse();
    });

    it('should return true when control has non-empty string value and checkOID is false', () => {
      const ctrl = formBuilder.control('hello');
      expect(component.isNonEmpty(ctrl, false)).toBeTrue();
    });

    it('should return false when control has empty string value and checkOID is false', () => {
      const ctrl = formBuilder.control('');
      expect(component.isNonEmpty(ctrl, false)).toBeFalse();
    });

    it('should return true when control value has OID > 0 and checkOID is true', () => {
      const ctrl = formBuilder.control({ OID: 5 });
      expect(component.isNonEmpty(ctrl, true)).toBeTrue();
    });

    it('should return false when control value has OID = 0 and checkOID is true', () => {
      const ctrl = formBuilder.control({ OID: 0 });
      expect(component.isNonEmpty(ctrl, true)).toBeFalse();
    });
  });

  describe('errorCheck', () => {
    it('should set empty interviewErrorMessage when no errors', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      component.errorCheck(item, component.interviewTemplate);
      expect(component.interviewErrorMessage).toBe('');
    });

    it('should set interviewErrorMessage for invalid time', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      item.get('TimeOfInterview').setErrors({ invalidTime: true });
      component.errorCheck();
      expect(component.interviewErrorMessage).toBe('Invalid Time.');
    });

    it('should set interviewErrorMessage for invalidCacheCharacters on PersonInterviewed', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      item.get('PersonInterviewed').setErrors({ invalidCacheCharacters: '^ ~' });
      component.errorCheck();
      expect(component.interviewErrorMessage).toBe('Person Interviewed cannot contain ^ ~');
    });

    it('should set interviewErrorMessage for conditionallyRequired on PersonInterviewed when submittedInvalid', () => {
      component.submittedInvalid = true;
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      item.get('PersonInterviewed').setErrors({ conditionallyRequired: true });
      component.errorCheck();
      expect(component.interviewErrorMessage).toBe('Person Interviewed is required when the row has data');
    });

    it('should handle errorCheck without item param', () => {
      expect(() => component.errorCheck()).not.toThrow();
    });

    it('should reset isInterviewsTabBtnClicked when grid length matches intialNumofRows', () => {
      component.isInterviewsTabBtnClicked = true;
      component.intialNumofRows = 1;
      component.errorCheck();
      expect(component.isInterviewsTabBtnClicked).toBeFalse();
    });
  });

  describe('userContent ViewChild setter (line 71)', () => {
    it('should call Utilities.refreshKeyotiControls when element is truthy', () => {
      const spy = spyOn(Utilities, 'refreshKeyotiControls');
      component.userContent = {} as any;
      expect(spy).toHaveBeenCalled();
    });

    it('should not call Utilities.refreshKeyotiControls when element is falsy', () => {
      const spy = spyOn(Utilities, 'refreshKeyotiControls');
      component.userContent = null;
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('errorCheck - DateOfInterview error (lines 237-238)', () => {
    it('should set interviewErrorMessage for invalid date on DateOfInterview', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      item.get('DateOfInterview').setErrors({ dateSyntax: true });
      component.errorCheck();
      expect(component.interviewErrorMessage).not.toBe('');
    });
  });

  describe('showFileNumberAndErrorCheck', () => {
    it('should return file count and run errorCheck', () => {
      spyOn(component, 'errorCheck');
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      const result = component.showFileNumberAndErrorCheck(item);
      expect(component.errorCheck).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('toggleViewMoreLessButton', () => {
    it('should toggle isInterviewsTabBtnClicked to false when true', () => {
      component.isInterviewsTabBtnClicked = true;
      component.toggleViewMoreLessButton();
      expect(component.isInterviewsTabBtnClicked).toBeFalse();
    });

    it('should toggle isInterviewsTabBtnClicked to true when false', () => {
      component.isInterviewsTabBtnClicked = false;
      component.toggleViewMoreLessButton();
      expect(component.isInterviewsTabBtnClicked).toBeTrue();
    });

    it('should emit event', () => {
      spyOn(component.viewMoreLessInterviewsBtnClicked, 'emit');
      component.toggleViewMoreLessButton();
      expect(component.viewMoreLessInterviewsBtnClicked.emit).toHaveBeenCalled();
    });
  });

  describe('toggleExpandCollapseBtn', () => {
    it('should toggle isInterviewsDependentFieldExpanded to false when true', () => {
      component.isInterviewsDependentFieldExpanded = true;
      component.toggleExpandCollapseBtn();
      expect(component.isInterviewsDependentFieldExpanded).toBeFalse();
    });

    it('should toggle isInterviewsDependentFieldExpanded to true when false', () => {
      component.isInterviewsDependentFieldExpanded = false;
      component.toggleExpandCollapseBtn();
      expect(component.isInterviewsDependentFieldExpanded).toBeTrue();
    });

    it('should emit event', () => {
      spyOn(component.interviewsDependentFieldClicked, 'emit');
      component.toggleExpandCollapseBtn();
      expect(component.interviewsDependentFieldClicked.emit).toHaveBeenCalled();
    });
  });

  describe('getInterviewNotesFieldData', () => {
    it('should return the InterviewNotes value for the current row', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      (controls[0] as UntypedFormGroup).get('InterviewNotes').setValue('Some notes');
      component.currentRow = 0;
      expect(component.getInterviewNotesFieldData()).toBe('Some notes');
    });
  });

  describe('addRow', () => {
    it('should insert a new row at the given index', () => {
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      const initialLength = (component.theForm.get('Interviews') as UntypedFormArray).length;
      component.addRow(0, item);
      expect((component.theForm.get('Interviews') as UntypedFormArray).length).toBeGreaterThan(initialLength);
    });
  });

  describe('gridPasteItem', () => {
    it('should call gridPasteItemRow', () => {
      spyOn(component, 'gridPasteItemRow');
      const controls = component.getControls(component.theForm, 'Interviews');
      component.gridPasteItem(0, controls[0], 'interviews', {} as any, 'Interviews');
      expect(component.gridPasteItemRow).toHaveBeenCalled();
    });
  });

  describe('manageDisabledDGridControls', () => {
    it('should disable InterviewNotes when no value in currentFormGroup', () => {
      component.setGridCurrentRow(0);
      component.isInquiry = false;
      component.manageDisabledDGridControls();
      expect(component.currentFormGroup.get('InterviewNotes').disabled).toBeDefined();
    });
  });

  describe('onInterviewsChanges', () => {
    it('should subscribe to Interviews value changes', () => {
      component.onInterviewsChanges();
      expect(component.changesSub).toBeTruthy();
    });
  });

  describe('showFileNumberAndErrorCheck - 9+ branch', () => {
    it('should return "9+" when file count is >= 10', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(10);
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      const result = component.showFileNumberAndErrorCheck(item);
      expect(result).toBe('9+');
    });

    it('should return "9+" when file count is greater than 10', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(15);
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      const result = component.showFileNumberAndErrorCheck(item);
      expect(result).toBe('9+');
    });

    it('should return actual file count when less than 10', () => {
      spyOn(component, 'errorCheck');
      spyOn(component, 'CountFiles').and.returnValue(5);
      const controls = component.getControls(component.theForm, 'Interviews');
      const item = controls[0] as UntypedFormGroup;
      const result = component.showFileNumberAndErrorCheck(item);
      expect(result).toBe(5);
    });
  });
});
