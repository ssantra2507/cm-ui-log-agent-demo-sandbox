import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EmergencyRoomGeneralComponent } from './general.component';

describe('EmergencyRoomGeneralComponent', () => {
  let component: EmergencyRoomGeneralComponent;
  let fixture: ComponentFixture<EmergencyRoomGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  /** Builds the GeneralTab sub-group slice the parent feeds this child. */
  function buildGeneralForm(): UntypedFormGroup {
    return formBuilder.group({
      StartDate: [''],
      StartTime: [''],
      EndDate: [''],
      EndTime: [''],
      ElapsedTime: [{ value: '', disabled: true }],
      AttendingPhysician: [{ OID: 0, Code: '', Name: '' }],
      TreatingPhysician: [{ OID: 0, Code: '', Name: '' }],
      Disposition: [{ OID: 0, Code: '', Name: '' }],
      AdmissionAcuity: [''],
      DischargeAcuity: [''],
      CodeArrest: [false],
      AdmittingDiagnosis: [''],
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      // Standalone component (Angular 21) — override template to avoid rendering cm-* controls.
      imports: [EmergencyRoomGeneralComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(EmergencyRoomGeneralComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EmergencyRoomGeneralComponent);
    component = fixture.componentInstance;
    component.theForm = buildGeneralForm();
  });

  // Verifies the component instantiates.
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies the dateTimeChanged @Output is an EventEmitter.
    it('should expose a dateTimeChanged EventEmitter', () => {
      expect(component.dateTimeChanged).toBeDefined();
      expect(typeof component.dateTimeChanged.emit).toBe('function');
    });

    // Verifies inherited @Input theForm is bound to the fed slice.
    it('should accept the GeneralTab form slice via theForm input', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('StartDate')).toBeTruthy();
      expect(component.theForm.get('CodeArrest')).toBeTruthy();
    });

    // Verifies the inherited isInquiry @Input reflects assignment (read-only mode toggle).
    it('should accept the isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
      component.isInquiry = false;
      expect(component.isInquiry).toBeFalse();
    });
  });

  describe('onDateTimeChanged', () => {
    // Verifies the method emits the dateTimeChanged event so the parent recomputes Elapsed Time.
    it('should emit dateTimeChanged when called', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');
      component.onDateTimeChanged();
      expect(emitSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies subscribers receive the emission.
    it('should notify subscribers on emit', (done) => {
      component.dateTimeChanged.subscribe(() => {
        expect(true).toBeTrue();
        done();
      });
      component.onDateTimeChanged();
    });
  });
});
