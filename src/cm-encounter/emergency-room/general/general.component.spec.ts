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
