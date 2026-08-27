import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BaseField, DictDefn, DictMaint, Dictionary, DictTerm } from 'projects/cm-midas-api';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SubSink } from 'subsink';
import {
  CODE_FIELD_INDEX,
  CODE_KEY,
  CODE_MARKER_DICTIONARY,
  DESCRIPTION_FIELD_INDEX,
  DESCRIPTION_KEY,
  DYNAMIC_FIELD_START_INDEX,
  DictMaintRenderField,
  INACTIVE_MARKER,
  applyValueToField,
  buildRenderFields,
  buildTermForm,
} from '../dictionary-maintenance.model';
import { DynamicPanelComponent } from '../dynamic-panel/dynamic-panel.component';

/**
 * Screen C — add/edit one dictionary term (legacy DictMaintenance.vb state 3).
 *
 * The fixed Description/Code pair plus the server-built dynamic panel, the Deactivate/Activate
 * toggle, the two duplicate checks and the save. It owns the value round trip: every control's value
 * is written back onto `DictMaint.Fields[index]` before the save, because the payload is built from
 * `Fields` and not from the form — a value that only ever reached the form saves as blank.
 *
 * The parent owns navigation, the pill and the record lock; this component only reports `saved` and
 * `cancelled`.
 */
@Component({
  selector: 'cm-dict-maint-term-edit',
  templateUrl: './term-edit.component.html',
  styleUrls: ['./term-edit.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, DynamicPanelComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
})
export class TermEditComponent implements OnChanges, OnDestroy {
  /** The dictionary being maintained. Carries FilemanNum, MaximumCodeLength and DictNum. */
  @Input() dictDefn: DictDefn;

  /** The DictMaintGet payload for this term — `Fields`, `LockID`, `LockMessage`, `ReadOnly`, `OID`. */
  @Input() payload: DictMaint;

  /** Adding rather than editing. Only affects the header and which OID the duplicate checks exclude. */
  @Input() isNew: boolean = false;

  /**
   * The dictionary keeps dated versions of its terms. The versioned path (Versions_514,
   * DictionaryIsVersionedDuplicate, ValidateStartDate/ValidateVersion) is **not implemented**, so this
   * flag exists to refuse the save loudly rather than to save a term through the wrong contract.
   */
  @Input() isVersioned: boolean = false;

  /** Emits the saved term's OID. */
  @Output() saved: EventEmitter<number> = new EventEmitter<number>();

  /** Emits when the user leaves without saving. The parent releases the lock. */
  @Output() cancelled: EventEmitter<void> = new EventEmitter<void>();

  /** Help lives on the shell's tools bar, so the parent owns the HelpService call. */
  @Output() helpRequested: EventEmitter<void> = new EventEmitter<void>();

  public theForm: UntypedFormGroup;
  public renderFields: DictMaintRenderField[] = [];

  /** Set once the user has attempted a save, so errors surface only after that (CF-001). */
  public submittedInvalid: boolean = false;

  /** Read-only for the whole screen: payload.ReadOnly, or lock contention (CF-024). */
  public isInquiry: boolean = false;

  /** Lock contention text. Legacy shows it unconditionally when it is non-empty. */
  public lockMessage: string = '';

  /** Fields[0].ReadOnly makes Description **and** Code read-only and disables Deactivate. */
  public fixedFieldsReadOnly: boolean = false;

  /** Field types with no renderer. Present ⇒ the save is refused rather than silently blanking them. */
  public unsupportedFields: DictMaintRenderField[] = [];

  /** Save in flight — disables the footer so a double click cannot post the term twice. */
  public isSaving: boolean = false;

  /** Secured state per comment field index, and the 'ESCM' override (CF-006). */
  public secureFields: Record<number, boolean> = {};
  public commentOverride: boolean = false;

  /** The reserved auto-assigned code (legacy `msAutoNo`), or '' when nothing is reserved. */
  private autoAssignedCode: string = '';

  /** Legacy `txtCode.Tag` — the last accepted code, reverted to when a duplicate is rejected. */
  private lastAcceptedCode: string = '';

  /** Legacy `mDictTerm.Name` — the last accepted description, reverted to on a declined name warning. */
  private lastAcceptedDescription: string = '';

  private subSink = new SubSink();

  constructor(
    private dictionaryService: DictionaryService,
    private coreService: CoreService,
    private authenticationService: AuthenticationService,
    private toastService: ToastNotificationService,
    private modalService: BsModalService,
    private validators: CMValidators
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.payload || changes.dictDefn) {
      this.buildScreen();
    }
  }

  ngOnDestroy(): void {
    // Legacy FormClose cancels an outstanding reservation unconditionally.
    this.releaseReservedCode();
    this.subSink.unsubscribe();
  }

  public get codeControl(): UntypedFormControl {
    return this.theForm?.get(CODE_KEY) as UntypedFormControl;
  }

  public get descriptionControl(): UntypedFormControl {
    return this.theForm?.get(DESCRIPTION_KEY) as UntypedFormControl;
  }

  /** The dictionary's own maximum code length — runtime data, never a constant. */
  public get maximumCodeLength(): number {
    return this.dictDefn?.MaximumCodeLength ?? 0;
  }

  public get dictionaryName(): string {
    return this.dictDefn?.Name ?? this.payload?.DictionaryName ?? '';
  }

  /**
   * Legacy treats a term as deactivated when the description contains '@' *anywhere*, not only at the
   * end (`InStr(sDesc, "@") > 0`), and the marker stays visible in the field. Both are kept.
   */
  public get isInactive(): boolean {
    return String(this.descriptionControl?.value ?? '').includes(INACTIVE_MARKER);
  }

  public get deactivateLabel(): string {
    return this.isInactive ? 'Activate' : 'Deactivate';
  }

  /** Legacy disables Deactivate when the form is read-only or Fields[0] came back read-only. */
  public get deactivateDisabled(): boolean {
    return this.isInquiry || this.fixedFieldsReadOnly;
  }

  public validationError(control: UntypedFormControl, label: string): string | boolean {
    return Utilities.validationError(control, label, this.submittedInvalid);
  }

  /**
   * Description blur — legacy `txtDescription_Validating`.
   *
   * Two things happen here, in order: the **soft** duplicate-name warning (Yes/No, defaulting to No,
   * reverting the field on No), and then the auto-code reservation when a description has been typed
   * and the Code field is still empty.
   */
  public onDescriptionBlur(): void {
    const description = (this.descriptionControl?.value ?? '') as string;

    if (description === this.lastAcceptedDescription || description.trim() === '') {
      this.lastAcceptedDescription = description;
      this.reserveCodeIfNeeded();
      return;
    }

    this.subSink.sink = this.dictionaryService
      .checkDuplicateName(this.dictionary, this.currentOID, description, this.fileManNo)
      .pipe(
        switchMap((duplicate) => {
          if (!duplicate) {
            return of(true);
          }

          // Legacy: "A term already exists with this name." + blank line + "Proceed?", default No.
          return this.confirm('Duplicate name', 'A term already exists with this name.<br><br>Proceed?', 'Yes', 'No');
        }),
        catchError((error) => {
          console.log(error);
          // A failed check must not silently pass as "no duplicate": legacy blocks on the server answer.
          this.toastService.ErrorToast('Unable to check for a duplicate name', 'Try again before saving');
          return of(false);
        })
      )
      .subscribe((proceed) => {
        if (!proceed) {
          this.descriptionControl?.setValue(this.lastAcceptedDescription);
          return;
        }

        this.lastAcceptedDescription = description;
        this.reserveCodeIfNeeded();
      });
  }

  /**
   * Code blur — legacy `txtCode_Validating`.
   *
   * The **hard** duplicate check: a hit blocks and reverts to the last accepted code. A code typed
   * over a reserved auto-assigned one also releases that reservation.
   */
  public onCodeBlur(): void {
    const code = (this.codeControl?.value ?? '') as string;

    if (this.autoAssignedCode && this.autoAssignedCode !== code) {
      this.releaseReservedCode();
    }

    if (this.isVersioned) {
      // DictionaryIsVersionedDuplicate is the versioned equivalent and is not implemented; the save
      // refuses outright, so no half-checked code is accepted here either.
      this.lastAcceptedCode = code;
      return;
    }

    if (code === '' || code === this.autoAssignedCode || code === this.lastAcceptedCode) {
      this.lastAcceptedCode = code;
      return;
    }

    this.subSink.sink = this.dictionaryService
      .checkDuplicateCode(this.dictionary, this.currentOID, code, this.fileManNo)
      .subscribe({
        next: (owner) => {
          if (owner) {
            this.showMessage('Duplicate code', `This code is already assigned to ${owner}.`);
            this.codeControl?.setValue(this.lastAcceptedCode);
            return;
          }

          this.lastAcceptedCode = code;
        },
        error: (error) => {
          console.log(error);
          this.toastService.ErrorToast('Unable to check for a duplicate code', 'Try again before saving');
          this.codeControl?.setValue(this.lastAcceptedCode);
        },
      });
  }

  /**
   * Deactivate / Activate — legacy `btnDeactivate_Click`.
   *
   * Active/inactive is a **string encoding**, not a flag: '@' is appended to the description, and
   * *prefixed* to the code for CredIndividualPriv_126. Nothing is saved here; the toggle only edits
   * the two fields and dirties the form, exactly as legacy does.
   */
  public toggleActivation(): void {
    let description = (this.descriptionControl?.value ?? '') as string;
    let code = (this.codeControl?.value ?? '') as string;

    if (description === '') {
      this.showMessage('Midas', 'Cannot activate or deactivate if the description is blank.');
      return;
    }

    if (code === '') {
      this.showMessage('Midas', 'Cannot activate or deactivate if the code is blank');
      return;
    }

    if (description.includes(INACTIVE_MARKER)) {
      // Activate: legacy strips every '@' from both fields.
      description = description.split(INACTIVE_MARKER).join('');
      code = code.split(INACTIVE_MARKER).join('');
    } else {
      description = `${description}${INACTIVE_MARKER}`;
      if (this.dictionary === CODE_MARKER_DICTIONARY) {
        code = `${INACTIVE_MARKER}${code}`;
      }
    }

    this.descriptionControl?.setValue(description);
    this.codeControl?.setValue(code);
    this.theForm?.markAsDirty();

    // Legacy also resets both trackers, so the new text is not re-checked as a user edit.
    this.lastAcceptedDescription = description;
    this.lastAcceptedCode = code;
  }

  /** Save term — legacy `FormDataSave`, plus the gates legacy runs before it. */
  public save(): void {
    this.submittedInvalid = true;
    this.theForm?.markAllAsTouched();

    if (this.theForm?.invalid) {
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }

    if (this.unsupportedFields.length) {
      const labels = this.unsupportedFields.map((renderField) => renderField.field?.Label || `field ${renderField.index}`);
      this.toastService.ErrorToast(
        'This term cannot be saved from here',
        `Unsupported field type on: ${labels.join(', ')}`
      );
      return;
    }

    if (this.isVersioned) {
      this.toastService.ErrorToast(
        'Versioned dictionaries are not supported yet',
        'Maintain this dictionary in the desktop application'
      );
      return;
    }

    this.subSink.sink = this.employeeStatusGate()
      .pipe(
        switchMap((proceed) => {
          if (!proceed) {
            return of(null as number);
          }

          this.isSaving = true;
          return this.dictionaryService.saveDictionaryEntry(this.buildSavePayload(), this.fileManNo);
        })
      )
      .subscribe({
        next: (oid) => {
          this.isSaving = false;
          if (oid === null) {
            return;
          }

          // Legacy clears the reservation after a successful save — the term owns the code now.
          this.releaseReservedCode();
          this.toastService.successToast();
          this.theForm?.markAsPristine();
          this.saved.emit(oid ?? this.payload?.OID ?? 0);
        },
        error: (error) => {
          this.isSaving = false;
          console.log(error);
          this.toastService.ErrorToast('Unable to save the term');
        },
      });
  }

  public cancel(): void {
    this.releaseReservedCode();
    this.cancelled.emit();
  }

  /** The Dictionary this screen maintains. DictDefn wins; the payload is the fallback. */
  private get dictionary(): Dictionary {
    return this.dictDefn?.DictNum ?? this.payload?.DictionaryNumber;
  }

  /**
   * FMNo is `DictDefn.FilemanNum` **only** when the dictionary is not in the enum, otherwise 0
   * (CF-027). Sending the Fileman number for an enumerated dictionary writes to the wrong file.
   */
  private get fileManNo(): number {
    return this.dictDefn?.DictNum === Dictionary.NotDefinedInEnum ? (this.dictDefn?.FilemanNum ?? 0) : 0;
  }

  /** The OID the duplicate checks must exclude — 0 while adding, so nothing collides with itself. */
  private get currentOID(): number {
    return this.isNew ? 0 : (this.payload?.OID ?? 0);
  }

  /** buildScreen turns the payload into the form. Runs whenever the payload changes. */
  private buildScreen(): void {
    const fields = this.payload?.Fields;

    this.submittedInvalid = false;
    this.lockMessage = this.payload?.LockMessage ?? '';
    // Legacy HandleLockInfo: a non-empty message means someone else holds the record, and the form
    // becomes Inquiry. LockID is only for the release, so it is not a read-only signal (CF-024).
    this.isInquiry = !!this.payload?.ReadOnly || !!this.lockMessage;

    if (!fields || fields.length < DYNAMIC_FIELD_START_INDEX) {
      this.renderFields = [];
      this.unsupportedFields = [];
      this.theForm = null;
      return;
    }

    this.fixedFieldsReadOnly = !!fields[CODE_FIELD_INDEX]?.ReadOnly;
    this.renderFields = buildRenderFields(fields);

    // The per-dictionary cascades mutate Mandatory/ReadOnly/Values/options, so they must run *before*
    // the form is built — a validator added afterwards would not be in the initial validity state.
    this.subSink.sink = this.applyCascades().subscribe(() => this.finishBuild(fields));
  }

  private finishBuild(fields: BaseField[]): void {
    this.unsupportedFields = this.renderFields.filter((renderField) => renderField.kind === 'unsupported');

    const code = (fields[CODE_FIELD_INDEX]?.Values?.[0]?.Name ?? '') as string;
    const description = (fields[DESCRIPTION_FIELD_INDEX]?.Values?.[0]?.Name ?? '') as string;

    this.theForm = buildTermForm(this.renderFields, description, code, this.maximumCodeLength, this.validators);
    this.lastAcceptedCode = code;
    this.lastAcceptedDescription = description;
    this.autoAssignedCode = '';

    // Read-only is applied **after** the controls exist, or the new controls come back enabled (CF-014).
    if (this.isInquiry) {
      this.theForm.disable({ emitEvent: false });
    } else if (this.fixedFieldsReadOnly) {
      this.codeControl?.disable({ emitEvent: false });
      this.descriptionControl?.disable({ emitEvent: false });
    }

    this.loadSecureCommentFlags();

    if (this.lockMessage) {
      // Legacy appends this line itself in HandleLockContention.
      this.showMessage('Midas', `${this.lockMessage}<br>Function will be converted to Inquiry mode.`);
    }
  }

  /**
   * applyCascades reproduces the per-dictionary conditionals in legacy `LoadFields`. Dynamic index i
   * is `Fields[i + 2]`, which is `renderFields[i]` here.
   *
   * Two of them read a site parameter, so this returns an Observable even though most branches are
   * synchronous.
   *
   * Not carried over, deliberately:
   *  - `CredCommitteeDept_66`'s group box around dynamic fields 2..5 — presentation only, and the
   *    panel has no grouping primitive; the fields still render, in order.
   *  - `Employees_7`'s `FieldTypeConstants.NameAllowUNKNOWN` description format check — the target
   *    CMValidators has no name-format validator, so inventing one would add a rule legacy users
   *    never see on any other screen. The save-time status cross-check *is* implemented.
   *  - `Versions_514` — the whole versioned path; `isVersioned` refuses the save instead.
   */
  private applyCascades(): Observable<void> {
    switch (this.dictionary) {
      case Dictionary.Facility501:
        this.applyFacilityCascade();
        return of(null);

      case Dictionary.Payer31:
        return this.coreService.getSiteParameter('DE ENTER PAYOR FACILITY?').pipe(
          map((parameter) => {
            if (parameter !== 'Y') {
              this.setFieldReadOnly(0);
            }
            return null as void;
          })
        );

      case Dictionary.HCMStatusCause123:
        return this.coreService.getSiteParameter('MCAP?').pipe(
          map((parameter) => {
            if (parameter !== 'Y') {
              this.setFieldReadOnly(0);
              this.setFieldReadOnly(1);
            }
            return null as void;
          })
        );

      case Dictionary.HCMTypeOfDays170:
        return this.coreService.getSiteParameter('MCAP?').pipe(
          map((parameter) => {
            if (parameter !== 'Y') {
              this.setFieldReadOnly(1);
            }
            return null as void;
          })
        );

      case Dictionary.URLs701:
        this.setFieldMandatory(0);
        // Legacy removes the '<blank>' entry from dynamic field 1's combo.
        if (this.renderFields[1]) {
          this.renderFields[1].options = this.renderFields[1].options.filter((option) => option.text !== '<blank>');
        }
        return of(null);

      default:
        return of(null);
    }
  }

  /** Facility_501's three chained rules, from legacy `LoadFields`. */
  private applyFacilityCascade(): void {
    if (this.valueOf(0) === 'Y') {
      // "Health Plan?" = Y makes both auth-interface fields mandatory.
      this.setFieldMandatory(1);
      this.setFieldMandatory(2);
    }

    if (this.valueOf(1) === 'Y' || this.valueOf(2) === 'Y') {
      this.setFieldMandatory(3);
    }

    if (this.valueOf(13) === 'Y') {
      // "Block DX in all functions" = Y clears "Functions To Block" and locks it.
      const target = this.renderFields[14];
      if (target?.field) {
        target.field.Values = [];
        target.field.ReadOnly = true;
      }
    }
  }

  /** valueOf reads a dynamic field's current string value by dynamic index. */
  private valueOf(dynamicIndex: number): string {
    return this.renderFields[dynamicIndex]?.field?.Values?.[0]?.Name ?? '';
  }

  private setFieldMandatory(dynamicIndex: number): void {
    const field = this.renderFields[dynamicIndex]?.field;
    if (field) {
      field.Mandatory = true;
    }
  }

  private setFieldReadOnly(dynamicIndex: number): void {
    const field = this.renderFields[dynamicIndex]?.field;
    if (field) {
      field.ReadOnly = true;
    }
  }

  /**
   * loadSecureCommentFlags resolves the secured state of each comment field.
   *
   * The id is *derived* — `<SQLTableOrView>.<SQLColumn>` uppercased — and a field that cannot produce
   * one is treated as secured, because a wrong id answers `Secured: false` indistinguishably from
   * "not configured" and the answer is cached for the session (CF-006).
   */
  private loadSecureCommentFlags(): void {
    const commentFields = this.renderFields.filter((renderField) => renderField.kind === 'comment');
    if (!commentFields.length) {
      this.secureFields = {};
      return;
    }

    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    const flags: Record<number, boolean> = {};
    const lookups = commentFields.map((renderField) => {
      const table = renderField.field?.SQLTableOrView ?? '';
      const column = renderField.field?.SQLColumn ?? '';

      if (!table || !column) {
        flags[renderField.index] = true;
        return of(null);
      }

      return this.coreService.getSecureComment(`${table}.${column}`.toUpperCase()).pipe(
        map((info) => {
          flags[renderField.index] = !!info?.Secured;
          return null as void;
        }),
        catchError((error) => {
          console.log(error);
          flags[renderField.index] = true;
          return of(null);
        })
      );
    });

    this.subSink.sink = forkJoin(lookups).subscribe(() => {
      this.secureFields = flags;
    });
  }

  /**
   * employeeStatusGate is the Employees_7 save-time cross-check (legacy `FormDataSave`, dict-131):
   * an active status with a Termination Date, or an inactive status without one, needs confirmation.
   */
  private employeeStatusGate(): Observable<boolean> {
    if (this.dictionary !== Dictionary.Employees7) {
      return of(true);
    }

    const statusField = this.findFieldByLabel('Status');
    const terminationField = this.findFieldByLabel('Termination Date');
    const statusOID = statusField?.field?.Values?.[0]?.OID ?? 0;
    const terminationDateValued = (terminationField ? this.controlValue(terminationField) : '') !== '';

    if (!statusOID) {
      return of(true);
    }

    return this.dictionaryService.getEmployeeStatusActiveFlag(statusOID).pipe(
      switchMap((activeFlag) => {
        if (activeFlag === 'Y' && terminationDateValued) {
          return this.confirm(
            'Midas',
            'The employee has a Termination Date entered but has a status indicating active employment.<br><br>Click OK to save anyway or click Cancel to edit the employee record.',
            'Ok',
            'Cancel'
          );
        }

        if (activeFlag === 'N' && !terminationDateValued) {
          return this.confirm(
            'Midas',
            'The employee does not have a Termination Date entered but has an inactive employment status.<br><br>Click OK to save anyway or click Cancel to edit the employee record.',
            'Ok',
            'Cancel'
          );
        }

        return of(true);
      }),
      catchError((error) => {
        console.log(error);
        // The gate is a warning, not a permission check: a failed read must not block a valid save.
        return of(true);
      })
    );
  }

  /** findFieldByLabel matches on the label with or without the trailing colon legacy appends. */
  private findFieldByLabel(label: string): DictMaintRenderField {
    const wanted = label.toUpperCase();

    return this.renderFields.find((renderField) => {
      const actual = (renderField.field?.Label ?? '').trim().toUpperCase();
      return actual === wanted || actual === `${wanted}:`;
    });
  }

  private controlValue(renderField: DictMaintRenderField): string {
    const value = this.theForm?.get(renderField.key)?.value;

    if (value === null || value === undefined) {
      return '';
    }

    if (typeof value === 'object') {
      return (value as DictTerm)?.Name ?? '';
    }

    return String(value);
  }

  /**
   * buildSavePayload mirrors legacy `FormDataSave`: a fresh BaseField carrying only the value for
   * Code and Description, then every dynamic field **in the order the server sent it**.
   */
  private buildSavePayload(): DictMaint {
    for (const renderField of this.renderFields) {
      if (renderField.hasControl) {
        applyValueToField(renderField, this.theForm?.get(renderField.key)?.value);
      }
    }

    const code = (this.codeControl?.value ?? '') as string;
    const description = (this.descriptionControl?.value ?? '') as string;

    return {
      ...this.payload,
      Fields: [
        { Values: [{ Name: code }] } as BaseField,
        { Values: [{ Name: description }] } as BaseField,
        ...this.renderFields.map((renderField) => renderField.field),
      ],
    };
  }

  /**
   * reserveCodeIfNeeded is legacy's auto-code path: a described term with an empty Code gets one
   * reserved from the server, and the same reservation is reused rather than reserving twice.
   */
  private reserveCodeIfNeeded(): void {
    const description = (this.descriptionControl?.value ?? '') as string;
    const code = (this.codeControl?.value ?? '') as string;

    if (description === '' || code !== '' || this.isInquiry || this.fixedFieldsReadOnly) {
      return;
    }

    if (this.autoAssignedCode) {
      this.codeControl?.setValue(this.autoAssignedCode);
      this.lastAcceptedCode = this.autoAssignedCode;
      return;
    }

    this.subSink.sink = this.dictionaryService.getAutoAssignCode(this.dictionary, this.fileManNo).subscribe({
      next: (assigned) => {
        this.autoAssignedCode = assigned ?? '';
        this.codeControl?.setValue(this.autoAssignedCode);
        this.lastAcceptedCode = this.autoAssignedCode;
      },
      error: (error) => {
        console.log(error);
        this.toastService.ErrorToast('Unable to assign a code', 'Enter one manually');
      },
    });
  }

  /**
   * releaseReservedCode hands an unused reservation back. Legacy does this on three separate paths —
   * a code typed over the reserved one, a successful save, and closing the form — and leaking a
   * reservation burns a code permanently, so all three are wired.
   */
  private releaseReservedCode(): void {
    if (!this.autoAssignedCode) {
      return;
    }

    const code = this.autoAssignedCode;
    this.autoAssignedCode = '';

    this.dictionaryService.cancelAutoAssignCode(this.dictionary, code, this.fileManNo).subscribe({
      error: (error) => console.log(error),
    });
  }

  /** confirm shows a two-button dialog and reports whether the confirming button was chosen. */
  private confirm(title: string, message: string, confirmText: string, cancelText: string): Observable<boolean> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: confirmText, value: confirmText, buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: cancelText, value: cancelText, buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<boolean>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();
        subscriber.next(ref?.content?.value === confirmText);
        subscriber.complete();
      });
    });
  }

  /** showMessage is the single-button acknowledgement legacy shows with MessageBox.Show(OK). */
  private showMessage(title: string, message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message,
        icon: MessageIcon.warning,
        responseButtons: [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      },
      'message-dialog'
    );

    this.modalService.show(MessageComponent, modalOptions);
  }
}
