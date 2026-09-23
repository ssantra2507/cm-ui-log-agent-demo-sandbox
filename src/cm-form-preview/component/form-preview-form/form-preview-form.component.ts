import { CommonModule, DatePipe } from '@angular/common';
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
import {
  AbstractControl,
  AsyncValidatorFn,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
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
import { FocusService } from 'src/cm-services/core/focus.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService, LockingService } from 'src/cm-services/public-api';

/** One attachment slot of the preview header form's `Files` array. */
interface PreviewFileEntry {
  /** the attached file's dictionary term */
  File: { OID: number; Code: string; Name: string };
}

/** Controls of the preview header form (the Focus date / Focus ID strip and its attachments). */
interface PreviewHeaderControls {
  /** event date, `MM/dd/yyyy` */
  focusDate: FormControl<string>;
  /** Focus ID, auto-assigned as `yy-999` to mimic the RDE preview's generated Event No. */
  focusID: FormControl<string>;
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
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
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
   * Episode OID, used only by the duplicate-Focus-ID check.
   *
   * **Deliberately bound by neither host, so this is always `0`.** That is not an oversight and not a
   * regression: before this renderer was extracted the same value was a plain field hardcoded to `0`
   * and never reassigned, so the check has always run episode-agnostic. Leaving it unbound is also
   * what keeps the preview usable — `focusIDAutoAssign()` mints a fixed `yy-999`, so on a tenant that
   * already has that Focus ID a live check would fail the trial save every time, for a reason that
   * looks identical to a rules-validation failure. Kept as an `@Input()` rather than deleted so a host
   * that wants the real check has a seam; binding it is a behaviour change, not a fix.
   */
  @Input() public episodeOID = 0;
  /**
   * When `true` the trial-save affordance is offered by the host, so this component exposes
   * `saveForm()`. Read-only hosts pass `false` and never call it.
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

  /*
   * Injected dependencies are declared FIRST, and must stay first: field initializers run in
   * declaration order, and `theForm` below calls `getDefaultFocusEntryForm()`, which reads
   * `customValidators`. Declared after this block, that read gets `undefined` and the component
   * throws on construction.
   */

  /** modal service, public because the template-driven dialogs below are opened through it */
  public readonly modalService = inject(BsModalService);

  private readonly coreService = inject(CoreService);
  private readonly focusService = inject(FocusService);
  private readonly lockingService = inject(LockingService);
  private readonly customValidators = inject(CMValidators);
  private readonly helpService = inject(HelpService);
  private readonly rulesService = inject(RulesService);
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

  /**
   * Whether the previewed body is read-only.
   *
   * Tied to `allowTrialSave` rather than declared separately: the two answer the same question. A host
   * that withholds the trial `Save` has decided this viewer may not enter data, so leaving the body
   * editable would only let them type into fields nothing will ever evaluate (`CF-014`). The reason
   * the preview body is normally interactive — the trial save has to have inputs to act on — stops
   * applying the moment that save is taken away.
   *
   * @returns true when the rendered user fields should be disabled
   */
  public get isInquiryMode(): boolean {
    return !this.allowTrialSave;
  }

  /** Initialization - fetch the definition's basic info, then initialize and get the form */
  public ngOnInit(): void {
    this.formSaved = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);

    // Announce dirtiness from the header form (date / focus ID).
    this.watchHeaderDirty();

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
    // Same reset `ngOnInit` performs. `RulesService` is `providedIn: 'root'` with a single mutable
    // context, so a trial save run before this refresh left both flags on app-wide, and the re-pointed
    // preview would open already showing validation errors the user never triggered.
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.watchHeaderDirty();
    this.cdRef.markForCheck();
    if (this.formOID) {
      this.loadBasicInfo();
    }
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
      focusID: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(30), this.customValidators.noInvalidCacheCharacters()],
        asyncValidators: [this.validateNoDuplicateFocusID().bind(this)],
        // this onblur doesn't seem to be working correctly, it is always firing on change.
        updateOn: 'blur',
      }),
      Files: new FormArray([
        new FormControl<PreviewFileEntry>({ File: { OID: 0, Code: '', Name: '' } }, { nonNullable: true }),
      ]),
    });
  }

  /** focusIDAutoAssign automatically generates a new Focus ID if the form does not have one. Called on blur of date.
   *  Note: set to 'yy-999' to mimic RDE preview generated Event No.
   */
  public focusIDAutoAssign(): void {
    const focusDate = this.theForm.get('focusDate').value;
    if (!this.theForm.controls.focusDate.invalid) {
      if (focusDate && (!this.theForm.get('focusID').value || this.theForm.get('focusID').value === '')) {
        const yy = focusDate.substring(focusDate.length - 2);
        this.theForm.get('focusID').setValue(yy + '-999');
        this.finishLoading();
      }
    }
  }

  /** This asynchronous validator takes the entered value of the FocusID and makes sure it doesn't already exist.
   * @return Reference to async validator function
   */
  public validateNoDuplicateFocusID(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      return this.focusService.checkForDuplicateFocusID(control.value, this.formOID, this.episodeOID).pipe(
        map((result) => {
          return result ? { duplicateID: true } : null;
        })
      );
    };
  }

  /**
   * Trial save. Runs the real on-save rule evaluation and validation over the previewed form and
   * reports the outcome, but **persists nothing** — mirroring the legacy preview form's
   * `FormDataSave()`, which always returns `False` (`Focus/ExtScreenDefnPreview.vb`).
   */
  public async saveForm(): Promise<void> {
    // Update validators for non-Focus forms
    if (this.formType !== 'Focus') {
      this.theForm.controls.focusDate.setValidators(null);
      this.theForm.controls.focusID.setValidators(null);
      this.theForm.controls.focusDate.setErrors(null);
      this.theForm.controls.focusID.setErrors(null);
    }
    // Allow child form to display validation errors
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    this.submittedInvalid = this.theForm.invalid;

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
      // Error: Typically due to invalid FormOID
      (err) => {
        console.error(err);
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
      (err) => {
        console.error(err);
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
          this.cdRef.markForCheck();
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
      (err) => {
        console.error(err);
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

  /** Tells the host, once, that the previewed form has been edited. */
  private announceDirty(): void {
    if (this.dirtyAnnounced) {
      return;
    }
    this.dirtyAnnounced = true;
    this.dirtyChange.emit();
  }
}
