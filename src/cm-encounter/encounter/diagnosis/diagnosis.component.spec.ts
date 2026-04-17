import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { CMEncounterDiagnosisComponent } from './diagnosis.component';
import { UntypedFormBuilder, UntypedFormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EncounterModel } from '../../classes/encounter-model';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('CMEncounterDiagnosisComponent', () => {
  let component: CMEncounterDiagnosisComponent;
  let fixture: ComponentFixture<CMEncounterDiagnosisComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const emptyDictEntry = { OID: 0, Code: '', Name: '' };
  const customValidators = new CMValidators();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CMEncounterDiagnosisComponent],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService],
    })
      .overrideComponent(CMEncounterDiagnosisComponent, {
        set: { template: '<div></div>' },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CMEncounterDiagnosisComponent);
    component = fixture.componentInstance;

    component.theModel = new EncounterModel();

    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', Validators.required],
      AdmittingSource: emptyDictEntry,
      ReferralSource: emptyDictEntry,
      MedicalGroup: emptyDictEntry,
      AdmittingSpecialty: emptyDictEntry,
      Location: emptyDictEntry,
      PrincipalPayer: emptyDictEntry,
      SecondaryPayer: emptyDictEntry,
      Room: ['', customValidators.noInvalidCacheCharacters()],
      AccommodationType: emptyDictEntry,
      Complaints: formBuilder.array([
        formBuilder.group({ Complaint: ['', customValidators.noInvalidCacheCharacters()] }),
      ]),
      EncounterComments: ['', customValidators.noInvalidCacheCharacters()],
      DiagnosticOrders: formBuilder.array([]),
      Diagnoses: formBuilder.array([
        formBuilder.group({
          DateOfOnset: '',
          Dx: emptyDictEntry,
          DxPrincipal: '',
          PresentOnAdmission: emptyDictEntry,
          Status: emptyDictEntry,
        }),
      ]),
    });

    component.isDiagnosisTabBtnClicked = false;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have @Input properties set and accept new values', () => {
      // presentOnAdmission
      const mockData = { Results: { Dict: [] } } as any;
      component.presentOnAdmission = mockData;
      expect(component.presentOnAdmission).toBe(mockData);

      // isDiagnosisTabBtnClicked
      expect(component.isDiagnosisTabBtnClicked).toBeFalse();
      component.isDiagnosisTabBtnClicked = true;
      expect(component.isDiagnosisTabBtnClicked).toBeTrue();

      // theForm and theModel from inherited MidasTabComponent
      expect(component.theForm).toBeDefined();
      expect(component.theForm instanceof UntypedFormGroup).toBeTrue();
      expect(component.theModel).toBeDefined();
      expect(component.theModel instanceof EncounterModel).toBeTrue();
    });

    it('should have viewMoreLessDiagnosisBtnClicked output emitter that emits values', (done) => {
      expect(component.viewMoreLessDiagnosisBtnClicked).toBeDefined();
      component.viewMoreLessDiagnosisBtnClicked.subscribe((value) => {
        expect(value).toBeTrue();
        done();
      });
      component.viewMoreLessDiagnosisBtnClicked.emit(true);
    });

    it('should have component variables initialized with defaults', () => {
      expect(component.intialNumofRows).toBe(3);
      expect(component.complaintError).toBe('');
      expect(component.currentFormGroup).toBeNull();
      expect(component.diagnosisGridLength).toBeDefined();
      expect(component.onKeyPress).toBeDefined();
      expect(typeof component.onKeyPress).toBe('function');
      expect(component.emptyDictEntry).toEqual({ OID: 0, Code: '', Name: '' });
      expect(component.customValidators).toBeDefined();
    });

    it('should have templates defined with expected fields', () => {
      expect(component.complaintTemplate).toBeDefined();
      expect(component.complaintTemplate.Complaint).toBeDefined();

      expect(component.diagnosticOrdersTemplate).toBeDefined();
      expect(component.diagnosticOrdersTemplate.DiagnosticOrderName).toBe('');

      expect(component.diagnosisTemplate).toBeDefined();
      expect(component.diagnosisTemplate.DateOfOnset).toBe('');
      expect(component.diagnosisTemplate.DxPrincipal).toBe('');
      expect(component.diagnosisTemplate.Dx).toEqual(emptyDictEntry);
      expect(component.diagnosisTemplate.PresentOnAdmission).toEqual(emptyDictEntry);
      expect(component.diagnosisTemplate.Status).toEqual(emptyDictEntry);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set diagnosisGridLength to the number of Diagnoses controls', () => {
      component.ngAfterViewInit();
      expect(component.diagnosisGridLength).toBe(1);

      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      diagnosesArray.push(
        formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
      );
      component.ngAfterViewInit();
      expect(component.diagnosisGridLength).toBe(2);
    });

    it('should reset isDiagnosisTabBtnClicked and emit when grid length equals intialNumofRows and button was clicked', () => {
      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      for (let i = 0; i < 2; i++) {
        diagnosesArray.push(
          formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
        );
      }
      component.isDiagnosisTabBtnClicked = true;
      let emittedValue: any;
      component.viewMoreLessDiagnosisBtnClicked.subscribe((val) => (emittedValue = val));

      component.ngAfterViewInit();

      expect(component.isDiagnosisTabBtnClicked).toBeFalse();
      expect(emittedValue).toBeFalse();
    });

    it('should NOT reset isDiagnosisTabBtnClicked when grid length does not equal intialNumofRows or button was not clicked', () => {
      // Less than intialNumofRows (1 < 3)
      component.isDiagnosisTabBtnClicked = true;
      component.ngAfterViewInit();
      expect(component.isDiagnosisTabBtnClicked).toBeTrue();

      // Equal to intialNumofRows but button not clicked
      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      for (let i = 0; i < 2; i++) {
        diagnosesArray.push(
          formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
        );
      }
      component.isDiagnosisTabBtnClicked = false;
      component.ngAfterViewInit();
      expect(component.isDiagnosisTabBtnClicked).toBeFalse();
    });
  });

  describe('getComplaintError', () => {
    it('should return true and set complaintError when array-level or control-level error exists', () => {
      const complaintsArray = component.theForm.get('Complaints') as any;

      // Array-level error
      complaintsArray.setErrors({ invalidCacheCharacters: '<>' });
      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
      expect(component.complaintError).toBe('<>');

      // Control-level error
      complaintsArray.setErrors(null);
      complaintsArray.controls[0].setErrors({ invalidCacheCharacters: '&' });
      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
    });

    it('should return true when a nested Complaint field has the error', () => {
      const complaintsArray = component.theForm.get('Complaints') as any;
      complaintsArray.setErrors(null);
      complaintsArray.controls[0].setErrors(null);
      complaintsArray.controls[0].get('Complaint').setErrors({ invalidCacheCharacters: '<script>' });

      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
    });

    it('should return false when no controls have the error', () => {
      const complaintsArray = component.theForm.get('Complaints') as any;
      complaintsArray.setErrors(null);
      complaintsArray.controls[0].setErrors(null);
      complaintsArray.controls[0].get('Complaint').setErrors(null);

      expect(component.getComplaintError('invalidCacheCharacters')).toBeFalse();
      expect(component.getComplaintError('nonExistentError')).toBeFalse();
    });

    it('should check multiple controls and find error on second control', () => {
      const complaintsArray = component.theForm.get('Complaints') as any;
      complaintsArray.push(
        formBuilder.group({ Complaint: ['valid text', customValidators.noInvalidCacheCharacters()] })
      );
      complaintsArray.setErrors(null);
      complaintsArray.controls[0].setErrors(null);
      complaintsArray.controls[0].get('Complaint').setErrors(null);
      complaintsArray.controls[1].get('Complaint').setErrors({ invalidCacheCharacters: '||' });

      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
    });
  });

  describe('toggleViewMoreViewLess', () => {
    it('should toggle isDiagnosisTabBtnClicked and emit the new value', () => {
      let emittedValue: any;
      component.viewMoreLessDiagnosisBtnClicked.subscribe((val) => (emittedValue = val));

      component.isDiagnosisTabBtnClicked = false;
      (component as any).toggleViewMoreViewLess();
      expect(component.isDiagnosisTabBtnClicked).toBeTrue();
      expect(emittedValue).toBeTrue();

      (component as any).toggleViewMoreViewLess();
      expect(component.isDiagnosisTabBtnClicked).toBeFalse();
      expect(emittedValue).toBeFalse();
    });
  });

  describe('setDiagnosisGridLength', () => {
    it('should set diagnosisGridLength and reset button when grid equals intialNumofRows', () => {
      // 1 diagnosis
      (component as any).setDiagnosisGridLength();
      expect(component.diagnosisGridLength).toBe(1);

      // Add to make 5 diagnoses
      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      for (let i = 0; i < 4; i++) {
        diagnosesArray.push(
          formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
        );
      }
      (component as any).setDiagnosisGridLength();
      expect(component.diagnosisGridLength).toBe(5);
    });

    it('should reset isDiagnosisTabBtnClicked and emit false when grid length equals intialNumofRows and button was clicked', () => {
      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      for (let i = 0; i < 2; i++) {
        diagnosesArray.push(
          formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
        );
      }
      component.isDiagnosisTabBtnClicked = true;
      let emittedValue: any;
      component.viewMoreLessDiagnosisBtnClicked.subscribe((val) => (emittedValue = val));

      (component as any).setDiagnosisGridLength();

      expect(component.diagnosisGridLength).toBe(3);
      expect(component.isDiagnosisTabBtnClicked).toBeFalse();
      expect(emittedValue).toBeFalse();
    });

    it('should NOT reset isDiagnosisTabBtnClicked when grid length differs from intialNumofRows', () => {
      // Greater than intialNumofRows
      const diagnosesArray = component.theForm.get('Diagnoses') as any;
      for (let i = 0; i < 3; i++) {
        diagnosesArray.push(
          formBuilder.group({ DateOfOnset: '', Dx: emptyDictEntry, DxPrincipal: '', PresentOnAdmission: emptyDictEntry, Status: emptyDictEntry })
        );
      }
      component.isDiagnosisTabBtnClicked = true;
      (component as any).setDiagnosisGridLength();
      expect(component.diagnosisGridLength).toBe(4);
      expect(component.isDiagnosisTabBtnClicked).toBeTrue();

      // Less than intialNumofRows (reset to 1 by removing extras)
      while (diagnosesArray.length > 1) { diagnosesArray.removeAt(diagnosesArray.length - 1); }
      component.isDiagnosisTabBtnClicked = true;
      (component as any).setDiagnosisGridLength();
      expect(component.diagnosisGridLength).toBe(1);
      expect(component.isDiagnosisTabBtnClicked).toBeTrue();
    });
  });
});
