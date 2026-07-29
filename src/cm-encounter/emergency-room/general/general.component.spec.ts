import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryService } from 'src/cm-services/public-api';
import { EmergencyRoomGeneralComponent } from './general.component';

describe('EmergencyRoomGeneralComponent', () => {
  let component: EmergencyRoomGeneralComponent;
  let fixture: ComponentFixture<EmergencyRoomGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  /** Stub for the dictionary lookups behind cm-dictionary. Only needed by the suite that
   * renders the real template; the acuity / diagnosis fields under test are plain cm-text. */
  const mockDictionaryService = {
    dictionaryLookup: () => of({ Results: { Dict: [] } }),
    dictionariesLookup: () => of({}),
    getModalValuePass: () => of(null),
    setDictionaryFilter: () => undefined,
    favoriteService: { getFavorites: () => of([]) },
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

  /** Date/time activation cascade: Start Time and End Date stay inactive until Start Date has a
   * value, and End Time stays inactive until End Date is itself active AND has a value. */
  describe('DATE/TIME ACTIVATION CASCADE', () => {
    describe('with no Start Date', () => {
      // Nothing downstream of Start Date is reachable while Start Date is empty.
      it('should make Start Time, End Date and End Time readonly', () => {
        expect(component.isStartTimeReadonly).toBeTrue();
        expect(component.isEndDateReadonly).toBeTrue();
        expect(component.isEndTimeReadonly).toBeTrue();
      });
    });

    describe('with a Start Date', () => {
      beforeEach(() => {
        component.theForm.get('StartDate').setValue('01/15/2026');
      });

      // Start Date unlocks exactly its two direct dependants.
      it('should activate Start Time and End Date', () => {
        expect(component.isStartTimeReadonly).toBeFalse();
        expect(component.isEndDateReadonly).toBeFalse();
      });

      // End Time needs End Date to hold a value, not merely to be active.
      it('should keep End Time readonly while End Date is empty', () => {
        expect(component.isEndTimeReadonly).toBeTrue();
      });

      // Both conditions met: End Date is active and populated.
      it('should activate End Time once End Date has a value', () => {
        component.theForm.get('EndDate').setValue('01/16/2026');
        expect(component.isEndTimeReadonly).toBeFalse();
      });
    });

    describe('in inquiry mode', () => {
      // Inquiry mode overrides the cascade: everything is readonly even when fully populated.
      it('should keep every date/time control readonly', () => {
        component.isInquiry = true;
        component.theForm.get('StartDate').setValue('01/15/2026');
        component.theForm.get('EndDate').setValue('01/16/2026');

        expect(component.isStartTimeReadonly).toBeTrue();
        expect(component.isEndDateReadonly).toBeTrue();
        expect(component.isEndTimeReadonly).toBeTrue();
      });
    });

    /** A control that becomes readonly hides its clear ("x") button, so a value left behind in a
     * deactivated field could not be edited or removed by the user yet would still be saved.
     * Clearing Start Date must therefore cascade downstream. */
    describe('clearing a date clears the fields it deactivates', () => {
      beforeEach(() => {
        component.theForm.patchValue({
          StartDate: '01/15/2026',
          StartTime: '08:00 AM',
          EndDate: '01/16/2026',
          EndTime: '10:30 AM',
        });
      });

      // Emptying Start Date deactivates all three downstream fields, so all three are blanked.
      it('should clear Start Time, End Date and End Time when Start Date is emptied', () => {
        component.theForm.get('StartDate').setValue('');
        component.onStartDateChanged();

        expect(component.theForm.get('StartTime').value).toBe('');
        expect(component.theForm.get('EndDate').value).toBe('');
        expect(component.theForm.get('EndTime').value).toBe('');
      });

      // Emptying End Date deactivates only End Time; the start fields are untouched.
      it('should clear only End Time when End Date is emptied', () => {
        component.theForm.get('EndDate').setValue('');
        component.onEndDateChanged();

        expect(component.theForm.get('EndTime').value).toBe('');
        expect(component.theForm.get('StartDate').value).toBe('01/15/2026');
        expect(component.theForm.get('StartTime').value).toBe('08:00 AM');
      });

      // A date that still has a value deactivates nothing, so no downstream value is lost.
      it('should not clear any field when Start Date still has a value', () => {
        component.theForm.get('StartDate').setValue('01/14/2026');
        component.onStartDateChanged();

        expect(component.theForm.get('StartTime').value).toBe('08:00 AM');
        expect(component.theForm.get('EndDate').value).toBe('01/16/2026');
        expect(component.theForm.get('EndTime').value).toBe('10:30 AM');
      });

      // Inquiry mode is read-only: it must never mutate loaded data.
      it('should not clear any field in inquiry mode', () => {
        component.isInquiry = true;
        component.theForm.get('StartDate').setValue('');
        component.onStartDateChanged();

        expect(component.theForm.get('StartTime').value).toBe('08:00 AM');
        expect(component.theForm.get('EndDate').value).toBe('01/16/2026');
        expect(component.theForm.get('EndTime').value).toBe('10:30 AM');
      });

      // The parent must still be told to recompute Elapsed Time after a cascade clear.
      it('should emit dateTimeChanged after cascading', () => {
        const emitSpy = spyOn(component.dateTimeChanged, 'emit');

        component.theForm.get('StartDate').setValue('');
        component.onStartDateChanged();
        component.onEndDateChanged();

        expect(emitSpy).toHaveBeenCalledTimes(2);
      });
    });
  });

  /** AB#1710329 — field-level validation messages must render on the General tab for
   * Admit Acuity, Disch. Acuity and Admit Diagnosis. These fields carry validators in the
   * parent form but previously had no error markup wired in the template, so an invalid
   * value produced no visible message. This suite renders the REAL template (the suites
   * above stub it out with '<div></div>', which cannot catch a template display gap). */
  describe('FIELD-LEVEL VALIDATION DISPLAY (AB#1710329)', () => {
    let vFixture: ComponentFixture<EmergencyRoomGeneralComponent>;
    let vComponent: EmergencyRoomGeneralComponent;

    /** Mirrors the parent's GeneralTab validators from emergency-room.component.ts
     * so the invalid states under test are the real ones users hit. */
    function buildValidatedGeneralForm(): UntypedFormGroup {
      const validators = new CMValidators();
      return formBuilder.group({
        StartDate: [''],
        StartTime: [''],
        EndDate: [''],
        EndTime: [''],
        ElapsedTime: [{ value: '', disabled: true }],
        AttendingPhysician: [{ OID: 0, Code: '', Name: '' }],
        TreatingPhysician: [{ OID: 0, Code: '', Name: '' }],
        Disposition: [{ OID: 0, Code: '', Name: '' }],
        AdmissionAcuity: ['', validators.positiveInteger()],
        DischargeAcuity: ['', validators.positiveInteger()],
        CodeArrest: [false],
        AdmittingDiagnosis: ['', validators.noInvalidCacheCharacters()],
      });
    }

    /** Renders the real (non-stubbed) template against a validator-backed form.
     * CmCoreModule must stay imported so the cm-text controls render for real and their
     * cmclass host binding is observable. Its DictionaryService pulls in a deep chain
     * (api CoreService, AuthenticationService -> Idle, ...) that is irrelevant to
     * validation display, so DictionaryService is stubbed to cut the chain at the root. */
    beforeEach(waitForAsync(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [EmergencyRoomGeneralComponent, ReactiveFormsModule, FormsModule, HttpClientTestingModule],
        providers: [
          { provide: UntypedFormBuilder, useValue: formBuilder },
          { provide: BsModalService, useValue: mockModalService },
          { provide: DictionaryService, useValue: mockDictionaryService },
        ],
        // NO_ERRORS_SCHEMA tolerates the sympl-* Alloy custom elements.
        schemas: [NO_ERRORS_SCHEMA],
        teardown: { destroyAfterEach: false },
      }).compileComponents();

      vFixture = TestBed.createComponent(EmergencyRoomGeneralComponent);
      vComponent = vFixture.componentInstance;
      vComponent.theForm = buildValidatedGeneralForm();
      vComponent.submittedInvalid = false;
      vFixture.detectChanges();
    }));

    /** Collects the rendered text of every .text-invalid message in the template. */
    function renderedErrors(): string[] {
      return Array.from(vFixture.nativeElement.querySelectorAll('.text-invalid')).map((el: Element) =>
        el.textContent.trim()
      );
    }

    // Baseline: a pristine, valid form shows no field-level messages.
    it('should render no validation messages when all fields are valid', () => {
      expect(renderedErrors()).toEqual([]);
    });

    // Admit Acuity: non-numeric input violates positiveInteger and must surface a message.
    it('should display a validation message for an invalid Admit Acuity', () => {
      vComponent.theForm.get('AdmissionAcuity').setValue('abc');
      vFixture.detectChanges();

      expect(vComponent.hasError(vComponent.theForm.get('AdmissionAcuity'))).toBeTrue();
      expect(renderedErrors()).toContain('Enter a positive integer');
    });

    // Disch. Acuity: zero is rejected by positiveInteger and must surface a message.
    it('should display a validation message for an invalid Disch. Acuity', () => {
      vComponent.theForm.get('DischargeAcuity').setValue('0');
      vFixture.detectChanges();

      expect(vComponent.hasError(vComponent.theForm.get('DischargeAcuity'))).toBeTrue();
      expect(renderedErrors()).toContain('Enter a positive integer');
    });

    // Admit Diagnosis: Cache-reserved characters must surface a message naming the character.
    it('should display a validation message for an invalid Admit Diagnosis', () => {
      vComponent.theForm.get('AdmittingDiagnosis').setValue('chest pain ^ acute');
      vFixture.detectChanges();

      expect(vComponent.hasError(vComponent.theForm.get('AdmittingDiagnosis'))).toBeTrue();
      const errors = renderedErrors();
      expect(errors.some((text) => text.startsWith('Cannot contain'))).toBeTrue();
    });

    // All three invalid at once: each field renders its own independent message.
    it('should display messages for Admit Acuity, Disch. Acuity and Admit Diagnosis simultaneously', () => {
      vComponent.theForm.get('AdmissionAcuity').setValue('abc');
      vComponent.theForm.get('DischargeAcuity').setValue('-2');
      vComponent.theForm.get('AdmittingDiagnosis').setValue('bad ~ value');
      vFixture.detectChanges();

      const errors = renderedErrors();
      expect(errors.filter((text) => text === 'Enter a positive integer').length).toBe(2);
      expect(errors.some((text) => text.startsWith('Cannot contain'))).toBeTrue();
    });

    // Messages clear once the user corrects the value.
    it('should clear the validation message when a corrected value is entered', () => {
      const control = vComponent.theForm.get('AdmissionAcuity');
      control.setValue('abc');
      vFixture.detectChanges();
      expect(renderedErrors()).toContain('Enter a positive integer');

      control.setValue('3');
      vFixture.detectChanges();
      expect(renderedErrors()).toEqual([]);
    });

    /** AB#1710329 (follow-up) — showing a validation message must not shift the row's layout.
     * The acuity row was originally bottom-aligned (align-items: flex-end) to seat the
     * label-less Code Arrest checkbox on the input baseline. With bottom alignment, an error
     * message under Admit Acuity grew that column and pushed its label and input upward, so
     * it no longer lined up with Disch. Acuity beside it. */
    describe('row alignment while an error is shown', () => {
      /** The acuity row must top-align so error text grows downward instead of
       * displacing the inputs above it. */
      it('should not bottom-align the acuity row', () => {
        const acuityRow = Array.from(
          vFixture.nativeElement.querySelectorAll('.form-grid-row') as NodeListOf<Element>
        ).find((row) => row.querySelector('[formcontrolname="AdmissionAcuity"]'));

        expect(acuityRow).toBeTruthy();
        expect(acuityRow.classList.contains('form-grid-row-bottom')).toBeFalse();
        expect(getComputedStyle(acuityRow).alignItems).toBe('flex-start');
      });

      // The inputs in the row keep their vertical position when a message appears.
      it('should keep Admit Acuity and Disch. Acuity inputs vertically aligned', () => {
        const inputTop = (name: string): number =>
          vFixture.nativeElement.querySelector(`[formcontrolname="${name}"] input`).getBoundingClientRect().top;

        const admitBefore = inputTop('AdmissionAcuity');
        const dischBefore = inputTop('DischargeAcuity');
        expect(Math.abs(admitBefore - dischBefore)).toBeLessThan(1);

        // Trigger the error on Admit Acuity only — the asymmetric case from the bug report.
        vComponent.theForm.get('AdmissionAcuity').setValue('1~');
        vFixture.detectChanges();

        const admitAfter = inputTop('AdmissionAcuity');
        const dischAfter = inputTop('DischargeAcuity');

        // The two inputs stay level with each other...
        expect(Math.abs(admitAfter - dischAfter)).toBeLessThan(1);
        // ...and neither one moved from where it started.
        expect(Math.abs(admitAfter - admitBefore)).toBeLessThan(1);
        expect(Math.abs(dischAfter - dischBefore)).toBeLessThan(1);
      });
    });

    /** Every control must sit inside a .form-icon-wrapper. controls.scss hides the clear ("x")
     * button globally (`.form-icon.fa-times { display: none }`) and only reveals it via
     * `.form-icon-wrapper:focus-within button.fa-times`, so a control without a wrapper can
     * never show its clear button. */
    describe('clear ("x") button wrappers', () => {
      const WRAPPED_CONTROLS = [
        'StartDate',
        'StartTime',
        'EndDate',
        'EndTime',
        'ElapsedTime',
        'AttendingPhysician',
        'TreatingPhysician',
        'Disposition',
        'AdmissionAcuity',
        'DischargeAcuity',
        'AdmittingDiagnosis',
      ];

      // Each control's host element must have a .form-icon-wrapper ancestor.
      WRAPPED_CONTROLS.forEach((name) => {
        it(`should wrap ${name} in a .form-icon-wrapper`, () => {
          const host = vFixture.nativeElement.querySelector(`[formcontrolname="${name}"]`);

          expect(host).toBeTruthy();
          expect(host.closest('.form-icon-wrapper')).toBeTruthy();
        });
      });

      // The wrapper must be the focus-within scope: the clear button has to live inside it
      // alongside the input, otherwise the reveal selector never matches.
      it('should place each clear button inside the same wrapper as its input', () => {
        const wrappers = Array.from(
          vFixture.nativeElement.querySelectorAll('.form-icon-wrapper') as NodeListOf<Element>
        );

        expect(wrappers.length).toBe(WRAPPED_CONTROLS.length);
        wrappers.forEach((wrapper) => {
          expect(wrapper.querySelector('input')).toBeTruthy();
          expect(wrapper.querySelector('button.fa-times')).toBeTruthy();
        });
      });

      // Wrapping must not disturb the existing layout: the host stays a full-width flex item,
      // as it was when it was a direct child of .form-col.
      it('should keep the wrapped control at the full width of its column', () => {
        ['AdmissionAcuity', 'AdmittingDiagnosis'].forEach((name) => {
          const host = vFixture.nativeElement.querySelector(`[formcontrolname="${name}"]`);
          const column = host.closest('.form-col');

          expect(getComputedStyle(host.closest('.form-icon-wrapper')).display).toBe('flex');
          expect(host.getBoundingClientRect().width).toBeCloseTo(column.getBoundingClientRect().width, 0);
        });
      });
    });

    /** The cascade getters must actually be bound in the template, not just correct in the class.
     * cm-* controls mirror [readonly] onto the host as an attribute. */
    describe('date/time activation cascade bindings', () => {
      /** Reads the readonly state the template pushed onto a control's host element. */
      const isHostReadonly = (name: string): boolean =>
        vFixture.nativeElement.querySelector(`[formcontrolname="${name}"]`).getAttribute('readonly') === 'true';

      // Empty Start Date: the whole downstream chain renders readonly.
      it('should render Start Time, End Date and End Time readonly with no Start Date', () => {
        expect(isHostReadonly('StartTime')).toBeTrue();
        expect(isHostReadonly('EndDate')).toBeTrue();
        expect(isHostReadonly('EndTime')).toBeTrue();
      });

      // Populating Start Date activates Start Time and End Date but not yet End Time.
      it('should render Start Time and End Date active once Start Date has a value', () => {
        vComponent.theForm.get('StartDate').setValue('01/15/2026');
        vFixture.detectChanges();

        expect(isHostReadonly('StartTime')).toBeFalse();
        expect(isHostReadonly('EndDate')).toBeFalse();
        expect(isHostReadonly('EndTime')).toBeTrue();
      });

      // End Time activates only when both dates are populated.
      it('should render End Time active once End Date has a value', () => {
        vComponent.theForm.patchValue({ StartDate: '01/15/2026', EndDate: '01/16/2026' });
        vFixture.detectChanges();

        expect(isHostReadonly('EndTime')).toBeFalse();
      });
    });

    // The invalid CSS class is bound so the input itself is visually flagged, not just the text.
    it('should apply the invalid cmclass to the three fields when they are invalid', () => {
      ['AdmissionAcuity', 'DischargeAcuity'].forEach((name) => {
        vComponent.theForm.get(name).setValue('abc');
      });
      vComponent.theForm.get('AdmittingDiagnosis').setValue('bad \\ value');
      vFixture.detectChanges();

      const flagged = vFixture.nativeElement.querySelectorAll('[cmclass="form-icon-field-invalid"]');
      expect(flagged.length).toBe(3);
    });
  });
});
