import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of } from 'rxjs';
import { map, take } from 'rxjs/operators';

import {
  AccessLogAction,
  AccessLogApplication,
  DictTerm,
  IndicatorDefinitionService,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackRules,
  SmarTrackRulesIndicatorRestrictions,
  SmarTrackRulesSaveResponse,
  SmarTrackRuleType,
  SPCGoodDirection,
} from 'projects/cm-midas-api';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { messageHtml } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.messages';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import {
  DISPLAY_SYMBOL_MSG,
  DISPLAY_SYMBOL_PATTERN,
  indicatorTypeLabel,
  MANUAL_NOTES_MAX,
  ManualIndicatorDraft,
  ManualIndicatorErrors,
} from 'src/cm-model/indicator-definition';
import { IndicatorHeaderChecks, patternValidator } from '../indicator-header-checks';
import { ManualIndicatorDialogComponent } from '../manual-indicator-dialog/manual-indicator-dialog.component';

/**
 * Indicator Definition (STDF) — Manual Entry, as a modal over the landing pill (no pill of its own).
 *
 * Owns the Manual Indicator's form, header checks ({@link IndicatorHeaderChecks}), restrictions and the
 * `SmarTrackDefnSet` save handshake; {@link ManualIndicatorDialogComponent} draws it. The host renders this
 * while the modal is open and removes it on {@link closed}.
 *
 * - **Save** with a blank or invalid field shows the inline errors and focuses the first; on success it
 *   emits `closed(true)`.
 * - **Cancel** / X / backdrop asks about unsaved changes, as `ModuleComponent.cancelForm` does.
 * - **Code**: allocated on open, released on every abandon ({@link discard}); a modal left open when its
 *   pill is switched away from keeps its code inside the {@link snapshot} the host stores.
 */
@Component({
  selector: 'cm-manual-indicator-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manual-indicator-modal.component.html',
  imports: [ManualIndicatorDialogComponent],
  providers: [CMValidators],
})
export class ManualIndicatorModalComponent implements OnInit {
  readonly functionCode = input<MidasFunctions>(MidasFunctions.STDF);
  /** A draft the host stored when its pill was switched away from; restored instead of a fresh open. */
  readonly draft = input<ManualIndicatorDraft | null>(null);
  /** `true` once the indicator is saved; `false` when abandoned. */
  readonly closed = output<boolean>();

  protected readonly title = `New ${indicatorTypeLabel(SmarTrackRuleType.ManualIndicator)} Indicator`;
  protected readonly typeLabel = indicatorTypeLabel(SmarTrackRuleType.ManualIndicator);
  /** The Indicator Definition help topic, as the other indicator types open it. */
  protected readonly helpKey = 'SmarTrackReporting_IndicatorRuleDefn';
  /** This modal only creates (OID 0), so Delete is shown disabled — as the other types do on create. */
  protected readonly canDelete = false;
  protected readonly restrictions = signal<SmarTrackRulesIndicatorRestrictions[]>([]);
  protected readonly displayWhere = signal<SmarTrackDisplayWhere>(SmarTrackDisplayWhere.After);
  protected readonly saving = signal(false);
  /** Focus trigger for the dialog's `[(appSelectFirstInvalid)]`. */
  protected readonly focusInvalid = signal(false);

