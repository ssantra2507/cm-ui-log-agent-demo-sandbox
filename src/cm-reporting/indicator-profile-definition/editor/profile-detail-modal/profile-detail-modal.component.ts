import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import {
  AbstractControl,
  ReactiveFormsModule,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';

/** What the dialog hands back on Apply. */
export interface ProfileDetailResult {
  name: string;
  code: string;
  title: string;
  /** Code auto-assigned by this dialog and still in use — the editor takes over releasing it. */
  reservedCode?: string;
}

/**
 * **Profile detail** — Description / Code / Profile title (the live prototype's own re-edit dialog layout:
 * Code and Profile title share a row, and there is no Copy From here — that pick is the inline (unconfirmed)
 * header's own, one-time, pre-Confirm affordance; this modal is the post-Confirm re-edit path and does not
 * reoffer it). Opened with `BsModalService`; the result is read from `content.result` in `onHide`.
 *
 * - `Description` (`D-24` — legacy's own label): required, no IRIS-illegal characters (`D-30`), 50 max. A
 *   duplicate name is **warned, not blocked** — legacy's own words, Yes/No with Yes the default
 *   (`Utilities.NameCheckDuplicate`, `Utilities.vb:931-932`).
 * - `Code` is editable (corrected 2026-10-12 — `D-20`'s original "keep read-only" read only the designer default
 *   `ReadOnly = True` (`:93`) and missed `MaintenanceBaseForm.vb:470-479`/`:542-554`: the base class unconditionally
 *   makes it writable once a description exists, server-side `CodeAutoAssignCancel` already exists for exactly
 *   this edit-away-from-the-reservation case, and legacy's own comment calls repeated cancels harmless). Locked
 *   only while `isInquiry`.
 *   **AB#1783026** — Code also carries a true inline **blocking** duplicate check (`duplicateCodeValidator`),
 *   checked on blur against `IndicatorProfileDefnCodeCheckDuplicate`. This is a deliberate deviation from
 *   legacy: legacy's own `txtCode_Validating` has its duplicate-check body commented out
 *   (`MaintenanceBaseForm.vb:499-517`), and the only live legacy check is `FormDataSave`'s
 *   `Utilities.CodeCheckDuplicate` (`:233-251`) — fired at Save, surfaced as a stop-message popup that also
 *   restores the prior Code value, not an inline field error. Confirmed with the user as an explicit choice
 *   to implement the bug's literal ask (inline error + red border) over legacy fidelity for this one field.
 * - `Profile title`: 60 max (legacy `txtTitle.MaxLength`, `D-13`).
 */
@Component({
  selector: 'cm-ipd-profile-detail-modal',
  standalone: true,
  templateUrl: './profile-detail-modal.component.html',
  styleUrls: ['./profile-detail-modal.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ProfileDetailModalComponent implements OnInit, OnDestroy {
  // initialState
  public name = '';
  public code = '';
  public title = '';
  public profileOID = 0;
  public isInquiry = false;
  /** Description max length from the editor — 50, or an opened DataVision-origin profile's loaded name
   * length. Starts here but only ever ratchets DOWN while the dialog is open — see the `valueChanges`
   * subscription in `ngOnInit` (AB#1806448). */
  public nameMaxLength = 50;
  /** Set by the dialog on Apply; null when closed any other way. */
  public result: ProfileDetailResult | null = null;

  protected readonly duplicateWarning = signal(false);
  protected readonly checking = signal(false);
  /** Forces errors to show regardless of touched state — set only once Apply is actually clicked and fails. */
  protected submittedInvalid = false;
  /** AB#1783026: true once `onCodeBlur` finds the current `lastCheckedCode` already in use. Read by
   * `duplicateCodeValidator` — kept as its own signal rather than a bare boolean field so a result that
   * lands after the user has already typed past it doesn't need an explicit second trigger. */
  protected readonly codeDuplicateFound = signal(false);

  private readonly cv = new CMValidators();
  private readonly profileService = inject(IndicatorProfileDefnService);
  private readonly subSink = new SubSink();
  /** The name the duplicate warning was already accepted for, so Apply does not ask twice. */
  private acceptedDuplicateName = '';
  /** AB#1783026: the Code value `codeDuplicateFound` was computed for — the validator only reports the
   * error while the control's live value still matches this, so editing away from a flagged code clears
   * the error immediately rather than waiting for the next blur. */
  private lastCheckedCode = '';
  /** Code this dialog reserved on Description blur; released here unless handed back on Apply. */
  private reservedCode = '';

  protected readonly form = new UntypedFormGroup({
    Name: new UntypedFormControl('', [
      Validators.required,
      this.cv.noInvalidCacheCharacters(),
      Validators.maxLength(50),
    ]),
    Code: new UntypedFormControl('', [
      Validators.required,
      this.cv.noInvalidCacheCharacters(),
      Validators.maxLength(15),
      this.duplicateCodeValidator(),
    ]),
    ProfileTitle: new UntypedFormControl('', [this.cv.noInvalidCacheCharacters(), Validators.maxLength(60)]),
  });

  constructor(public modalRef: BsModalRef) {}

  ngOnInit(): void {
    // The editor decides the limit (MIDAS vs non-MIDAS on Open/Edit); required + illegal characters always apply.
    this.form.get('Name')?.setValidators([
      Validators.required,
      this.cv.noInvalidCacheCharacters(),
      Validators.maxLength(this.nameMaxLength || 50),
    ]);
    this.form.patchValue({ Name: this.name, Code: this.code, ProfileTitle: this.title }, { emitEvent: false });
    this.form.get('Name')?.updateValueAndValidity({ emitEvent: false });
    if (this.isInquiry) {
      this.form.disable({ emitEvent: false });
    }

    // AB#1806448: a DV-origin Name can open here longer than 50 (`nameMaxLength` passed in above the
    // DESCRIPTION_MAX_LENGTH floor). From this point the limit only ever ratchets DOWN, never back up —
    // deleting characters lowers the ceiling (and the live `[maxlength]` the template binds `cm-text` to)
    // to match, and once lowered the user can never retype past it, not even back to the original length.
    // A limit already at or below 50 never moves (floor), so this is a no-op for every ordinary profile.
    // `emitEvent: false` above means the initial patch doesn't trigger this — only the user's own typing does.
    this.subSink.sink = this.form.get('Name')?.valueChanges.subscribe((value) => {
      const ratchetedLimit = Math.max(50, `${value ?? ''}`.length);
      if (ratchetedLimit < this.nameMaxLength) {
        this.nameMaxLength = ratchetedLimit;
        this.form.get('Name')?.setValidators([
          Validators.required,
          this.cv.noInvalidCacheCharacters(),
          Validators.maxLength(ratchetedLimit),
        ]);
        this.form.get('Name')?.updateValueAndValidity({ emitEvent: false });
      }
    });
    // AB#1783026 follow-up: deliberately NOT seeding lastCheckedCode to the incoming Code here. This
    // modal is opened (openProfileDetail) with whatever Code the inline header currently holds —
    // which may *already* be a known duplicate the header's own check flagged. Seeding lastCheckedCode
    // to match it would make onCodeBlur's "already checked" fast path skip re-verifying it entirely —
    // both for display on open (the modal silently showed no error for an already-duplicate Code) and
    // for onApply's own explicit re-check (Apply would succeed without ever actually checking). Running
    // a fresh check here instead makes the modal's own inline error reflect the true, current status
    // immediately, independent of whatever the header separately did or didn't already verify.
    this.onCodeBlur();
  }

  ngOnDestroy(): void {
    // Esc / backdrop close skips close(); an unused reservation must still be handed back.
    this.releaseReservedCode(this.reservedCode);
    this.subSink.unsubscribe();
  }

  protected showError(name: string): boolean {
    return !!Utilities.hasError(this.form.get(name), this.submittedInvalid);
  }

  protected errorText(name: string, label: string): string {
    return `${Utilities.validationError(this.form.get(name), label, this.submittedInvalid) || ''}`;
  }

  protected codeEditable(): boolean {
    return !this.isInquiry;
  }

  /**
   * AB#1783026: Apply stays enabled regardless of field content — a deliberate deviation from the
   * disabled-until-filled button the UX prototype specifies
   * (`IndicatorProfileDefinitionEditorPage.tsx:1050`, `disabled={!detailDraft.name.trim()}`), confirmed
   * with the user as implementing this bug's literal ask instead. Clicking with an empty required field
   * now surfaces the inline error + red border — `onApply`'s own `markAllAsTouched`/`submittedInvalid`
   * path already existed for exactly this; it was simply unreachable while Apply stayed disabled first.
   * Still disabled while genuinely blocked: read-only, an in-flight duplicate check, or an unresolved
   * duplicate-name prompt — `onApply` checks `checking()`/`duplicateWarning()` itself (not only via
   * the template's `[disabled]` binding), so a click that reaches the handler before the Code check's
   * async result lands — Enter-to-submit, a scripted call, or simply change detection not yet having
   * re-rendered `[disabled]` — still can't finish on stale (still-false) `codeDuplicateFound` data.
   */
  protected canApply(): boolean {
    return !this.isInquiry;
  }

  /**
   * AB#1783026 follow-up: the duplicate-Code check must be authoritative at Apply time, not merely a
   * blur convenience — a user who types a duplicate Code and clicks Apply directly, without ever
   * tabbing out of the field (or whose blur simply hasn't resolved yet), was getting no check at all,
   * since `onApply` previously only read whatever `onCodeBlur` happened to have already set. This now
   * mirrors how the Name duplicate check below has always worked: (re-)run explicitly from `onApply`
   * itself via `onCodeBlur`'s own callback, never assuming a prior blur already covered it.
   */
  protected onApply(): void {
    if (!this.canApply() || this.checking()) {
      return;
    }
    this.onCodeBlur(() => this.finishApplyAfterCodeCheck());
  }

  private finishApplyAfterCodeCheck(): void {
    if (this.form.get('Code')?.hasError('duplicateCode')) {
      this.form.get('Code')?.markAsTouched();
      this.submittedInvalid = true;
      return;
    }
    // Legacy silently clears an all-blank Description (MaintenanceBaseForm.vb:366-378); trimmed here.
    const name = `${this.form.get('Name')?.value ?? ''}`.trim();
    this.form.get('Name')?.setValue(name, { emitEvent: false });
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.submittedInvalid = true;
      return;
    }

    // "No need to check if it has not changed" (MaintenanceBaseForm.vb:392).
    if (name === `${this.name ?? ''}`.trim() || name === this.acceptedDuplicateName) {
      this.finish(name);
      return;
    }

    this.checking.set(true);
    this.subSink.sink = this.profileService.nameDuplicate(name, this.profileOID).subscribe({
      next: (duplicateCode) => {
        this.checking.set(false);
        if (duplicateCode) {
          this.duplicateWarning.set(true);
          return;
        }
        this.finish(name);
      },
      // The check is a warning, never a gate: if it cannot run, the name is kept rather than refused.
      error: () => {
        this.checking.set(false);
        this.finish(name);
      },
    });
  }

  /** "Add this term also?" — Yes keeps the duplicate name (legacy's default button). */
  protected acceptDuplicate(): void {
    const name = `${this.form.get('Name')?.value ?? ''}`.trim();
    this.acceptedDuplicateName = name;
    this.duplicateWarning.set(false);
    this.finish(name);
  }

  /** No — clear the Description and stay in the dialog. */
  protected rejectDuplicate(): void {
    this.duplicateWarning.set(false);
    this.form.get('Name')?.setValue('');
  }

  /**
   * AB#1783026: on-blur duplicate-Code check — not on every keystroke, to avoid a server round trip per
   * character (the same on-blur convention this codebase already uses for duplicate checks elsewhere,
   * e.g. `member-relations`/`risk-event`/`patient-relations`' own local-flag `eventNumberDuplicate()`
   * pattern). Reuses `checking()` (shared with the Name duplicate check above) so Apply cannot be
   * clicked while this result is still in flight.
   *
   * Takes an optional `then`, mirroring `indicator-profile-editor.component.ts`'s own
   * `ensureCodeReserved(then?)` — `onApply` calls this explicitly on every Apply click (not only the
   * template's own `(onblur)` binding), so the check is authoritative at Apply time regardless of
   * whether a blur already ran for the current value. `then` fires once the current value's status is
   * known either way: immediately, synchronously, when there's nothing to (re)check (empty, already
   * checked, or read-only); after the round trip otherwise.
   */
  protected onCodeBlur(then?: () => void): void {
    if (this.isInquiry) {
      then?.();
      return;
    }
    const code = `${this.form.get('Code')?.value ?? ''}`.trim();
    if (!code || code === this.lastCheckedCode) {
      then?.();
      return;
    }
    this.checking.set(true);
    this.subSink.sink = this.profileService.codeDuplicate(code, this.profileOID).subscribe({
      next: (duplicateName) => {
        this.checking.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(!!duplicateName);
        this.form.get('Code')?.updateValueAndValidity();
        then?.();
      },
      // A blocking check that cannot run must not silently let a real duplicate through, but must also
      // not strand the user on a false error — treat as "not (yet) known to be a duplicate", matching
      // this form's existing stance that a failed check favors the user (see onApply's own error path).
      error: () => {
        this.checking.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(false);
        this.form.get('Code')?.updateValueAndValidity();
        then?.();
      },
    });
  }

  /** Reports `duplicateCode` only while the control's live value still matches the exact code
   * {@link codeDuplicateFound} was computed for — editing away from a flagged value clears the error
   * immediately rather than waiting for the next blur. */
  private duplicateCodeValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null =>
      `${control.value ?? ''}`.trim() &&
      `${control.value ?? ''}`.trim() === this.lastCheckedCode &&
      this.codeDuplicateFound()
        ? { duplicateCode: true }
        : null;
  }

  /** Tab-out of Description auto-assigns a Code when Code is still empty, as the inline header does. */
  protected onNameBlur(): void {
    const name = `${this.form.get('Name')?.value ?? ''}`.trim();
    const code = `${this.form.get('Code')?.value ?? ''}`.trim();
    if (this.isInquiry || !name || code || this.reservedCode) {
      return;
    }
    this.subSink.sink = this.profileService.reserveCode().subscribe({
      next: (reserved) => {
        if (!reserved || `${this.form.get('Code')?.value ?? ''}`.trim()) {
          this.releaseReservedCode(reserved);
          return;
        }
        this.reservedCode = reserved;
        this.form.get('Code')?.setValue(reserved);
      },
    });
  }

  protected close(): void {
    this.releaseReservedCode(this.reservedCode);
    this.result = null;
    this.modalRef.hide();
  }

  private finish(name: string): void {
    const code = `${this.form.get('Code')?.value ?? ''}`;
    const keepsReservation = !!this.reservedCode && code === this.reservedCode;
    if (!keepsReservation) {
      this.releaseReservedCode(this.reservedCode);
    }
    this.result = {
      name,
      code,
      title: `${this.form.get('ProfileTitle')?.value ?? ''}`,
      ...(keepsReservation ? { reservedCode: this.reservedCode } : {}),
    };
    this.reservedCode = '';
    this.modalRef.hide();
  }

  // Not added to subSink: the dialog is destroyed on hide, and unsubscribing would abort the release call.
  private releaseReservedCode(code: string): void {
    if (code) {
      this.profileService.cancelReservedCode(code).subscribe({ error: () => undefined });
    }
    if (code === this.reservedCode) {
      this.reservedCode = '';
    }
  }
}
