import { DatePipe } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { FocusDefnCriteriaOrigin, FocusDefnType } from 'projects/cm-midas-api';
import * as FilefunctionsModule from 'src/cm-core/classes/filefunctions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusService } from 'src/cm-services/core/focus.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService, LockingService } from 'src/cm-services/public-api';
import { FormPreviewFormComponent } from './form-preview-form.component';
import { FormPreviewFormTestIds } from './form-preview-form.testids';

/**
 * The renderer extracted out of `FormPreviewComponent`. These expectations came with it from
 * `../form-preview/form-preview.component.spec.ts`; the shell's own concerns stayed there.
 */
describe('FormPreviewFormComponent', () => {
  let component: FormPreviewFormComponent;
  let fixture: ComponentFixture<FormPreviewFormComponent>;
  let fb: UntypedFormBuilder;
  let coreService: jasmine.SpyObj<CoreService>;
  let focusService: jasmine.SpyObj<FocusService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    coreService = jasmine.createSpyObj('CoreService', [
      'requestUserFormGet',
      'requestUserFormInit',
      'getInvalidControlNames',
    ]);
    focusService = jasmine.createSpyObj('FocusService', ['checkForDuplicateFocusID']);
    lockingService = jasmine.createSpyObj('LockingService', ['removeLock']);
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    // `completedStatus$` is a replaying BehaviorSubject in the real service; `ngOnInit` skips that replay.
    rulesService = jasmine.createSpyObj('RulesService', ['setValidationDisplayStatus', 'setclikedsaveformStatus'], {
      completedStatus$: new BehaviorSubject<boolean>(false).asObservable(),
    });
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], {
      onHidden: new Subject<void>(),
    });
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    focusService.checkForDuplicateFocusID.and.returnValue(of(false));

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, FormPreviewFormComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        DatePipe,
        Utilities,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: FocusService, useValue: focusService },
        { provide: BsModalService, useValue: modalService },
        { provide: HelpService, useValue: helpService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
    })
      /*
       * `BsModalService` needs `overrideProvider`, not just the `providers` entry above: the component
       * imports `CmCoreModule`, which calls `ModalModule.forRoot()` (`cm-core.module.ts:185`) and so
       * registers the real service into the same environment injector, where it lands after - and
       * therefore shadows - the testing module's `useValue`. The component would then open genuine
       * modals, instantiating `DetailMessageComponent` and its `QMService` dependency, while the spy
       * below recorded nothing.
       */
      .overrideProvider(BsModalService, { useValue: modalService })
      .compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormPreviewFormComponent);
    component = fixture.componentInstance;
    // Override theForm to avoid async validators making HTTP calls
    component.theForm = new FormGroup({
      focusDate: new FormControl('', { nonNullable: true }),
      focusID: new FormControl({ value: '', disabled: true }, { nonNullable: true }),
      completed: new FormControl(false, { nonNullable: true }),
    }) as any;
    // Default child mock to avoid null references
    component.child = {
      theForm: fb.group({ testField: [''] }),
      processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
    } as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('input defaults', () => {
    /**
     * `/formpreview/form/:FormOID` does not source this from any toggle, and before the renderer was
     * extracted the standalone route sent no `PreviewBlockRules` member at all. A `true` default would
     * silently stop Cache evaluating field rules on that route.
     */
    it('should default blockRules to false, so rules are evaluated', () => {
      expect(component.blockRules).toBeFalse();
    });

    it('should default releaseLockOnInit to false, so a hosted preview cannot drop its host lock', () => {
      expect(component.releaseLockOnInit).toBeFalse();
    });
  });

  describe('isInquiryMode', () => {
    it('should be false while the trial save is offered, so the body stays interactive', () => {
      component.allowTrialSave = true;
      expect(component.isInquiryMode).toBeFalse();
    });

    /** Legacy's preview stays editable over a read-only definition; only `Save` is withheld (B-9). */
    it('should stay false when the trial save is withheld, so the body is still editable', () => {
      component.allowTrialSave = false;
      expect(component.isInquiryMode).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should clear the shared rule flags and load the definition', () => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 5, WorkID: 1 } as any));
      component.formOID = 100;

      component.ngOnInit();

      expect(component.formSaved).toBeFalse();
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect(coreService.requestUserFormGet).toHaveBeenCalled();
    });

    it('should report a missing formOID rather than issuing a request', () => {
      const failures: unknown[] = [];
      component.loadFailed.subscribe((f) => failures.push(f));
      component.formOID = 0;

      component.ngOnInit();

      expect(failures.length).toBe(1);
      expect(coreService.requestUserFormGet).not.toHaveBeenCalled();
    });

    it('should resolve the form type and announce readiness', () => {
      const formData = { Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any;
      coreService.requestUserFormGet.and.returnValue(of(formData));
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 1, WorkID: 2 } as any));
      component.formOID = 100;
      let readyWith: unknown;
      let typeWith: string;
      component.ready.subscribe((f) => (readyWith = f));
      component.formTypeChange.subscribe((t) => (typeWith = t));

      component.ngOnInit();

      expect(component.formItem).toEqual(formData);
      expect(component.focusType).toBe(FocusDefnType.Patient);
      expect(component.formType).toBe('Focus');
      expect(component.loaded).toBeTrue();
      expect(readyWith).toEqual(formData);
      expect(typeWith).toBe('Focus');
    });

    it('should report a basicInfo failure', () => {
      spyOn(console, 'error');
      coreService.requestUserFormGet.and.returnValue(throwError(() => new Error('API Error')));
      component.formOID = 100;
      const failures: any[] = [];
      component.loadFailed.subscribe((f) => failures.push(f));

      component.ngOnInit();

      expect(failures[0].stage).toBe('basicInfo');
    });

    it('should announce dirtiness once, from the header strip', () => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
      component.formOID = 100;
      let announced = 0;
      component.dirtyChange.subscribe(() => announced++);

      component.ngOnInit();
      component.theForm.markAsDirty();
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setValue('02/02/2025');

      expect(announced).toBe(1);
    });
  });

  describe('refresh', () => {
    beforeEach(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
    });

    it('should re-point at the new definition and reload', () => {
      component.refresh(200, true);

      expect(component.formOID).toBe(200);
      expect(component.blockRules).toBeTrue();
      expect(coreService.requestUserFormGet).toHaveBeenCalled();
    });

    /**
     * `RulesService` is `providedIn: 'root'` with one mutable context, so a trial save run before the
     * refresh leaves both flags on app-wide and the re-pointed preview opens already showing errors.
     */
    it('should clear the shared rule flags the trial save sets', () => {
      rulesService.setValidationDisplayStatus.calls.reset();
      rulesService.setclikedsaveformStatus.calls.reset();

      component.refresh(200, false);

      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });

    it('should go on announcing dirtiness against the replaced form', () => {
      let announced = 0;
      component.dirtyChange.subscribe(() => announced++);

      component.refresh(200, false);
      component.theForm.markAsDirty();
      component.theForm.get('focusDate').setValue('01/01/2025');

      expect(announced).toBe(1);
    });

    it('should not load when handed no definition', () => {
      coreService.requestUserFormGet.calls.reset();
      component.refresh(0, false);
      expect(coreService.requestUserFormGet).not.toHaveBeenCalled();
    });
  });

  describe('getFormType', () => {
    it('should return Focus for Focus origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.Focus)).toBe('Focus');
    });

    it('should return RDE for RiskManagement origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.RiskManagement)).toBe('RDE');
    });

    it('should return RDE for PatientRelations origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.PatientRelations)).toBe('RDE');
    });

    it('should return RDE for RiskRdeEmphealth origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.RiskRdeEmphealth)).toBe('RDE');
    });

    it('should return ExtendedScreen for ExtendedScreen origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.ExtendedScreen)).toBe('ExtendedScreen');
    });

    it('should return Other for unknown origins', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.MedicalRecordsQM)).toBe('Other');
      expect(component.getFormType(FocusDefnCriteriaOrigin.CCMAssessment)).toBe('Other');
      expect(component.getFormType(FocusDefnCriteriaOrigin.OnlineApplication)).toBe('Other');
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove the work-area lock when this component owns it', () => {
      component.releaseLockOnInit = true;
      (component as any).lockId = 5;

      component.ngOnDestroy();

      expect(lockingService.removeLock).toHaveBeenCalledWith(5);
    });

    /** CF-024: the hosted modal sits over a screen that already holds the definition's lock. */
    it('should leave the lock alone when the host owns it', () => {
      component.releaseLockOnInit = false;
      (component as any).lockId = 5;

      component.ngOnDestroy();

      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should not remove lock when lockId is falsy', () => {
      component.releaseLockOnInit = true;
      (component as any).lockId = undefined;

      component.ngOnDestroy();

      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultFocusEntryForm', () => {
    it('should return a form group with focusDate, focusID, and Files', () => {
      const form = component.getDefaultFocusEntryForm();
      expect(form.get('focusDate')).toBeTruthy();
      expect(form.get('focusID')).toBeTruthy();
      expect(form.get('Files')).toBeTruthy();
    });
  });

  describe('the preview request', () => {
    it('should ask for preview mode and pass blockRules through', () => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
      component.formOID = 100;
      component.blockRules = true;

      component.ngOnInit();

      const params = coreService.requestUserFormInit.calls.mostRecent().args[0] as any;
      expect(params.PreviewMode).toBeTrue();
      expect(params.PreviewBlockRules).toBeTrue();
      // Legacy's definition-preview launch does not send it, and the body has to stay interactive for
      // the trial save; read-only is expressed through `allowTrialSave` instead.
      expect('InquiryMode' in params).toBeFalse();
      expect(params.PatientOID).toBe(0);
      expect(params.EncounterOID).toBe(0);
    });

    it('should release the init lock only on the standalone route', () => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'TestForm', LockID: 10, WorkID: 5 } as any));
      component.formOID = 100;
      component.releaseLockOnInit = true;

      component.ngOnInit();

      expect(component.focusName).toBe('TestForm');
      expect(lockingService.removeLock).toHaveBeenCalledWith(10);
    });

    it('should store the loaded form and its help text', () => {
      const getResponse = { HelpText: 'Help', LockID: 20, RootField: {} } as any;
      coreService.requestUserFormGet.and.returnValues(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any),
        of(getResponse)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 5 } as any));
      component.formOID = 100;

      component.ngOnInit();

      expect(component.theData).toEqual(getResponse);
      expect(component.qualifyingCriteria).toBe('Help');
      expect((component as any).lockId).toBe(20);
    });

    it('should report an init failure', () => {
      spyOn(console, 'error');
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(throwError(() => new Error('fail')));
      component.formOID = 100;
      const failures: any[] = [];
      component.loadFailed.subscribe((f) => failures.push(f));

      component.ngOnInit();

      expect(failures[0].stage).toBe('init');
      expect(component.isLoading).toBeFalse();
    });

    it('should report a get failure', () => {
      spyOn(console, 'error');
      coreService.requestUserFormGet.and.returnValues(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any),
        throwError(() => new Error('fail'))
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
      component.formOID = 100;
      const failures: any[] = [];
      component.loadFailed.subscribe((f) => failures.push(f));

      component.ngOnInit();

      expect(failures[0].stage).toBe('get');
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('Focus ID (blank under preview, per legacy)', () => {
    it('should build focusID blank, unvalidated and disabled on the model', () => {
      // Read from the real builder - `beforeEach` swaps `theForm` for a hand-built stub.
      const form = component.getDefaultFocusEntryForm();
      const focusID = form.get('focusID');

      expect(focusID.value).toBe('');
      expect(focusID.validator).toBeNull();
      expect(focusID.asyncValidator).toBeNull();
      // Disabled on the control, not the template, so `setDisabledState()` cannot re-enable the box.
      expect(focusID.disabled).toBeTrue();
    });

    it('should not let the disabled focusID block the trial save', () => {
      const form = component.getDefaultFocusEntryForm();
      // Take the date out of the picture so only focusID's contribution to group validity is measured.
      form.get('focusDate').clearValidators();
      form.get('focusDate').updateValueAndValidity();

      expect(form.valid).toBeTrue();
    });

    it('should not consult the duplicate-Focus-ID check', () => {
      expect(focusService.checkForDuplicateFocusID).not.toHaveBeenCalled();
    });
  });

  describe('Completed (editable under preview, per legacy)', () => {
    it('should build completed false and enabled', () => {
      const completed = component.getDefaultFocusEntryForm().get('completed');

      expect(completed.value).toBeFalse();
      expect(completed.enabled).toBeTrue();
    });

    it('setCompleted should set the control and push Y to the Completed app var', () => {
      const updateAppVarData = jasmine.createSpy('updateAppVarData');
      component.child = { ...component.child, updateAppVarData } as any;
      component.theData = {
        CompletedAppVarOID: 123,
        Data: [{ ApplicationVariableOID: 123, DisplayValue: 'N', LogicalValue: 'N' }],
      } as any;

      component.setCompleted(true);

      expect(component.theForm.get('completed').value).toBeTrue();
      expect(component.theData.Data[0].LogicalValue).toBe('Y');
      expect(updateAppVarData).toHaveBeenCalledWith(123, 'Y');
    });

    it('setCompleted should not touch the rules when the definition has no Completed app var', () => {
      const updateAppVarData = jasmine.createSpy('updateAppVarData');
      component.child = { ...component.child, updateAppVarData } as any;
      component.theData = {} as any;

      component.setCompleted(true);

      expect(component.theForm.get('completed').value).toBeTrue();
      expect(updateAppVarData).not.toHaveBeenCalled();
    });
  });

  describe('saveForm', () => {
    let childForm: UntypedFormGroup;

    beforeEach(() => {
      childForm = fb.group({ field1: ['value'] });
      component.child = {
        theForm: childForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      } as any;
    });

    /** The trial save persists nothing on either side - it runs validation and on-save rules only. */
    it('should issue no request', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;

      component.saveForm();
      tick();

      expect(coreService.requestUserFormInit).not.toHaveBeenCalled();
      expect(coreService.requestUserFormGet).not.toHaveBeenCalled();
    }));

    it('should clear validators for non-Focus forms', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;

      component.saveForm();
      tick();

      expect(component.theForm.controls.focusDate.errors).toBeNull();
      expect(component.theForm.controls.focusID.errors).toBeNull();
    }));

    it('should not clear validators for Focus forms', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = false;
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('25-001');

      component.saveForm();
      tick();

      // Validators should still be in place for Focus forms
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    }));

    it('should show preview mode modal when form is valid and not loading', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;

      component.saveForm();
      tick();

      expect(modalService.show).toHaveBeenCalled();
      expect(component.submittedInvalid).toBeFalse();
    }));

    it('should show preview mode modal when invalidFieldCount is 0', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true; // triggers else branch
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('25-001');
      coreService.getInvalidControlNames.and.returnValue([]);

      component.saveForm();
      tick();

      expect(modalService.show).toHaveBeenCalled();
    }));

    it('should show single problem toast when invalidFieldCount is 1', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true;
      coreService.getInvalidControlNames.and.returnValues(['field1'], []);

      component.saveForm();
      tick();

      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'A problem was found', 'error');
    }));

    it('should show multiple problems toast when invalidFieldCount > 1', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true;
      coreService.getInvalidControlNames.and.returnValues(['field1', 'field2'], []);

      component.saveForm();
      tick();

      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'Multiple problems found', 'error');
    }));

    it('should set userFieldsValid to false when child form invalid and not disabled', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;
      childForm.get('field1').setErrors({ required: true });
      coreService.getInvalidControlNames.and.returnValue(['field1']);

      component.saveForm();
      tick();

      expect(coreService.getInvalidControlNames).toHaveBeenCalled();
    }));

    it('should set userFieldsValid to false when processOnSaveRules returns false', fakeAsync(() => {
      (component.child.processOnSaveRules as jasmine.Spy).and.returnValue(Promise.resolve(false));
      component.formType = 'RDE';
      component.isLoading = false;
      coreService.getInvalidControlNames.and.returnValue(['field1']);

      component.saveForm();
      tick();

      expect(coreService.getInvalidControlNames).toHaveBeenCalled();
    }));

    it('should not set userFieldsValid false when child form is disabled', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;
      childForm.disable();
      childForm.get('field1').setErrors({ required: true });

      component.saveForm();
      tick();

      // Form disabled so userFieldsValid stays true => preview modal shown
      expect(modalService.show).toHaveBeenCalled();
    }));
  });

  describe('isDirty', () => {
    it('should report the header strip', () => {
      component.theForm.markAsDirty();
      expect(component.isDirty()).toBeTrue();
    });

    it('should report the rendered user fields', () => {
      const childForm = fb.group({ field1: [''] });
      childForm.markAsDirty();
      component.child = { theForm: childForm } as any;

      expect(component.isDirty()).toBeTrue();
    });

    it('should report clean when neither has been edited', () => {
      component.child = { theForm: fb.group({ field1: [''] }) } as any;
      expect(component.isDirty()).toBeFalse();
    });
  });

  describe('OpenQualifyingCriteria', () => {
    it('should show modal with Qualifying Criteria title for non-RDE form', () => {
      component.formType = 'Focus';
      component.focusName = 'TestFocus';
      component.qualifyingCriteria = 'Some criteria';
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();

      expect(modalService.show).toHaveBeenCalled();
      const callArgs = modalService.show.calls.mostRecent().args[1];
      expect((callArgs.initialState as any).title).toBe('Qualifying Criteria');
    });

    it('should show modal with Description title for RDE form', () => {
      component.formType = 'RDE';
      component.focusName = 'TestRDE';
      const mockRef = { content: { formclosed: false } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();

      const callArgs = modalService.show.calls.mostRecent().args[1];
      expect((callArgs.initialState as any).title).toBe('Description');
    });

    it('should unsubscribe when formclosed is true on hidden', fakeAsync(() => {
      component.formType = 'Focus';
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(modalService.show).toHaveBeenCalled();
    }));
  });

  describe('AttachFiles', () => {
    it('should call Filefunctions.AttachFile', () => {
      const attachSpy = spyOn(FilefunctionsModule.Filefunctions.prototype, 'AttachFile');

      component.AttachFiles();

      expect(attachSpy).toHaveBeenCalled();
    });
  });

  describe('CountFiles', () => {
    it('should return file count when theForm exists', () => {
      spyOn(FilefunctionsModule.Filefunctions.prototype, 'CountFiles').and.returnValue(3);

      expect(component.CountFiles()).toBe(3);
    });

    it('should return 0 when theForm is null', () => {
      component.theForm = null;
      expect(component.CountFiles()).toBe(0);
    });
  });

  describe('finishLoading', () => {
    it('should set isLoading to false', () => {
      component.isLoading = true;
      component.finishLoading();
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should load process help for Process focus type', () => {
      component.focusType = FocusDefnType.Process;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntryProcess');
    });

    it('should load focus entry help for Patient focus type', () => {
      component.focusType = FocusDefnType.Patient;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
    });

    it('should load focus entry help for Encounter focus type', () => {
      component.focusType = FocusDefnType.Encounter;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
    });
  });

  /**
   * The tools row's `Help` is dropped only inside the Form Definition preview modal (`embedded`); the
   * standalone `/formpreview/form/:FormOID` route keeps it. `theData` stays unset so the user-fields
   * section (gated on `theData?.RootField`) never renders - only the tools row is under test.
   */
  describe('Help button visibility', () => {
    const renderToolsRow = (embedded: boolean): HTMLElement | null => {
      component.formOID = 1;
      component.embedded = embedded;
      // A never-emitting load, so `ngOnInit` neither fails nor overwrites the state set below.
      coreService.requestUserFormGet.and.returnValue(new Subject<any>() as any);
      fixture.detectChanges();
      component.loaded = true;
      // OnPush: mark the component's own view - the fixture's host ref would not re-render it.
      component['cdRef'].markForCheck();
      fixture.detectChanges();
      return fixture.nativeElement.querySelector(`[data-testid="${FormPreviewFormTestIds.helpBtn}"]`);
    };

    it('should not render Help when embedded in the preview modal', () => {
      expect(renderToolsRow(true)).toBeNull();
    });

    it('should render Help on the standalone preview route', () => {
      expect(renderToolsRow(false)).not.toBeNull();
    });

    it('should tag the always-present tools row and title elements', () => {
      renderToolsRow(true);
      const byTestId = (id: string): HTMLElement | null =>
        fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
      expect(byTestId(FormPreviewFormTestIds.fieldRulesIcon)).not.toBeNull();
      expect(byTestId(FormPreviewFormTestIds.focusName)).not.toBeNull();
    });
  });

  describe('hasError', () => {
    it('should delegate to Utilities.hasError', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(true);
      const control = new FormControl('');
      component.submittedInvalid = true;

      expect(component.hasError(control)).toBeTrue();
      expect(spy).toHaveBeenCalledWith(control, true);
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError with fieldLabel', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Error msg');
      const control = new FormControl('');
      component.submittedInvalid = true;

      expect(component.validationError(control, 'Field')).toBe('Error msg');
      expect(spy).toHaveBeenCalledWith(control, 'Field', true);
    });

    it('should use empty string as default fieldLabel', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = new FormControl('');

      component.validationError(control);

      expect(spy).toHaveBeenCalledWith(control, '', jasmine.any(Boolean));
    });
  });
});
