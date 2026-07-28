import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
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
      // Standalone component — override template to avoid rendering cm-dictionarymultr.
      imports: [EmergencyRoomDiagnosisComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: BsModalService, useValue: mockModalService },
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
  });

  // Verifies the component instantiates.
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('inputs', () => {
    // Verifies the multiSelect seed input reflects assignment.
    it('should accept the multiSelect input', () => {
      const seed = [{ DischargeDiagnosis: emptyDictEntry, DischargeDiagnosisName: '' }];
      component.multiSelect = seed;
      expect(component.multiSelect).toBe(seed);
    });

    // Verifies the multi-select template item exposes the dictionary key plus the display-only suffix
    // field, which cm-dictionarymultr fills with the composed 'Code Name' text.
    it('should expose the discharge diagnosis template item', () => {
      expect(component.dischargeDiagnosisTemplate).toEqual({ DischargeDiagnosis: [''], DischargeDiagnosisName: '' });
    });

    // Verifies the template item reference is stable so the control's setter is not re-run per CD pass.
    it('should keep a stable template item reference', () => {
      expect(component.dischargeDiagnosisTemplate).toBe(component.dischargeDiagnosisTemplate);
    });

    // Verifies the inherited isInquiry @Input reflects assignment (read-only mode toggle).
    it('should accept the isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });

    // Verifies the inherited submittedInvalid @Input reflects assignment (error-surfacing toggle).
    it('should accept the submittedInvalid input', () => {
      component.submittedInvalid = true;
      expect(component.submittedInvalid).toBeTrue();
    });
  });

  describe('validation helpers (inherited from MidasTabComponent)', () => {
    // Verifies isInvalid returns false for a valid DischargeDiagnosis control.
    it('should report isInvalid false for a valid control', () => {
      component.submittedInvalid = true;
      expect(component.isInvalid('DischargeDiagnosis')).toBeFalse();
    });

    // Verifies hasError returns false for a control without errors.
    it('should report hasError false for a control with no errors', () => {
      const ctrl = component.theForm.get('DischargeDiagnosis');
      expect(component.hasError(ctrl)).toBeFalse();
    });

    // Verifies validationError returns a falsy value when the control is valid.
    it('should return no validationError for a valid control', () => {
      const ctrl = component.theForm.get('DischargeDiagnosis');
      expect(component.validationError(ctrl)).toBeFalsy();
    });
  });

  describe('detectChanges (inherited from MidasTabPushComponent)', () => {
    // Verifies the OnPush change-detection passthrough calls the injected ChangeDetectorRef.
    it('should call the ChangeDetectorRef detectChanges', () => {
      const cdSpy = spyOn(component.cdRef, 'detectChanges');
      component.detectChanges();
      expect(cdSpy).toHaveBeenCalled();
    });

    // Verifies ngAfterViewInit triggers a change-detection pass
    it('should trigger detectChanges on ngAfterViewInit', () => {
      const cdSpy = spyOn(component.cdRef, 'detectChanges');
      component.ngAfterViewInit();
      expect(cdSpy).toHaveBeenCalled();
    });
  });
});
