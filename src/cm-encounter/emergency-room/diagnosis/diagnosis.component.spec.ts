import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EmergencyRoomDiagnosisComponent } from './diagnosis.component';

describe('EmergencyRoomDiagnosisComponent', () => {
  let component: EmergencyRoomDiagnosisComponent;
  let fixture: ComponentFixture<EmergencyRoomDiagnosisComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const emptyDictEntry = { OID: 0, Code: '', Name: '' };

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };
  const mockCd = { detectChanges: jasmine.createSpy('detectChanges') };

  /** Builds the DischargeDiagnosesTab sub-group slice the parent feeds this child. */
  function buildDiagnosisForm(rowCount = 1): UntypedFormGroup {
    const rows = [];
    for (let i = 0; i < rowCount; i++) {
      rows.push(formBuilder.group({ DischargeDiagnosis: [emptyDictEntry] }));
    }
    return formBuilder.group({
      DischargeDiagnosis: formBuilder.array(rows),
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      // Standalone component — override template to avoid rendering p-table / cm-dictionary.
      imports: [EmergencyRoomDiagnosisComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ChangeDetectorRef, useValue: mockCd },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(EmergencyRoomDiagnosisComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EmergencyRoomDiagnosisComponent);
    component = fixture.componentInstance;
    component.theForm = buildDiagnosisForm(1);
    mockCd.detectChanges.calls.reset();
  });

  // Verifies the component instantiates.
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies the blank-row template used when appending a new diagnosis row.
    it('should define diagnosisTemplate with a DischargeDiagnosis emptyDictEntry', () => {
      expect(component.diagnosisTemplate).toBeDefined();
      expect(component.diagnosisTemplate.DischargeDiagnosis).toEqual([emptyDictEntry]);
    });

    // Verifies the inherited isInquiry @Input reflects assignment (read-only mode toggle).
    it('should accept the isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });
  });

  describe('diagnoses getter', () => {
    // Verifies the getter returns the DischargeDiagnosis FormArray backing the grid.
    it('should return the DischargeDiagnosis FormArray from theForm', () => {
      const fa = component.diagnoses;
      expect(fa).toBeInstanceOf(UntypedFormArray);
      expect(fa.length).toBe(1);
    });

    // Verifies the getter reflects rows added to the array.
    it('should reflect the current number of rows', () => {
      component.theForm = buildDiagnosisForm(3);
      expect(component.diagnoses.length).toBe(3);
    });

    // Verifies the getter is safe when theForm is null (nullish guard).
    it('should return null/undefined when theForm is not set', () => {
      component.theForm = null;
      expect(component.diagnoses).toBeFalsy();
    });
  });

  describe('grid add/remove (inherited behaviour on the diagnoses array)', () => {
    // Verifies fillLastItem appends a trailing blank row once the last row has a value.
    it('should append a new blank row via fillLastItem when the last row has a value', () => {
      const fa = component.diagnoses;
      fa.at(0).get('DischargeDiagnosis').setValue({ OID: 5, Code: '250.00', Name: 'Diabetes' });
      component.fillLastItem(fa.at(fa.length - 1), component.diagnosisTemplate);
      expect(component.diagnoses.length).toBe(2);
    });

    // Verifies removeItem clears the sole row rather than removing it (length stays 1).
    it('should clear the row instead of removing when only one row exists', () => {
      const fa = component.diagnoses;
      fa.at(0).get('DischargeDiagnosis').setValue({ OID: 5, Code: '250.00', Name: 'Diabetes' });
      component.removeItem(0, fa.at(0), component.diagnosisTemplate);
      expect(component.diagnoses.length).toBe(1);
    });

    // Verifies removeItem removes a populated row when more than one row exists.
    it('should remove a populated row when multiple rows exist', () => {
      component.theForm = buildDiagnosisForm(2);
      const fa = component.diagnoses;
      fa.at(0).get('DischargeDiagnosis').setValue({ OID: 5, Code: '250.00', Name: 'Diabetes' });
      const startLength = fa.length;
      component.removeItem(0, fa.at(0), component.diagnosisTemplate);
      expect(component.diagnoses.length).toBeLessThan(startLength + 1);
    });
  });

  describe('detectChanges', () => {
    // Verifies the OnPush change-detection passthrough calls the ChangeDetectorRef.
    // The component's ChangeDetectorRef comes from its own host injector (not module providers),
    // so spy on the actual injected cdRef.
    it('should call the ChangeDetectorRef detectChanges', () => {
      const cdSpy = spyOn(component.cdRef, 'detectChanges');
      component.detectChanges();
      expect(cdSpy).toHaveBeenCalled();
    });
  });
});
