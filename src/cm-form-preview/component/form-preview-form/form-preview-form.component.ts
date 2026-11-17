import { CommonModule, DatePipe } from '@angular/common';
import { SkipOffscreenFieldsDirective } from 'src/cm-core/directives/skip-offscreen-fields.directive';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subscription, skip } from 'rxjs';
import { FocusDefnCriteriaOrigin, FocusDefnType, UserFormForm, UserFormGetParams } from 'projects/cm-midas-api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/public_api';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService, LockingService } from 'src/cm-services/public-api';
import { FormPreviewFormTestIds } from './form-preview-form.testids';

/** One attachment slot of the preview header form's `Files` array. */
interface PreviewFileEntry {
  /** the attached file's dictionary term */
  File: { OID: number; Code: string; Name: string };
}

/** Controls of the preview header form (the Focus date / Focus ID strip and its attachments). */
interface PreviewHeaderControls {
  /** event date, `MM/dd/yyyy` */
  focusDate: FormControl<string>;
  /**
   * Focus ID. Always blank and never editable in a preview: legacy skips its auto-assign while
   * previewing (`Focus/WebFocusEntry.vb:703-704`, guarded on `mPreviewOID = 0`) and makes the control
   * read-only on load (`:2002`), so a preview never shows nor consumes a real Focus ID.
   */
  focusID: FormControl<string>;
  /**
   * Focus `Completed`. Editable in a preview: legacy's preview arm locks the header, Focus ID and
   * Save but never `chkCompleted` (`Focus/WebFocusEntry.vb:1998-2004`), so a designer can toggle it to
   * exercise rules keyed on the Completed field. The toggle itself lives in the host's footer.
   */
  completed: FormControl<boolean>;
  /** attachments; the Attachments button is permanently disabled in preview, so this stays as loaded */
  Files: FormArray<FormControl<PreviewFileEntry>>;
}

/** The three stages of the preview load that can fail, reported on `loadFailed`. */
export type PreviewLoadStage = 'basicInfo' | 'init' | 'get';

/** Payload emitted on `loadFailed` so the host can decide how to surface the failure. */
export interface PreviewLoadFailure {
  /** which request failed */
  stage: PreviewLoadStage;
  /** toast title */
  message: string;
  /** toast detail */
  detail: string;
}

/**
 * Renderer for a Focus / Extended Screen / RDE **form definition preview**.
 *
 * Extracted out of `FormPreviewComponent` so the identical renderer can be hosted in two shells:
 * the standalone (unauthenticated, WinForms-embedded) `/formpreview/form/:FormOID` route, and the
 * in-app full-screen modal launched from the Form Definition screen's `Preview` button.
 *
 * Everything that is specific to the standalone shell (the RDE footer/header coupling, the session
 * timeout screen, `logout()` on failure, the sidebar state) deliberately stays in
 * `FormPreviewComponent` — this component knows nothing about `RdeService`.
 */
