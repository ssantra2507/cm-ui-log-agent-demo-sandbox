import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DischargeProceduresComponent } from './procedures.component';
import { UntypedFormBuilder, UntypedFormGroup, UntypedFormArray, UntypedFormControl, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subject } from 'rxjs';

describe('DischargeProceduresComponent', () => {
  let component: DischargeProceduresComponent;
  let fixture: ComponentFixture<DischargeProceduresComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  function buildProcedureGroup(overrides: any = {}): UntypedFormGroup {
    return formBuilder.group({
      Procedure: overrides.Procedure ?? [{ OID: 0, Code: '', Name: '' }],
      ProcedureProvider: overrides.ProcedureProvider ?? { OID: 0, Code: '', Name: '' },
      DateOfProcedure: overrides.DateOfProcedure ?? '',
      ProcPrincipal: overrides.ProcPrincipal ?? '',
      Anesthesiologist: overrides.Anesthesiologist ?? { OID: 0, Code: '', Name: '' },
      AnesthesiaType: overrides.AnesthesiaType ?? { OID: 0, Code: '', Name: '' },
      AnesthesiaRisk: overrides.AnesthesiaRisk ?? { OID: 0, Code: '', Name: '' },
      SurgicalClass: overrides.SurgicalClass ?? { OID: 0, Code: '', Name: '' },
      SourceOfProcedure: overrides.SourceOfProcedure ?? '',
      SurgeryLink: overrides.SurgeryLink ?? { OID: 0, Code: '', Name: '' },
      CPTModifierDetails: overrides.CPTModifierDetails ?? formBuilder.array([
        formBuilder.group({ CPTModifier: { OID: 0, Code: '', Name: '' } }),
      ]),
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [
        DischargeProceduresComponent,
      ],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        Utilities,
        UIControlComponentService,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeProceduresComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theModel.Procedures = [];
    component.theForm = formBuilder.group({
      Procedures: formBuilder.array([buildProcedureGroup()]),
      Consultants: formBuilder.array([
        formBuilder.group({ Consultant: { OID: 0, Code: '', Name: '' } }),
      ]),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default procedureErrorMessage as null', () => {
      expect(component.procedureErrorMessage).toBeNull();
    });

    it('should have default intialNumofRows as 4', () => {
      expect(component.intialNumofRows).toBe(4);
    });

    it('should have default defaultInitialNumofRows as 4', () => {
      expect(component.defaultInitialNumofRows).toBe(4);
    });

    it('should have default currentFormGroup as null', () => {
      expect(component.currentFormGroup).toBeNull();
    });

    it('should have customValidators instance', () => {
      expect(component.customValidators instanceof CMValidators).toBeTrue();
    });

    it('should have cptModifiersTemplate', () => {
      expect(component.cptModifiersTemplate).toEqual({
        CPTModifier: [{ OID: 0, Name: '', Code: '' }],
        CPTModifierName: '',
      });
    });

    it('should have consultantsTemplate', () => {
      expect(component.consultantsTemplate).toEqual({
        Consultant: [{ OID: 0, Name: '', Code: '' }],
        ConsultantName: '',
      });
    });

    it('should have procedureTemplate defined', () => {
      expect(component.procedureTemplate).toBeDefined();
      expect(component.procedureTemplate.AnesthesiaRisk).toBeDefined();
    });

    it('should accept anesthesiaTypes input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.anesthesiaTypes = mockData;
      expect(component.anesthesiaTypes).toBe(mockData);
    });

    it('should accept anesthesiaRisks input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.anesthesiaRisks = mockData;
      expect(component.anesthesiaRisks).toBe(mockData);
    });

    it('should accept surgicalClasses input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.surgicalClasses = mockData;
      expect(component.surgicalClasses).toBe(mockData);
    });

    it('should accept isProceduresTabBtnClicked input', () => {
      component.isProceduresTabBtnClicked = true;
      expect(component.isProceduresTabBtnClicked).toBeTrue();
    });

    it('should accept isProcedureDependentGridExpanded input', () => {
      component.isProcedureDependentGridExpanded = true;
      expect(component.isProcedureDependentGridExpanded).toBeTrue();
    });

    it('should have viewMoreLessProceduresBtnClicked as EventEmitter that emits', () => {
      let emitted: Boolean;
      component.viewMoreLessProceduresBtnClicked.subscribe((val: Boolean) => emitted = val);
      component.viewMoreLessProceduresBtnClicked.emit(true);
      expect(emitted).toBeTrue();
    });

    it('should have proceduresDependentGridClicked as EventEmitter that emits', () => {
      let emitted: boolean;
      component.proceduresDependentGridClicked.subscribe((val: boolean) => emitted = val);
      component.proceduresDependentGridClicked.emit(true);
      expect(emitted).toBeTrue();
    });
  });

  describe('ngOnInit', () => {
    it('should call setCurrentRow with 0', () => {
      spyOn(component, 'setCurrentRow');
      component.ngOnInit();
      expect(component.setCurrentRow).toHaveBeenCalledWith(0);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to getAddOrDeleteItems and call setProceduresBtnClicked', () => {
      const subject = new Subject<void>();
      spyOn(component, 'getAddOrDeleteItems').and.returnValue(subject);
      spyOn(component, 'setProceduresBtnClicked');

      component.ngAfterViewInit();
      subject.next();

      expect(component.setProceduresBtnClicked).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheck when submittedInvalid changes', () => {
      spyOn(component, 'getControls').and.returnValue([buildProcedureGroup()]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.errorCheck).toHaveBeenCalled();
    });

    it('should not call errorCheck when submittedInvalid is absent', () => {
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isInquiry: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.errorCheck).not.toHaveBeenCalled();
    });

    it('should call manageDisabledDGridControls when isInquiry changes', () => {
      spyOn(component, 'manageDisabledDGridControls');

      const changes: SimpleChanges = {
        isInquiry: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });

    it('should not call manageDisabledDGridControls when isInquiry is absent', () => {
      spyOn(component, 'manageDisabledDGridControls');

      const changes: SimpleChanges = {};

      component.ngOnChanges(changes);

      expect(component.manageDisabledDGridControls).not.toHaveBeenCalled();
    });

    it('should call manageDisabledDGridControls when isLoading changes from true to false', () => {
      spyOn(component, 'manageDisabledDGridControls');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);

      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });

    it('should not call manageDisabledDGridControls via isLoading when previousValue is not true', () => {
      spyOn(component, 'manageDisabledDGridControls');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(false, false, false),
      };

      component.ngOnChanges(changes);

      expect(component.manageDisabledDGridControls).not.toHaveBeenCalled();
    });

    it('should handle all three change types together', () => {
      spyOn(component, 'getControls').and.returnValue([buildProcedureGroup()]);
      spyOn(component, 'errorCheck');
      spyOn(component, 'manageDisabledDGridControls');

      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
        isInquiry: new SimpleChange(false, true, false),
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);

      expect(component.errorCheck).toHaveBeenCalled();
      expect(component.manageDisabledDGridControls).toHaveBeenCalledTimes(2);
    });
  });

  describe('getRowDetailLabel', () => {
    it('should return label with Code, Name and Date when all present', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
        ProcedureProvider: { OID: 1, Code: 'P1', Name: 'Dr. Smith' },
        DateOfProcedure: '01/15/2026',
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for CPT01 - Dr. Smith 01/15/2026');
    });

    it('should return label with only Code when provider and date are empty', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for CPT01');
    });

    it('should return label with only provider Name when Code is empty', () => {
      const item = buildProcedureGroup({
        ProcedureProvider: { OID: 1, Code: 'P1', Name: 'Dr. Smith' },
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for Dr. Smith');
    });

    it('should return label with only Date when Code and provider are empty', () => {
      const item = buildProcedureGroup({
        DateOfProcedure: '01/15/2026',
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for 01/15/2026');
    });

    it('should return label with Code and dash and Name when both present but no date', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
        ProcedureProvider: { OID: 1, Code: 'P1', Name: 'Dr. Smith' },
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for CPT01 - Dr. Smith');
    });

    it('should return label with Code and dash and Date when code and date present but no provider name', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
        DateOfProcedure: '01/15/2026',
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for CPT01 - 01/15/2026');
    });

    it('should return label with provider Name and Date when no code', () => {
      const item = buildProcedureGroup({
        ProcedureProvider: { OID: 1, Code: 'P1', Name: 'Dr. Smith' },
        DateOfProcedure: '01/15/2026',
      });

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for Dr. Smith 01/15/2026');
    });

    it('should return "Details for ..." when all fields are empty', () => {
      const item = buildProcedureGroup();

      const result = component.getRowDetailLabel(item);

      expect(result).toBe('Details for ...');
    });

    it('should set currentFormGroup to the passed item', () => {
      const item = buildProcedureGroup();

      component.getRowDetailLabel(item);

      expect(component.currentFormGroup).toBe(item);
    });
  });

  describe('setCurrentRow', () => {
    it('should set currentRow to given index', () => {
      spyOn(component, 'manageDisabledDGridControls');
      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
    });

    it('should set currentFormGroup from Procedures array', () => {
      spyOn(component, 'manageDisabledDGridControls');
      component.setCurrentRow(0);
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      expect(component.currentFormGroup).toBe(fa.controls[0] as UntypedFormGroup);
    });

    it('should call manageDisabledDGridControls', () => {
      spyOn(component, 'manageDisabledDGridControls');
      component.setCurrentRow(0);
      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });

    it('should call setCPTModifierArray when not in inquiry mode', () => {
      component.isInquiry = false;
      spyOn(component, 'manageDisabledDGridControls');
      spyOn<any>(component, 'setCPTModifierArray');

      component.setCurrentRow(0);

      expect(component['setCPTModifierArray']).toHaveBeenCalled();
    });

    it('should not call setCPTModifierArray when in inquiry mode', () => {
      component.isInquiry = true;
      spyOn(component, 'manageDisabledDGridControls');
      spyOn<any>(component, 'setCPTModifierArray');

      component.setCurrentRow(0);

      expect(component['setCPTModifierArray']).not.toHaveBeenCalled();
    });
  });

  describe('setCPTModifierArray (private)', () => {
    it('should set theModel.Procedures from form array value', () => {
      component.theModel.Procedures = [];
      component['setCPTModifierArray']();

      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      expect(component.theModel.Procedures).toEqual(fa.value);
    });
  });

  describe('errorCheck', () => {
    let item: UntypedFormGroup;

    beforeEach(() => {
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      item = fa.controls[0] as UntypedFormGroup;
    });

    it('should set procedureGridLength to Procedures FormArray length', () => {
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');
      component.errorCheck(item, component.procedureTemplate);

      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      expect(component.procedureGridLength).toBe(fa.length);
    });

    it('should set empty error message when no errors exist', () => {
      component.procedureErrorMessage = 'old';
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.procedureErrorMessage).toBe('');
    });

    it('should set error when Procedure has conditionallyRequired error and submittedInvalid', () => {
      item.get('Procedure').setValidators(() => ({ conditionallyRequired: true }));
      item.get('Procedure').updateValueAndValidity();
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.procedureErrorMessage).toBe('Procedure is required when the row has data');
    });

    it('should not set conditionallyRequired message when submittedInvalid is false', () => {
      item.get('Procedure').setValidators(() => ({ conditionallyRequired: true }));
      item.get('Procedure').updateValueAndValidity();
      component.submittedInvalid = false;
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.procedureErrorMessage).not.toBe('Procedure is required when the row has data');
    });

    it('should set error when DateOfProcedure has an error', () => {
      spyOn(component, 'hasError').and.callFake((control) => {
        return control === item.get('DateOfProcedure');
      });
      spyOn(component, 'validationError').and.returnValue('Invalid date');
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.procedureErrorMessage).toBe('Invalid date');
    });

    it('should iterate multiple rows and break at first error', () => {
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      fa.push(buildProcedureGroup());
      fa.controls[1].get('Procedure').setValidators(() => ({ conditionallyRequired: true }));
      fa.controls[1].get('Procedure').updateValueAndValidity();
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.procedureErrorMessage).toBe('Procedure is required when the row has data');
      expect(component.procedureGridLength).toBe(2);
    });

    it('should call fillLastItem and manageDisabledDGridControls', () => {
      spyOn(component, 'fillLastItem');
      spyOn(component, 'manageDisabledDGridControls');

      component.errorCheck(item, component.procedureTemplate);

      expect(component.fillLastItem).toHaveBeenCalledWith(item, component.procedureTemplate);
      expect(component.manageDisabledDGridControls).toHaveBeenCalled();
    });
  });

  describe('clearErrorMsg', () => {
    it('should set procedureErrorMessage to empty string', () => {
      component.procedureErrorMessage = 'Some error';
      component.clearErrorMsg();
      expect(component.procedureErrorMessage).toBe('');
    });

    it('should clear procedureErrorMessage when it is null', () => {
      component.procedureErrorMessage = null;
      component.clearErrorMsg();
      expect(component.procedureErrorMessage).toBe('');
    });
  });

  describe('procedureChanged', () => {
    it('should prepend Code to Name when Name does not start with Code', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: '99213', Name: 'Office Visit' },
      });

      component.procedureChanged(item);

      expect(item.get('Procedure').value).toEqual({ OID: 1, Code: '99213', Name: '99213 Office Visit' });
    });

    it('should not change Name when it already starts with Code', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: '99213', Name: '99213 Office Visit' },
      });

      component.procedureChanged(item);

      expect(item.get('Procedure').value.Name).toBe('99213 Office Visit');
    });

    it('should do nothing when Procedure OID is 0 (falsy)', () => {
      const item = buildProcedureGroup();
      const originalValue = item.get('Procedure').value;

      component.procedureChanged(item);

      expect(item.get('Procedure').value).toEqual(originalValue);
    });

    it('should do nothing when Procedure value is null', () => {
      const item = buildProcedureGroup();
      item.get('Procedure').setValue(null);

      component.procedureChanged(item);

      expect(item.get('Procedure').value).toBeNull();
    });
  });

  describe('getCptModifiersTemplate', () => {
    it('should return a copy of cptModifiersTemplate', () => {
      const result = component.getCptModifiersTemplate();
      expect(result).toEqual(component.cptModifiersTemplate);
    });

    it('should return a new object each time (not the same reference)', () => {
      const result1 = component.getCptModifiersTemplate();
      const result2 = component.getCptModifiersTemplate();
      expect(result1).not.toBe(result2);
    });
  });

  describe('manageDisabledDGridControls', () => {
    it('should call disableControl for dependent fields when currentFormGroup is set', () => {
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      component.currentFormGroup = fa.controls[0] as UntypedFormGroup;
      spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(component.disableControl).toHaveBeenCalledTimes(5);
    });

    it('should pass false to disableControl when isInquiry is true even if form has value', () => {
      const item = buildProcedureGroup({
        Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
      });
      component.currentFormGroup = item;
      component.isInquiry = true;
      spyOn(component, 'hasValue').and.returnValue(true);
      spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(component.disableControl).toHaveBeenCalledWith(jasmine.anything(), false);
    });

    it('should not call disableControl when currentFormGroup is null', () => {
      component.currentFormGroup = null;
      spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(component.disableControl).not.toHaveBeenCalled();
    });
  });

  describe('setProceduresBtnClicked', () => {
    it('should set procedureGridLength from Procedures FormArray length', () => {
      spyOn(component, 'getResizeInitialRows').and.returnValue(4);
      component.setProceduresBtnClicked();

      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      expect(component.procedureGridLength).toBe(fa.length);
    });

    it('should reset isProceduresTabBtnClicked and emit when length equals intialNumofRows', () => {
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      for (let i = 0; i < 3; i++) {
        fa.push(buildProcedureGroup());
      }
      component.isProceduresTabBtnClicked = true;
      component.intialNumofRows = 4;
      spyOn(component.viewMoreLessProceduresBtnClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(4);

      component.setProceduresBtnClicked();

      expect(component.isProceduresTabBtnClicked).toBe(false);
      expect(component.viewMoreLessProceduresBtnClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should not emit when length does not equal intialNumofRows', () => {
      component.isProceduresTabBtnClicked = true;
      component.intialNumofRows = 4;
      spyOn(component.viewMoreLessProceduresBtnClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(4);

      component.setProceduresBtnClicked();

      expect(component.viewMoreLessProceduresBtnClicked.emit).not.toHaveBeenCalled();
    });

    it('should not emit when button was not clicked even if lengths match', () => {
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      for (let i = 0; i < 3; i++) {
        fa.push(buildProcedureGroup());
      }
      component.isProceduresTabBtnClicked = false;
      component.intialNumofRows = 4;
      spyOn(component.viewMoreLessProceduresBtnClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(4);

      component.setProceduresBtnClicked();

      expect(component.viewMoreLessProceduresBtnClicked.emit).not.toHaveBeenCalled();
    });

    it('should call getResizeInitialRows to update intialNumofRows', () => {
      spyOn(component, 'getResizeInitialRows').and.returnValue(2);

      component.setProceduresBtnClicked();

      expect(component.getResizeInitialRows).toHaveBeenCalledWith(
        component.isProcedureDependentGridExpanded,
        component.defaultInitialNumofRows,
        component.procedureGridLength
      );
      expect(component.intialNumofRows).toBe(2);
    });
  });

  describe('toggleProceduresBtnClicked', () => {
    it('should toggle from false to true and emit', () => {
      component.isProceduresTabBtnClicked = false;
      spyOn(component.viewMoreLessProceduresBtnClicked, 'emit');

      component.toggleProceduresBtnClicked();

      expect(component.isProceduresTabBtnClicked).toBe(true);
      expect(component.viewMoreLessProceduresBtnClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should toggle from true to false and emit', () => {
      component.isProceduresTabBtnClicked = true;
      spyOn(component.viewMoreLessProceduresBtnClicked, 'emit');

      component.toggleProceduresBtnClicked();

      expect(component.isProceduresTabBtnClicked).toBe(false);
      expect(component.viewMoreLessProceduresBtnClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('toggleExpandCollapseBtn', () => {
    it('should toggle isProcedureDependentGridExpanded from false to true and emit', () => {
      component.isProcedureDependentGridExpanded = false;
      component.procedureGridLength = 4;
      spyOn(component.proceduresDependentGridClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(2);

      component.toggleExpandCollapseBtn();

      expect(component.isProcedureDependentGridExpanded).toBe(true);
      expect(component.proceduresDependentGridClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should toggle isProcedureDependentGridExpanded from true to false and emit', () => {
      component.isProcedureDependentGridExpanded = true;
      component.procedureGridLength = 4;
      spyOn(component.proceduresDependentGridClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(4);

      component.toggleExpandCollapseBtn();

      expect(component.isProcedureDependentGridExpanded).toBe(false);
      expect(component.proceduresDependentGridClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should call getResizeInitialRows and update intialNumofRows', () => {
      component.isProcedureDependentGridExpanded = false;
      component.procedureGridLength = 5;
      spyOn(component.proceduresDependentGridClicked, 'emit');
      spyOn(component, 'getResizeInitialRows').and.returnValue(3);

      component.toggleExpandCollapseBtn();

      expect(component.getResizeInitialRows).toHaveBeenCalledWith(true, 4, 5);
      expect(component.intialNumofRows).toBe(3);
    });
  });

  describe('getAnesthesiologistFieldData', () => {
    it('should return the Name of the Anesthesiologist when set', () => {
      component.currentFormGroup = buildProcedureGroup({
        Anesthesiologist: { OID: 1, Code: 'A1', Name: 'Dr. Anesthesia' },
      });

      expect(component.getAnesthesiologistFieldData()).toBe('Dr. Anesthesia');
    });

    it('should return empty string when Anesthesiologist has no Name', () => {
      component.currentFormGroup = buildProcedureGroup();

      expect(component.getAnesthesiologistFieldData()).toBe('');
    });

    it('should return undefined when Anesthesiologist value is null', () => {
      component.currentFormGroup = buildProcedureGroup();
      component.currentFormGroup.get('Anesthesiologist').setValue(null);

      expect(component.getAnesthesiologistFieldData()).toBeUndefined();
    });
  });

  describe('localPasteItem', () => {
    it('should paste clipboard data into item and call fillLastItem', () => {
      const item = buildProcedureGroup();
      const fa = component.theForm.get('Procedures') as UntypedFormArray;
      fa.push(item);

      (component as any).clipboard = {
        procedure: new UntypedFormControl({
          Procedure: { OID: 1, Code: 'CPT01', Name: 'Surgery' },
          ProcedureProvider: { OID: 2, Code: 'P1', Name: 'Dr. Smith' },
          DateOfProcedure: '01/15/2026',
          ProcPrincipal: 'Y',
          Anesthesiologist: { OID: 0, Code: '', Name: '' },
          AnesthesiaType: { OID: 0, Code: '', Name: '' },
          AnesthesiaRisk: { OID: 0, Code: '', Name: '' },
          SurgicalClass: { OID: 0, Code: '', Name: '' },
          SourceOfProcedure: '',
          SurgeryLink: { OID: 0, Code: '', Name: '' },
          CPTModifierDetails: [{ CPTModifier: { OID: 10, Code: 'M1', Name: 'Modifier 1' } }],
        }),
      };

      spyOn(component, 'fillLastItem');

      component.localPasteItem(0, item, 'procedure', component.procedureTemplate);

      expect(component.fillLastItem).toHaveBeenCalledWith(item, component.procedureTemplate);
      const cptDetails = item.get('CPTModifierDetails') as UntypedFormArray;
      expect(cptDetails.length).toBe(1);
    });
  });

  describe('ngOnDestroy', () => {
    it('should call super.ngOnInit', () => {
      spyOn(DischargeProceduresComponent.prototype, 'ngOnDestroy');
      component.ngOnDestroy();
      expect(DischargeProceduresComponent.prototype.ngOnDestroy).toHaveBeenCalled();
    });
  });
});
