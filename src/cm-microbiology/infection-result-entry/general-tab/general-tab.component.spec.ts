import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  HomeService as ApiHomeService,
  DocumentViewerService,
  DocumentListService,
  WorklistService,
  HCMService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  MicrobiologyResults,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { DUPLICATE_RESULT_ID_MESSAGE } from 'src/cm-model/microbiology';
import { GeneralTabComponent } from './general-tab.component';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let fb: UntypedFormBuilder;
  let theForm: UntypedFormGroup;

  beforeEach(async () => {
    // CmCoreModule is required for the real cm-text/cm-date/cm-dictionary value accessors
    // used by this tab's template; its DI chain is satisfied by the generated API services.
    // Same provider set as src/cm-case-management/avoidable-denied/avoidable-denied.component.spec.ts.
    await TestBed.configureTestingModule({
      imports: [
        GeneralTabComponent,
        ReactiveFormsModule,
        CmCoreModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        HCMService,
        // LockingService (reached via OpenitemsService) injects the generated QMService for
        // obstetricsLockCheck; without it the AuthenticationService DI chain fails NG0201.
        ApiQMService,
        // LockingService also injects the generated NeonatalService for neonatalLockCheck — same
        // NG0201 chain as ApiQMService above.
        ApiNeonatalService,
        // DictionaryService (via CmCoreModule's dictionary-lookup controls) injects
        // ApiDictionaryService — same NG0201/NG0200 chain as above.
        ApiDictionaryService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'MICE',
              }),
            },
          },
        },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        provideNoopAnimations(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);

    // Mirrors the General tab's control set (engg-task 8.2, Tab 1)
    theForm = fb.group({
      ResultID: [''],
      CollectDate: [''],
      CollectTime: [''],
      CollectLocation: [''],
      CollectRoom: [''],
      CultureSite: [''],
      CultureSource: [''],
      DiagnosticTest: [''],
      OrderingProvider: [''],
      OrderNumber: [''],
      ReceivedDate: [''],
      ReceivedTime: [''],
      ResultReviewStatus: [''],
      ResultStatus: [''],
      // Control names match the template exactly: StatusDate/StatusTime, not ResultStatus*
      StatusDate: [''],
      StatusTime: [''],
    });

    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('theForm', theForm);
  });

  afterEach(() => {
    try {
      fixture?.destroy();
    } catch {
      /* teardown of CmCoreModule children is not under test */
    }
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates with the required theForm input bound
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the required theForm input is exposed
    it('should expose the bound form', () => {
      expect(component.theForm()).toBe(theForm);
    });

    // Verifies the optional model input defaults to undefined
    it('should default theModel to undefined', () => {
      expect(component.theModel()).toBeUndefined();
    });

    // Verifies mode flags default to entry / non-interfaced / not-yet-submitted
    it('should default isInquiry, isInterfaced and submittedInvalid to false', () => {
      expect(component.isInquiry()).toBeFalse();
      expect(component.isInterfaced()).toBeFalse();
      expect(component.submittedInvalid()).toBeFalse();
    });

    // Verifies the duplicate Result ID flag starts clear (the parent sets it after its uniqueness check)
    it('should default duplicateResultID to false', () => {
      expect(component.duplicateResultID()).toBeFalse();
    });

    // Verifies the asterisks legend text is taken from the shared RDE constant
    it('should expose the asterisks message', () => {
      expect(component.asterisksMessage).toBeDefined();
    });

    // Verifies the message shown for a duplicate Result ID comes from the shared constant,
    // so the template and the parent's validator cannot drift apart
    it('should expose the shared duplicate Result ID message', () => {
      expect(component.duplicateResultIDMessage).toBe(DUPLICATE_RESULT_ID_MESSAGE);
    });
  });

  // Dictionary IDs — wrong ids silently break the lookups, so pin them
  describe('dictionary id constants', () => {
    // Verifies each cm-dictionary lookup points at the dictionary named in engg-task 8.2
    it('should expose the expected dictionary ids', () => {
      expect(component.DICT_COLLECTION_LOCATION).toBe('Locations');
      expect(component.DICT_CULTURE_SOURCE).toBe('InfCultSource');
      expect(component.DICT_DIAGNOSTIC_TEST).toBe('InfDiagnostics');
      expect(component.DICT_PROVIDER).toBe('Providers');
      expect(component.DICT_REVIEW_STATUS).toBe('InfResultReviewStatus');
    });
  });

  // COMPUTED SIGNALS
  // engg-task 8.2: Result ID is mandatory only when editable AND non-interfaced
  describe('COMPUTED SIGNALS — isResultIDMandatory()', () => {
    // Verifies the both-false path: an editable, non-interfaced entry form requires Result ID
    it('should be true in entry mode on a non-interfaced result', () => {
      expect(component.isResultIDMandatory()).toBeTrue();
    });

    // Verifies the isInterfaced branch turns the mandatory off (interfaced results are read-only)
    it('should be false when the result is interfaced', () => {
      fixture.componentRef.setInput('isInterfaced', true);
      expect(component.isResultIDMandatory()).toBeFalse();
    });

    // Verifies the isInquiry branch turns the mandatory off (MICI is read-only)
    it('should be false in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      expect(component.isResultIDMandatory()).toBeFalse();
    });

    // Verifies the both-true path stays false
    it('should be false when both interfaced and inquiry', () => {
      fixture.componentRef.setInput('isInterfaced', true);
      fixture.componentRef.setInput('isInquiry', true);
      expect(component.isResultIDMandatory()).toBeFalse();
    });

    // Verifies the computed recomputes when a source input flips back
    it('should recompute when isInterfaced is cleared', () => {
      fixture.componentRef.setInput('isInterfaced', true);
      expect(component.isResultIDMandatory()).toBeFalse();

      fixture.componentRef.setInput('isInterfaced', false);
      expect(component.isResultIDMandatory()).toBeTrue();
    });
  });

  // PUBLIC METHODS
  describe('revalidateSpecimenTiming()', () => {
    // Verifies all four specimen timing controls are revalidated, since the cross-field
    // validators sit on individual controls and go stale otherwise
    it('should revalidate all four specimen timing controls', () => {
      const spies = ['CollectDate', 'CollectTime', 'ReceivedDate', 'ReceivedTime'].map((f) =>
        spyOn(theForm.get(f)!, 'updateValueAndValidity'),
      );

      component.revalidateSpecimenTiming();

      spies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
    });

    // Verifies revalidation is silent so it cannot retrigger the parent's valueChanges loop
    it('should revalidate with emitEvent false', () => {
      const spy = spyOn(theForm.get('CollectDate')!, 'updateValueAndValidity');

      component.revalidateSpecimenTiming();

      expect(spy).toHaveBeenCalledWith({ emitEvent: false });
    });

    // Verifies unrelated controls are left alone
    it('should not revalidate controls outside the specimen timing set', () => {
      const spy = spyOn(theForm.get('ResultID')!, 'updateValueAndValidity');

      component.revalidateSpecimenTiming();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies the `?.` guard: a form missing the timing controls must not throw
    it('should not throw when the timing controls are absent from the form', () => {
      fixture.componentRef.setInput('theForm', fb.group({ ResultID: [''] }));
      expect(() => component.revalidateSpecimenTiming()).not.toThrow();
    });

    // Verifies a stale sibling error is actually cleared once the value becomes valid
    it('should clear a stale error on a sibling control', () => {
      const received = theForm.get('ReceivedDate')!;
      received.setValidators(Validators.required);
      received.updateValueAndValidity();
      expect(received.hasError('required')).toBeTrue();

      received.setValue('2026-01-16', { emitEvent: false });
      component.revalidateSpecimenTiming();

      expect(received.hasError('required')).toBeFalse();
    });
  });

  describe('hasError()', () => {
    // Verifies delegation to the shared Utilities helper with the submittedInvalid flag
    it('should delegate to Utilities.hasError with submittedInvalid', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(true);
      const control = theForm.get('ResultID')!;
      fixture.componentRef.setInput('submittedInvalid', true);

      const result = component.hasError(control);

      expect(spy).toHaveBeenCalledWith(control, true);
      expect(result).toBeTrue();
    });

    // Verifies the flag is passed through as false before a save attempt
    it('should pass submittedInvalid as false before a save attempt', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(false);
      const control = theForm.get('ResultID')!;

      component.hasError(control);

      expect(spy).toHaveBeenCalledWith(control, false);
    });

    // Verifies a valid control reports no error (real helper, not stubbed)
    it('should report no error for a valid control', () => {
      expect(component.hasError(theForm.get('ResultID')!)).toBeFalsy();
    });

    // Verifies a required-only error stays hidden until save is attempted
    // (CF-001 surfacing rule: mandatory highlight appears on submit)
    it('should not surface a required-only error before save is attempted', () => {
      const control = theForm.get('ResultID')!;
      control.setValidators(Validators.required);
      control.updateValueAndValidity();

      expect(component.hasError(control)).toBeFalsy();
    });

    // Verifies the same required error IS surfaced once the form was submitted invalid
    it('should surface a required error after an invalid save attempt', () => {
      const control = theForm.get('ResultID')!;
      control.setValidators(Validators.required);
      control.updateValueAndValidity();
      fixture.componentRef.setInput('submittedInvalid', true);

      expect(component.hasError(control)).toBeTrue();
    });

    // Verifies the null-control guard returns falsy rather than throwing
    it('should return falsy for a null control', () => {
      expect(component.hasError(null as never)).toBeFalsy();
    });
  });

  describe('validationError()', () => {
    // Verifies delegation to Utilities.validationError with the label and submittedInvalid
    it('should delegate to Utilities.validationError with label and submittedInvalid', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Result ID is required');
      const control = theForm.get('ResultID')!;
      fixture.componentRef.setInput('submittedInvalid', true);

      const message = component.validationError(control, 'Result ID');

      expect(spy).toHaveBeenCalledWith(control, 'Result ID', true);
      expect(message).toBe('Result ID is required');
    });

    // Verifies the fieldLabel default is an empty string when the caller omits it
    it('should default fieldLabel to an empty string', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = theForm.get('ResultID')!;

      component.validationError(control);

      expect(spy).toHaveBeenCalledWith(control, '', false);
    });

    // Verifies a valid control yields no message (real helper, not stubbed)
    it('should return a falsy message for a valid control', () => {
      expect(component.validationError(theForm.get('ResultID')!, 'Result ID')).toBeFalsy();
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the tab renders in the default editable entry mode
    it('should render without error in entry mode', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the read-only interfaced rendering path
    it('should render without error for an interfaced result', () => {
      fixture.componentRef.setInput('isInterfaced', true);
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: 'MSH|TEST',
      } as unknown as MicrobiologyResults);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the inquiry-mode rendering path
    it('should render without error in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the error-surfacing template branches render after an invalid save
    it('should render without error when submittedInvalid is true', () => {
      fixture.componentRef.setInput('submittedInvalid', true);
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  // Duplicate Result ID message — the parent flags the duplicate, this tab renders it
  describe('TEMPLATE — duplicate Result ID message', () => {
    /** The visible inline validation messages currently rendered by the tab. */
    const renderedErrors = (): string[] => {
      const host = fixture.nativeElement as HTMLElement;
      return Array.from(host.querySelectorAll('span.text-invalid')).map((span) => (span.textContent ?? '').trim());
    };

    // Verifies no duplicate message is shown while the flag is clear
    it('should not render the duplicate message by default', () => {
      fixture.detectChanges();

      expect(renderedErrors()).not.toContain(DUPLICATE_RESULT_ID_MESSAGE);
    });

    // Verifies the message appears as soon as the parent flags the entered Result ID as taken
    it('should render the duplicate message when the flag is set', () => {
      fixture.componentRef.setInput('duplicateResultID', true);
      fixture.detectChanges();

      expect(renderedErrors()).toContain(DUPLICATE_RESULT_ID_MESSAGE);
    });

    // Verifies the OnPush view refreshes when the asynchronous check clears the flag again
    it('should remove the duplicate message when the flag is cleared', () => {
      fixture.componentRef.setInput('duplicateResultID', true);
      fixture.detectChanges();
      expect(renderedErrors()).toContain(DUPLICATE_RESULT_ID_MESSAGE);

      fixture.componentRef.setInput('duplicateResultID', false);
      fixture.detectChanges();

      expect(renderedErrors()).not.toContain(DUPLICATE_RESULT_ID_MESSAGE);
    });

    // Verifies the @else if branch: the duplicate message wins over the generic message and
    // the field is not double-reported
    it('should show only the duplicate message when the control also has another error', () => {
      const control = theForm.get('ResultID')!;
      control.setValidators(Validators.required);
      control.updateValueAndValidity();
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.componentRef.setInput('duplicateResultID', true);
      fixture.detectChanges();

      const resultIDErrors = renderedErrors().filter((text) => text === DUPLICATE_RESULT_ID_MESSAGE);
      expect(resultIDErrors.length).toBe(1);
    });

    // Verifies the required message still surfaces when the Result ID is simply blank
    it('should fall back to the generic validation message when there is no duplicate', () => {
      const control = theForm.get('ResultID')!;
      control.setValidators(Validators.required);
      control.updateValueAndValidity();
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      const errors = renderedErrors();
      expect(errors).not.toContain(DUPLICATE_RESULT_ID_MESSAGE);
      expect(errors.some((text) => !!text)).toBeTrue();
    });

    // Verifies the red-border class is applied while the duplicate error sits on the control
    it('should mark the Result ID field invalid while the duplicate error is set', () => {
      const control = theForm.get('ResultID')!;
      control.setErrors({ message: DUPLICATE_RESULT_ID_MESSAGE });
      control.markAsDirty();

      expect(component.hasError(control)).toBeTrue();
    });
  });
});