@Component({
  standalone: true,
  selector: 'cm-form-preview-form',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, SkipOffscreenFieldsDirective],
  providers: [CMValidators],
  templateUrl: './form-preview-form.component.html',
  styleUrls: ['../../../cm-focus/focus-entry/focus-entry.component.scss', './form-preview-form.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // The renderer's own state only ever moves on a template event or on one of the three load
  // responses, and every one of those arms calls `markForCheck()`. The host it replaced relied on an
  // `ngAfterViewChecked` -> `detectChanges()` on every cycle instead; that host still does so for its
  // own view, which would no longer reach into this one.
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormPreviewFormComponent implements OnInit, OnDestroy {
  /** data-testid values */
  public readonly testIds = FormPreviewFormTestIds;
  /** OID of the form definition being previewed. Required. */
  @Input() public formOID: number;
  /**
   * When `true`, Cache does **not** evaluate field rules while rendering the preview.
   *
   * Mirrors the legacy `PreviewBlockRules` URL argument, which legacy sources from its
   * `Block rules in preview` checkbox (`Focus/UserFormDefinition.vb`). The Angular toggle is worded
   * the other way round (`Display rules in preview`), so the host must pass the **inverse** of its
   * toggle.
   *
   * Defaults to `false` — rules evaluated. That is what legacy does when nothing touches the
   * checkbox (`chkBlockRules` is never initialised in `Focus/UserFormDefinition.vb`, so it renders
   * unchecked), and it is what the standalone route did before this renderer was extracted: it sent
   * no `PreviewBlockRules` member at all. A `true` default would silently stop evaluating rules on
   * `/formpreview/form/:FormOID`, which does not bind this input.
   */
  @Input() public blockRules = false;
  /**
   * Whether the definition behind the preview is editable. The modal no longer changes anything on
   * it - its trial `Save` stays enabled either way - so this is informational only.
   */
  @Input() public allowTrialSave = true;
  /**
   * When `true` this component releases the work-area lock `UserFormInit` hands back, both on load
   * and on teardown.
   *
   * Only the standalone route sets this. The in-app modal is opened **over** a Form Definition
   * screen that already holds the definition's lock, so releasing here would drop the parent's
   * lock and let a second session edit the definition underneath it (CF-024).
   */
  @Input() public releaseLockOnInit = false;
  /** When `true`, use the modal body height/padding instead of the full-page ones. */
  @Input() public embedded = false;

  /** Emitted once the definition's basic info has arrived and the renderer is on screen. */
  @Output() public readonly ready = new EventEmitter<UserFormForm>();
  /** Emitted with the resolved form type (`Focus` | `RDE` | `ExtendedScreen` | `Other`). */
  @Output() public readonly formTypeChange = new EventEmitter<string>();
  /** Emitted when any of the three load requests fails. The host decides how to surface it. */
  @Output() public readonly loadFailed = new EventEmitter<PreviewLoadFailure>();
  /** Emitted on keyboard/pointer activity inside the rendered form (drives the session timeout). */
  @Output() public readonly activity = new EventEmitter<void>();
  /** Emitted the first time either the header form or the user fields become dirty. */
  @Output() public readonly dirtyChange = new EventEmitter<void>();
  /**
   * Emitted whenever `Completed` changes from inside this component - on load, on refresh, or when a
   * field rule sets it - so a host rendering the toggle can follow. Not emitted for `setCompleted()`.
   */
  @Output() public readonly completedChange = new EventEmitter<boolean>();

  /*
   * Injected dependencies are declared FIRST, and must stay first: field initializers run in
   * declaration order, and `theForm` below calls `getDefaultFocusEntryForm()`, which reads
   * `customValidators`. Declared after this block, that read gets `undefined` and the component
   * throws on construction.
   */

  /** modal service, public because the template-driven dialogs below are opened through it */
  public readonly modalService = inject(BsModalService);

  private readonly coreService = inject(CoreService);
  private readonly lockingService = inject(LockingService);
  private readonly customValidators = inject(CMValidators);
  private readonly helpService = inject(HelpService);
  private readonly rulesService = inject(RulesService);
  private readonly fieldRulesService = inject(FieldRulesService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly datePipe = inject(DatePipe);
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  /** View child to bring user fields back to this form on save */
  @ViewChild(UserFieldsComponent) public child: UserFieldsComponent;
  /** Focus Entry Form */
  public theForm: FormGroup<PreviewHeaderControls> = this.getDefaultFocusEntryForm();
  /** Focus Data object */
  public theData: UserFormForm;
  /** Form Item object */
  public formItem: UserFormForm;
  /** Focus Name */
  public focusName = '';
  /** Focus Type ( P | E | PR ) */
  public focusType: FocusDefnType;
  /** Form Type ( Focus | ExtendedScreen | RDE | Other) */
  public formType = '';
  /** Qualifying Criteria loaded from focus form */
  public qualifyingCriteria = '';
  /** True once the definition's basic info has arrived, so the chrome can render */
  public loaded = false;
  /** isLoading */
  public isLoading = true;
  /** Submitted Invalid flag */
  public submittedInvalid = false;
  /** flag for identifying that form was saved successfully */
  public formSaved = false;
  /** Patient OID - always 0 in preview */
  public readonly patientOID = 0;
  /** Encounter OID - always 0 in preview */
  public readonly encounterOID = 0;

  /** the lockid of the user form work area, used to unlock it when this component owns the lock */
  private lockId: number;
  /** modal reference for the 'Preview mode' trial-save message */
  private closeFormRef: BsModalRef;
  /** attachModalRef is the BSModalRef for the (deactivated) Attachments dialog */
  private attachModalRef: BsModalRef;
  /** guards `dirtyChange` so the host is told once, not on every keystroke */
  private dirtyAnnounced = false;
  /** dirty watch on the rendered user fields' form; replaced each time they (re)load */
  private userFieldsDirtySubscription: Subscription;

  /**
   * Whether the previewed body is read-only. Never, in a preview — including over a read-only definition.
   *
   * Deliberately **not** derived from `allowTrialSave`. Legacy opens the same editable preview whether
   * or not the definition is read-only: `PreviewDefnForm()` passes nothing but `PreviewOID` /
   * `PreviewBlockRules` (`Focus/UserFormDefinition.vb:17202-17206`), the preview URL carries no
   * `InquiryMode` (`Focus/WebFocusEntry.vb:979-982`), and under preview only the header controls are
   * locked (`:1999-2005`). Filling the fields in is the point of a preview — it is how a designer sees
   * their rules and skip logic fire — and nothing typed here is ever persisted, so a read-only
   * definition has nothing to protect in the body - nor in the trial `Save`, which the modal therefore
   * leaves enabled over a read-only definition too.
   */
  public readonly isInquiryMode = false;

  /** Initialization - fetch the definition's basic info, then initialize and get the form */
  public ngOnInit(): void {
    this.formSaved = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.resetFieldRulesIcon();

    // Announce dirtiness from the header form (date / focus ID).
    this.watchHeaderDirty();

    // A field rule can set Completed, as legacy's does through `mhtAppVarRuleAction`
    // (`Focus/WebFocusEntry.vb:2397-2400`). `completedStatus$` is a root-level BehaviorSubject, so its
    // replayed value is whatever the last Focus entry left behind - `skip(1)` ignores it.
    this.rulesService.completedStatus$
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((isCompleted) => {
        if (typeof isCompleted === 'boolean') {
          this.theForm.controls.completed.setValue(isCompleted);
          this.completedChange.emit(isCompleted);
          this.cdRef.markForCheck();
        }
      });

    if (!this.formOID) {
      this.loadFailed.emit({
        stage: 'basicInfo',
        message: 'Cannot open preview',
        detail: 'No form definition was identified for the preview.',
      });
      return;
    }

    this.loadBasicInfo();
  }

  /** Teardown - release the work-area lock only when this component took ownership of it */
  public ngOnDestroy(): void {
    if (this.releaseLockOnInit && this.lockId) {
      this.lockingService.removeLock(this.lockId);
    }
  }

  /**
   * Reloads the preview for a (possibly different) definition without the host having to destroy
   * and re-create the component. Used by the modal host when the user re-opens Preview.
   * @param formOID - OID of the definition to preview
   * @param blockRules - whether Cache should skip rule evaluation
   */
  public refresh(formOID: number, blockRules: boolean): void {
    this.formOID = formOID;
    this.blockRules = blockRules;
    this.theData = undefined;
    this.qualifyingCriteria = '';
    this.focusName = '';
    this.formType = '';
    this.loaded = false;
    this.isLoading = true;
    this.submittedInvalid = false;
    this.formSaved = false;
    this.dirtyAnnounced = false;
    this.theForm = this.getDefaultFocusEntryForm();
    this.completedChange.emit(false);
    // Same reset `ngOnInit` performs. `RulesService` is `providedIn: 'root'` with a single mutable
    // context, so a trial save run before this refresh left both flags on app-wide, and the re-pointed
    // preview would open already showing validation errors the user never triggered.
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.resetFieldRulesIcon();
    this.watchHeaderDirty();
    this.cdRef.markForCheck();
    if (this.formOID) {
      this.loadBasicInfo();
    }
  }

  private resetFieldRulesIcon(): void {
    this.fieldRulesService.setHasRules(false);
  }

  /** returns Form Type based on Form Data Origin
   * @param formDataOrigin - the definition's Origin
   * @returns the form type label
   */
  public getFormType(formDataOrigin: FocusDefnCriteriaOrigin): string {
    return formDataOrigin === FocusDefnCriteriaOrigin.Focus
      ? 'Focus'
      : formDataOrigin === FocusDefnCriteriaOrigin.RiskManagement
      ? 'RDE'
      : formDataOrigin === FocusDefnCriteriaOrigin.PatientRelations
      ? 'RDE'
      : formDataOrigin === FocusDefnCriteriaOrigin.RiskRdeEmphealth
      ? 'RDE'
      : formDataOrigin === FocusDefnCriteriaOrigin.ExtendedScreen
      ? 'ExtendedScreen'
      : 'Other';
  }

  /** getDefaultFocusEntryForm - Returns the default form
   * @return Returns the default form
   */
  public getDefaultFocusEntryForm(): FormGroup<PreviewHeaderControls> {
    return new FormGroup<PreviewHeaderControls>({
      focusDate: new FormControl('', {
        nonNullable: true,
        validators: [this.customValidators.dateSyntaxValidator(), Validators.required],
      }),
      // No validators: legacy's Focus ID is not a mandatory field (`SetMandatory(txtFocusID, False)`,
      // `Focus/WebFocusEntry.vb:374`) and it is read-only under preview (`:2002`), so it stays blank and
      // nothing the user can do could make it fail. A `required` here would fail every trial save, and a
      // duplicate-ID check has no value to check.
      // Disabled here, on the model, not via `[disabled]` in the template: `formControlName` pushes the
      // control's own state into `cm-text` through `setDisabledState()` after input binding, so a
      // template-only `[disabled]="true"` is overwritten by the enabled control and the box stays editable.
      focusID: new FormControl({ value: '', disabled: true }, { nonNullable: true }),
      completed: new FormControl(false, { nonNullable: true }),
      Files: new FormArray([
        new FormControl<PreviewFileEntry>({ File: { OID: 0, Code: '', Name: '' } }, { nonNullable: true }),
      ]),
    });
  }

  /**
   * Trial save. Runs the real on-save rule evaluation and validation over the previewed form and
   * reports the outcome, but **persists nothing** — mirroring the legacy preview form's
   * `FormDataSave()`, which always returns `False` (`Focus/ExtScreenDefnPreview.vb`).
   */
  public async saveForm(): Promise<void> {
    // The date strip only renders for Focus forms, so its validators must not block anything else.
    // `focusID` carries no validators at all (see `getDefaultFocusEntryForm`).
    if (this.formType !== 'Focus') {
      this.theForm.controls.focusDate.setValidators(null);
      this.theForm.controls.focusDate.setErrors(null);
    }
    // Allow child form to display validation errors
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    this.submittedInvalid = this.theForm.invalid;

    // OnSave rules read Completed from the user fields' app-var snapshot, as in the Focus entry.
    this.syncCompletedToRules();

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    // Called by the host (the modal's footer `Save`), not by a listener in this component's own
    // template, so nothing has marked this view dirty - and the `await` above leaves the rest of this
    // method outside whatever turn did.
    this.cdRef.markForCheck();

    if ((!this.child?.theForm?.valid || !userFieldRulesPassed) && !this.child?.theForm?.disabled) {
      userFieldsValid = false;
    }

    // Note: In preview mode 'theForm' doesn't seem to be defined during save
    //       but logic below given number of invalid fields in parent/child is accurate
    //       Inlcluding 'Preview Mode' modal pop-up in both areas just in case
    if (this.theForm.valid && userFieldsValid && !this.isLoading) {
      this.submittedInvalid = false;
      this.showTrialSaveMessage();
    } else {
      // Invalid Form Message
      const invalidFieldCount =
        (this.child?.theForm ? this.coreService.getInvalidControlNames(this.child.theForm).length : 0) +
        this.coreService.getInvalidControlNames(this.theForm).length;
      if (!invalidFieldCount) {
        // Save should be allowed
        this.showTrialSaveMessage();
      } else if (invalidFieldCount === 1) {
        this.toastService.genericToast('Cannot Save Form', 'A problem was found', 'error');
      } else {
        this.toastService.genericToast('Cannot Save Form', 'Multiple problems found', 'error');
      }
    }
  }

  /** @returns true when either the header form or the rendered user fields carry unsaved edits */
  public isDirty(): boolean {
    return !!this.theForm?.dirty || !!this.child?.theForm?.dirty;
  }

  /**
   * Watches the rendered user fields for their first edit, the counterpart of `watchHeaderDirty`.
   * Hooked to `cm-tab-user-fields`' `loaded` rather than to `ngOnInit`: that component replaces its
   * `theForm` on every (re)build and only marks it pristine once loading finishes, so an earlier
   * subscription would watch a discarded instance or count the load itself as an edit. The host
   * this was extracted from covered the same case with a 2s `setTimeout` against `child.theForm`.
   * @param userFields - the user fields component that just finished loading
   */
  public onUserFieldsLoaded(userFields: UserFieldsComponent): void {
    this.userFieldsDirtySubscription?.unsubscribe();
    const userFieldsForm = userFields?.theForm;
    this.userFieldsDirtySubscription = userFieldsForm?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (userFieldsForm.dirty) {
          this.announceDirty();
        }
      });
  }

  /** Open Qualifying Critera Modal */
  public OpenQualifyingCriteria(): void {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        title: this.formType === 'RDE' ? 'Description' : 'Qualifying Criteria',
        subTitle: this.focusName,
        detailText: this.qualifyingCriteria,
      },
      'qualifying-criteria'
    );
    // No `onHidden` subscription here. The previous one had no body beyond its own conditional
    // `unsubscribe()`, so it did nothing — but it was on the root-scoped `BsModalService`, which
    // outlives this component (created and destroyed once per preview), and its condition
    // (`content.formclosed`) is never set by escape or backdrop dismissal. Net effect was one leaked
    // handler per open. The modal is self-contained and read-only, so nothing needs to observe it.
    this.modalService.show(DetailMessageComponent, modalOptions);
  }

  /** attachFiles
   * (DEACTIVATED FOR FORM PREVIEW - the tools-bar button is permanently disabled) */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Focus', this.modalService);
  }

  /** countFiles
   * @returns the number of attached files
   */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** Loads Help Documentation
   * (DEACTIVATED FOR FORM PREVIEW) */
  public loadHelpDocument(): void {
    if (this.focusType === FocusDefnType.Process) {
      this.helpService.loadHelpDocument('Functions_FocusEntryProcess');
    } else {
      this.helpService.loadHelpDocument('Functions_FocusEntry');
    }
  }

  /** finishLoading closes the spinner and sets the loading boolean to false. */
  public finishLoading(): void {
    this.isLoading = false;
    this.cdRef.markForCheck();
  }

  /**
   * Sets `Completed` from the host's footer toggle and pushes it to the rules engine, so rules keyed
   * on the Completed field fire in the preview the way they do in the Focus entry.
   * @param isCompleted - the toggle's new state
   */
  public setCompleted(isCompleted: boolean): void {
    this.theForm.controls.completed.setValue(isCompleted);
    this.syncCompletedToRules();
  }

  /** hasError determines if the field has an error.
   * @param field field to check
   * @returns true when the field should show an error
   */
  public hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** validationError returns the error message for the field in error
   * @param field field with error
   * @param fieldLabel field label
   * @returns the message, or false
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }

  /** Fetch the definition's name / type / origin, then initialize the work area. */
  private loadBasicInfo(): void {
    const getParams = {
      BasicInfoOnly: true,
      FormOID: Number(this.formOID),
    };
    this.coreService
      .requestUserFormGet(getParams)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(
      (formData) => {
        this.formItem = formData;
        this.focusType = formData?.Type;
        this.formType = this.getFormType(formData?.Origin);
        this.loaded = true;
        this.cdRef.markForCheck();
        this.formTypeChange.emit(this.formType);
        this.ready.emit(formData);
        this.initForm();
      },
      // Error: Typically due to invalid FormOID. The raw error is not logged: an `HttpErrorResponse`
      // carries the server's response body, which may hold PHI; `loadFailed` surfaces a safe message.
      () => {
        this.loadFailed.emit({
          stage: 'basicInfo',
          message: 'Cannot open preview',
          detail: 'The form definition could not be read. It may be invalid or no longer available.',
        });
      }
    );
  }

  /** Get User Form - 'Init' stage */
  private initForm(): void {
    const params: UserFormGetParams = {
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FormOID: Number(this.formOID),
      EpisodeOID: 0,
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
      EventDate: this.datePipe.transform(new Date(), 'MM/dd/yyyy'),
      FacilityOID: 0,
      PreviewMode: true,
      // Legacy sends the raw state of its 'Block rules in preview' checkbox; the host inverts its
      // own 'Display rules in preview' toggle before it reaches us.
      PreviewBlockRules: this.blockRules,
      // NOTE: InquiryMode is deliberately NOT sent. Two reasons, in order of weight:
      //   1. The preview body must stay interactive or the trial save means nothing - it exists to run
      //      the OnSave rules against what the user types (CF-014).
      //   2. The legacy *web* preview never received it either: the WinForms host passes its preview
      //      state to the web client on the URL (Focus/ExtScreenDefnPreview.vb:68-70,
      //      Focus/WebFocusEntry.vb:979-982), and that URL carries PreviewMode / FocusOID /
      //      PreviewBlockRules only.
      // Do NOT restate this as "WebFocusEntry's InquiryMode is the record-preview path, not ours" -
      // that is false. WebFocusEntry.PreviewOID is assigned from exactly one place in the solution,
      // the FD definition-Preview arm (Focus/UserFormDefinition.vb:17205), so the InquiryMode=True at
      // Focus/WebFocusEntry.vb:1930-1931 IS on this feature's legacy path. It is scoped to that
      // WinForms host's own work area, not to the web request we build here.
    };

    this.coreService
      .requestUserFormInit(params)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(
      (initResponse) => {
        this.focusName = initResponse?.Name ?? '';
        this.cdRef.markForCheck();
        this.lockId = initResponse?.LockID;
        if (this.releaseLockOnInit && this.lockId) {
          // Standalone preview route: nothing else holds this lock, and the preview never saves,
          // so hand it straight back. Hosted in the Form Definition modal the parent screen owns
          // the definition's lock and this must not run (CF-024).
          this.lockingService.removeLock(this.lockId);
        }

        params.WorkID = initResponse?.WorkID;
        this.getForm(params);
      },
      () => {
        this.finishLoading();
        this.loadFailed.emit({
          stage: 'init',
          message: 'Cannot open preview',
          detail: 'The preview work area could not be initialized. Please try again.',
        });
      }
    );
  }

  /** Get User Form - 'Get' stage
   * @param params - JSON object of parameters
   */
  private getForm(params: UserFormGetParams): void {
    this.coreService
      .requestUserFormGet(params)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(
      (response) => {
        if (response) {
          this.theData = response;
          this.qualifyingCriteria = response.HelpText;
          this.lockId = response.LockID;
          // Legacy seeds the checkbox from the form (`Focus/WebFocusEntry.vb:1982`).
          const completed = !!response.Completed;
          this.theForm.controls.completed.setValue(completed);
          this.completedChange.emit(completed);
          // The load is what settles `isLoading`, which `saveForm()` gates the trial save on. It used to
          // be cleared by the Focus-ID auto-assign on date blur — a side effect that left the flag stuck
          // on for non-Focus forms and for anyone who saved without touching the date.
          this.finishLoading();
        } else {
          // A 2xx with an empty body is still a failed load. Without this arm the modal kept its
          // spinner forever with no data, no toast and no way out but `Cancel` — `finishLoading()` is
          // otherwise only reached once the user fields hydrate, which cannot happen with no form.
          this.finishLoading();
          this.loadFailed.emit({
            stage: 'get',
            message: 'Cannot open preview',
            detail: 'The form could not be loaded for preview. Please try again.',
          });
        }
      },
      () => {
        this.finishLoading();
        this.loadFailed.emit({
          stage: 'get',
          message: 'Cannot open preview',
          detail: 'The form could not be loaded for preview. Please try again.',
        });
      }
    );
  }

  /** Shows the legacy 'would have saved' trial-save confirmation. Persists nothing. */
  private showTrialSaveMessage(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Preview mode',
        message: 'If this was an actual entry, the form would have saved and closed.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * Watches the header strip for its first edit. Re-armed by `refresh()`, which replaces `theForm`
   * wholesale, so the subscription against the previous instance would never fire again.
   */
  private watchHeaderDirty(): void {
    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.theForm.dirty) {
        this.announceDirty();
      }
    });
  }

  /**
   * Rules read Completed from the app-var snapshot taken at init, so push the live value into it.
   * Same shape as `FocusEntryComponent.syncCompletedToRules`; conditions compare against `'Y'`/`'N'`.
   */
  private syncCompletedToRules(): void {
    const completedAppVarOID = this.theData?.CompletedAppVarOID;
    if (!completedAppVarOID || !this.child) {
      return;
    }
    const completedValue = this.theForm.controls.completed.value ? 'Y' : 'N';
    const completedDataEntry = this.theData?.Data?.find((d) => d.ApplicationVariableOID === completedAppVarOID);
    if (completedDataEntry) {
      completedDataEntry.LogicalValue = completedValue;
      completedDataEntry.DisplayValue = completedValue;
    }
    this.child.updateAppVarData(completedAppVarOID, completedValue);
  }

  /** Tells the host, once, that the previewed form has been edited. */
  private announceDirty(): void {
    if (this.dirtyAnnounced) {
      return;
    }
    this.dirtyAnnounced = true;
    this.dirtyChange.emit();
  }
}
