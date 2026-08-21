import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ObservationDxProceduresTabComponent } from './observation-dx-procedures-tab.component';

describe('ObservationDxProceduresTabComponent', () => {
  let component: ObservationDxProceduresTabComponent;
  let fixture: ComponentFixture<ObservationDxProceduresTabComponent>;
  const fb = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: {} },
        { provide: UIControlComponentService, useValue: {} },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    })
      // Replace the component's CmCoreModule import (which drags in DictionaryService ->
      // CoreService) with just ReactiveFormsModule so the tab can be unit-tested in isolation.
      .overrideComponent(ObservationDxProceduresTabComponent, {
        set: {
          imports: [ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ObservationDxProceduresTabComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      DischargeDiagnosis: fb.array([]),
      Procedures: fb.array([]),
    });
  });

  // Verifies the component is created
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies the multiSelect input defaults to empty arrays
    it('should default multiSelect to empty DischargeDiagnosis and Procedures arrays', () => {
      expect(component.multiSelect).toEqual({ DischargeDiagnosis: [], Procedures: [] });
    });

    // Verifies the Discharge Diagnoses multi-select template item shape
    it('should expose a dischargeDiagnosisTemplate with key and display name', () => {
      expect(component.dischargeDiagnosisTemplate).toEqual({
        DischargeDiagnosis: [''],
        DischargeDiagnosisName: '',
      });
    });

    // Verifies the Procedures multi-select template item shape
    it('should expose a proceduresTemplate with key and display name', () => {
      expect(component.proceduresTemplate).toEqual({
        Procedures: [''],
        ProceduresName: '',
      });
    });
  });

  describe('@Input bindings', () => {
    // Verifies seed data provided by the parent is retained on the input
    it('should accept multiSelect seed data from the parent', () => {
      const seed = {
        DischargeDiagnosis: [{ DischargeDiagnosis: ['A'], DischargeDiagnosisName: 'DxA' }],
        Procedures: [{ Procedures: ['P'], ProceduresName: 'ProcP' }],
      };

      component.multiSelect = seed;

      expect(component.multiSelect).toBe(seed);
    });

    // Verifies theForm input is wired to the parent's reactive form
    it('should bind to the parent theForm with DischargeDiagnosis and Procedures arrays', () => {
      expect(component.theForm.get('DischargeDiagnosis')).toBeTruthy();
      expect(component.theForm.get('Procedures')).toBeTruthy();
    });
  });
});
