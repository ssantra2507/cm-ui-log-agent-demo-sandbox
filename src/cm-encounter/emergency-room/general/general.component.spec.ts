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

  describe('date/time change event emissions', () => {
    // Verifies onStartDateChange emits the dateTimeChanged event so the parent recomputes Elapsed Time.
    it('should emit dateTimeChanged when onStartDateChange is called', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');
      component.onStartDateChange();
      expect(emitSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies onEndDateChange emits the dateTimeChanged event.
    it('should emit dateTimeChanged when onEndDateChange is called', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');
      component.onEndDateChange();
      expect(emitSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies onTimeChange emits the dateTimeChanged event.
    it('should emit dateTimeChanged when onTimeChange is called', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');
      component.onTimeChange();
      expect(emitSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies subscribers receive the emission.
    it('should notify subscribers on emit', (done) => {
      component.dateTimeChanged.subscribe(() => {
        expect(true).toBeTrue();
        done();
      });
      component.onStartDateChange();
    });
  });

  /** Date/time field dependencies: Start Time depends on Start Date, End Time depends on End Date.
   * When a date is cleared, its corresponding time field is also cleared and disabled (unless in inquiry mode). */
  describe('DATE/TIME FIELD DEPENDENCIES', () => {
    beforeEach(() => {
      component.theForm.patchValue({
        StartDate: '01/15/2026',
        StartTime: '08:00 AM',
        EndDate: '01/16/2026',
        EndTime: '10:30 AM',
      });
      component.isInquiry = false;
    });

    // Emptying Start Date clears Start Time but leaves End Date/Time unchanged.
    it('should clear Start Time and disable it when Start Date is emptied', () => {
      component.theForm.get('StartDate').setValue('');
      component.onStartDateChange();

      expect(component.theForm.get('StartTime').value).toBe('');
      expect(component.theForm.get('StartTime').disabled).toBeTrue();
      expect(component.theForm.get('EndDate').value).toBe('01/16/2026');
      expect(component.theForm.get('EndTime').value).toBe('10:30 AM');
    });

    // Emptying End Date clears End Time but leaves Start Date/Time unchanged.
    it('should clear End Time and disable it when End Date is emptied', () => {
      component.theForm.get('EndDate').setValue('');
      component.onEndDateChange();

      expect(component.theForm.get('StartDate').value).toBe('01/15/2026');
      expect(component.theForm.get('StartTime').value).toBe('08:00 AM');
      expect(component.theForm.get('EndTime').value).toBe('');
      expect(component.theForm.get('EndTime').disabled).toBeTrue();
    });

    // Populating Start Date enables Start Time.
    it('should enable Start Time when Start Date has a value', () => {
      component.theForm.get('StartDate').setValue('');
      component.theForm.get('StartTime').disable();
      component.theForm.get('StartDate').setValue('01/15/2026');
      component.onStartDateChange();

      expect(component.theForm.get('StartTime').enabled).toBeTrue();
    });

    // Populating End Date enables End Time.
    it('should enable End Time when End Date has a value', () => {
      component.theForm.get('EndDate').setValue('');
      component.theForm.get('EndTime').disable();
      component.theForm.get('EndDate').setValue('01/16/2026');
      component.onEndDateChange();

      expect(component.theForm.get('EndTime').enabled).toBeTrue();
    });

    // In inquiry mode, fields are not disabled even when dates are empty.
    it('should not disable time fields in inquiry mode when dates are cleared', () => {
      component.isInquiry = true;
      component.theForm.get('StartDate').setValue('');
      component.onStartDateChange();
      component.theForm.get('EndDate').setValue('');
      component.onEndDateChange();

      expect(component.theForm.get('StartTime').value).toBe('');
      expect(component.theForm.get('EndTime').value).toBe('');
      // In inquiry mode, the disable() call is skipped, so they remain in their current state
      expect(component.theForm.get('StartTime').disabled).toBeFalse();
      expect(component.theForm.get('EndTime').disabled).toBeFalse();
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

    /** Start Time, End Date and End Time are always editable — no field's state depends on
     * another's value. cm-* controls mirror [readonly] onto the host as an attribute. */
    describe('date/time fields are always editable', () => {
      const DATE_TIME_CONTROLS = ['StartDate', 'StartTime', 'EndDate', 'EndTime'];

      /** Reads the readonly state the template pushed onto a control's host element. */
      const isHostReadonly = (name: string): boolean =>
        vFixture.nativeElement.querySelector(`[formcontrolname="${name}"]`).getAttribute('readonly') === 'true';

      // Nothing is populated, yet every field still renders editable.
      it('should render every date/time control editable on an empty form', () => {
        DATE_TIME_CONTROLS.forEach((name) => expect(isHostReadonly(name)).toBeFalse());
      });

      // Populating Start Date changes nothing: the others were already editable.
      it('should keep every date/time control editable once Start Date has a value', () => {
        vComponent.theForm.get('StartDate').setValue('01/15/2026');
        vFixture.detectChanges();

        DATE_TIME_CONTROLS.forEach((name) => expect(isHostReadonly(name)).toBeFalse());
      });

      // End Time does not wait on End Date.
      it('should render End Time editable with no End Date', () => {
        expect(isHostReadonly('EndTime')).toBeFalse();
      });

      // Inquiry mode is the only thing that makes them read-only.
      it('should render every date/time control readonly in inquiry mode', () => {
        vComponent.isInquiry = true;
        vFixture.detectChanges();

        DATE_TIME_CONTROLS.forEach((name) => expect(isHostReadonly(name)).toBeTrue());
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