  private readonly fb = inject(UntypedFormBuilder);
  private readonly cv = inject(CMValidators);
  private readonly indicatorService = inject(IndicatorDefinitionService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly helpService = inject(HelpService);

  protected readonly checks = new IndicatorHeaderChecks({
    header: () => this.headerForm,
    oid: () => 0,
    indicatorService: this.indicatorService,
    dictionaryService: inject(DictionaryService),
    askYesNo: (message) => this.askYesNo(message),
    changed: () => this.cd.markForCheck(),
  });

  protected readonly form: UntypedFormGroup = this.fb.group({
    Header: this.checks.buildHeader(this.fb, this.cv),
    Body: this.fb.group({
      DisplaySymbol: ['', [Validators.maxLength(5), patternValidator(DISPLAY_SYMBOL_PATTERN, DISPLAY_SYMBOL_MSG)]],
      DisplaySymbolWhere: [SmarTrackDisplayWhere.After],
      // Not persisted: `SmarTrackRules` has no notes member yet.
      Notes: ['', [Validators.maxLength(MANUAL_NOTES_MAX), this.cv.noInvalidCacheCharacters()]],
    }),
  });

  /** Errors show once a field is touched or Save has been attempted. */
  private submitted = false;
  private lastErrors: ManualIndicatorErrors = {};
  /** Once saved or discarded the code is settled; teardown must not touch it again. */
  private finished = false;
  /** The message box currently open, so a pill switch does not leave it over another pill. */
  private messageRef: BsModalRef | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      // A logout tears the landing down with nothing coming back for the code. A pill merely switched
      // away from keeps it: the host has stored it in the draft.
      if (!this.finished && !this.authenticationService.isUserLoggedIn()) {
        this.checks.releaseAutoCode();
      }
      this.checks.dispose();
      this.messageRef?.hide();
    });
  }

  ngOnInit(): void {
    const draft = this.draft();
    if (!draft) {
      this.checks.allocateAutoCode();
      return;
    }
    this.form.patchValue(draft.formValue ?? {}, { emitEvent: false });
    this.restrictions.set([...(draft.restrictions ?? [])]);
    this.displayWhere.set(draft.displayWhere ?? SmarTrackDisplayWhere.After);
    this.checks.restore(draft);
    this.submitted = draft.submitted === true;
    if (draft.dirty) {
      this.form.markAsDirty();
    }
    this.form.updateValueAndValidity({ emitEvent: false });
    // The pill was switched away from before the code allocation came back: ask again.
    if (!`${this.control('Header.Code')?.value ?? ''}`.trim() && !this.checks.pendingAutoCode) {
      this.checks.allocateAutoCode();
    }
  }

  private get headerForm(): UntypedFormGroup {
    return this.form?.get('Header') as UntypedFormGroup;
  }

  private control(path: string): AbstractControl {
    return this.form.get(path);
  }

  /** What the host stores while its pill is in the background. */
  snapshot(): ManualIndicatorDraft {
    return {
      ...this.checks.snapshot(),
      formValue: this.form.getRawValue() as Record<string, unknown>,
      restrictions: this.restrictions(),
      displayWhere: this.displayWhere(),
      submitted: this.submitted,
      dirty: this.form.dirty,
    };
  }

  /** Abandons the entry: the allocated code goes back, and the host is told. */
  discard(): void {
    this.finished = true;
    this.checks.releaseAutoCode();
    this.closed.emit(false);
  }

  // ---------------------------------------------------------------------------
  // Header checks and dialog events
  // ---------------------------------------------------------------------------

  protected onNameBlur(): void {
    this.runCheck(this.checks.checkName());
  }

  protected onCodeBlur(): void {
    this.runCheck(this.checks.checkCode());
  }

  protected onTitleBlur(): void {
    this.runCheck(this.checks.checkTitle());
  }

  private runCheck(check: Observable<boolean>): void {
    check.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cd.markForCheck());
  }

  protected onHelp(): void {
    this.helpService.loadHelpDocument(this.helpKey);
  }

  protected onDisplayWhereChange(value: SmarTrackDisplayWhere): void {
    this.displayWhere.set(value);
    this.control('Body.DisplaySymbolWhere').setValue(value);
    this.form.markAsDirty();
  }

  /** A picked restriction joins the list (no duplicates). */
  protected onRestrictionAdded(term: DictTerm): void {
    if ((term?.OID ?? 0) <= 0 || this.restrictions().some((r) => r?.IndicatorRestrictions?.OID === term.OID)) {
      return;
    }
    this.restrictions.update((rows) => [...rows, { IndicatorRestrictions: { OID: term.OID, Name: term.Name ?? '' } }]);
    this.form.markAsDirty();
  }

  protected onRestrictionRemoved(oid: number): void {
    this.restrictions.update((rows) => rows.filter((r) => r?.IndicatorRestrictions?.OID !== oid));
    this.form.markAsDirty();
  }

  /** The same object is returned while nothing changed, so the dialog's binding stays stable. */
  protected errors(): ManualIndicatorErrors {
    const next: ManualIndicatorErrors = {
      name: this.fieldError('Header.Name', 'Indicator name'),
      code: this.fieldError('Header.Code', 'Code'),
      title: this.fieldError('Header.Title', 'Indicator title'),
      displaySymbol: this.fieldError('Body.DisplaySymbol', 'Symbol'),
      notes: this.fieldError('Body.Notes', 'Notes'),
    };
    const prev = this.lastErrors;
    const same = (Object.keys(next) as (keyof ManualIndicatorErrors)[]).every((key) => prev[key] === next[key]);
    if (!same) {
      this.lastErrors = next;
    }
    return this.lastErrors;
  }

  private fieldError(path: string, label: string): string {
    const control = this.control(path);
    if (!control || control.valid || control.disabled) {
      return '';
    }
    return control.touched || this.submitted ? `${Utilities.validationError(control, label, true) || ''}` : '';
  }

  // ---------------------------------------------------------------------------
  // Cancel
  // ---------------------------------------------------------------------------

  protected onCancel(): void {
    this.confirmClose().subscribe();
  }

  /**
   * Cancel, X, a backdrop click — and the host's pill X. Unsaved changes get the standard three-way prompt
   * (`ModuleComponent.cancelForm`). Emits `true` when the modal was discarded; `false` when it stays open,
   * including Save Changes, which closes it through {@link closed} only once the save succeeds.
   */
  confirmClose(): Observable<boolean> {
    if (this.saving()) {
      return of(false);
    }
    if (!this.form.dirty) {
      this.discard();
      return of(true);
    }
    return this.ask(
      'Unsaved Changes',
      'Would you like to save your changes before closing this page?',
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
        {
          text: 'Discard Changes',
          value: 'Discard',
          buttonType: MessageButtonType.secondary,
          action: MessageAction.save,
        },
        { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      true
    ).pipe(
      map((value) => {
        if (value === 'Discard') {
          this.discard();
          return true;
        }
        if (value === 'Save') {
          this.onSave();
        }
        return false;
      })
    );
  }

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  protected onSave(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.submitted = true;
    this.form.markAllAsTouched();
    this.checks
      .checkAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((headerOk) => {
        this.form.updateValueAndValidity();
        if (!headerOk || this.form.invalid) {
          this.saving.set(false);
          // The inline errors (shown once submitted) say what is missing; focus goes to the first one.
          this.focusInvalid.set(true);
          this.cd.markForCheck();
          return;
        }
        this.persist(false);
      });
  }

  /** `SmarTrackDefnSet` handshake: CannotBeProcessed stops, NeedsConfirmation re-posts on OK. */
  private persist(confirmed: boolean): void {
    this.saving.set(true);
    const payload = this.buildPayload();
    this.indicatorService
      .indicatorDefnSet(payload, confirmed)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result: SmarTrackRulesSaveResponse) => {
          this.saving.set(false);
          this.cd.markForCheck();
          if (result?.CannotBeProcessed) {
            if (result.ConfirmationMessage) {
              this.showOk(result.ConfirmationMessage);
            }
            return;
          }
          if (result?.NeedsConfirmation) {
            if (!result.ConfirmationMessage) {
              this.persist(true);
              return;
            }
            this.askOkCancel(result.ConfirmationMessage).subscribe((ok) => ok && this.persist(true));
            return;
          }
          if (!(result?.OID > 0)) {
            this.toastService.genericToast(
              'Changes could not be saved',
              'The server refused the save. Your changes are still on the form — try again.',
              'error'
            );
            return;
          }
          this.afterSave(result.OID, payload);
        },
        error: () => {
          this.saving.set(false);
          this.cd.markForCheck();
          this.toastService.genericToast(
            'Changes could not be saved',
            'Your changes are still on the form — try again.',
            'error'
          );
        },
      });
  }

  /** Manual Indicators are never processed (Scenario 65), so there is no "Process now?" prompt. */
  private afterSave(oid: number, payload: SmarTrackRules): void {
    this.finished = true;
    this.checks.commitAutoCode();
    this.logCreate(oid, payload);
    this.toastService.successToast();
    this.closed.emit(true);
  }

  /**
   * Scenario 98: the CREATE audit row. The modal has no page-level Access entry to close, so the row is
   * posted as its own entry log — the shape `ModuleComponent.accessLogAdd(..., postAsNewEntry)` sends.
   */
  private logCreate(oid: number, payload: SmarTrackRules): void {
    const log = this.accessLogService.setAccessLogAction(AccessLogAction.Create, 0, GetDefaultAccessLog());
    log.EntryLog = true;
    log.DataSaved = true;
    log.OID = oid;
    log.EncounterOID = oid;
    log.PatientOID = 0;
    log.FunctionCode = this.functionCode();
    log.FocusName = payload.Name;
    log.Application = AccessLogApplication.Web;
    // Fire-and-forget, outside takeUntilDestroyed: the host removes this component straight after.
    this.accessLogService.addAuditLog(log).subscribe({ error: (err) => console.error('Error adding audit log', err) });
  }

  /** The Manual Indicator's `SmarTrackRules`, as the editor writes one (legacy `UpdateData`). */
  private buildPayload(): SmarTrackRules {
    const header = this.headerForm.getRawValue() as Record<string, unknown>;
    const body = (this.form.get('Body') as UntypedFormGroup).getRawValue() as Record<string, unknown>;
    const payload: SmarTrackRules = {
      OID: 0,
      LockID: 0,
      LockMessage: '',
      TypeOfRule: SmarTrackRuleType.ManualIndicator,
      Name: `${header.Name ?? ''}`.trim(),
      Code: `${header.Code ?? ''}`.trim(),
      IndicatorIdentifier: `${header.Title ?? ''}`,
      IndicatorRestrictions: this.restrictions()
        .filter((r) => (r?.IndicatorRestrictions?.OID ?? 0) > 0)
        .map((r) => ({
          IndicatorRestrictions: {
            OID: r.IndicatorRestrictions.OID,
            Name: r.IndicatorRestrictions.Name ?? '',
            Code: r.IndicatorRestrictions.Code ?? '',
          },
        })),
      // D-17: SPC is out of scope — the values legacy writes for an untouched record.
      ChartType: null,
      TargetDirection: SPCGoodDirection.Neutral,
      SumVariable: null,
      DaysAtRiskVariable: null,
      ReferenceDateVar: null,
      ReferenceProviderVar: null,
      CrosstabulateVariable: null,
      DefaultFunction: null,
      QualifyingConditions: [],
    };
    const symbol = `${body.DisplaySymbol ?? ''}`.trim();
    payload.DisplaySymbol = symbol;
    if (symbol) {
      payload.DisplaySymbolWhere = this.displayWhere();
    }
    // Legacy never writes Active for a Manual indicator.
    return payload;
  }

  // ---------------------------------------------------------------------------
  // Messages
  // ---------------------------------------------------------------------------

  private showOk(message: string): void {
    this.ask('Indicator Definition', message, [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]).subscribe();
  }

  /** Yes/No with No as the default (legacy `MessageBoxDefaultButton.Button2`). */
  private askYesNo(message: string): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      this.ask('Midas', message, [
        { text: 'Yes', value: 'yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
        { text: 'No', value: 'no', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]).subscribe((value) => {
        subscriber.next(value === 'yes');
        subscriber.complete();
      });
    });
  }

  private askOkCancel(message: string): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      this.ask('Indicator Definition', message, [
        // Legacy `MessageBoxDefaultButton.Button2`: Cancel is the default button.
        { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.primary, action: MessageAction.close },
        { text: 'OK', value: 'ok', buttonType: MessageButtonType.secondary, action: MessageAction.save },
      ]).subscribe((value) => {
        subscriber.next(value === 'ok');
        subscriber.complete();
      });
    });
  }

  /** Shows a message and emits the pressed button's value when it closes. */
  private ask(
    title: string,
    message: string,
    buttons: ModalResponseButton[],
    ignoreBackdropClick = false
  ): Observable<string> {
    const options = Utilities.getModalOptions<MessageComponent>(
      { title, message: messageHtml(message), icon: MessageIcon.warning, responseButtons: buttons },
      'message-dialog'
    );
    options.ignoreBackdropClick = ignoreBackdropClick;
    const ref = this.modalService.show(MessageComponent, options);
    this.messageRef = ref;
    return new Observable<string>((subscriber) => {
      const sub = ref.onHidden.pipe(take(1)).subscribe(() => {
        if (this.messageRef === ref) {
          this.messageRef = null;
        }
        subscriber.next(`${(ref.content as { value?: string })?.value ?? ''}`);
        subscriber.complete();
      });
      return () => sub.unsubscribe();
    });
  }
}
