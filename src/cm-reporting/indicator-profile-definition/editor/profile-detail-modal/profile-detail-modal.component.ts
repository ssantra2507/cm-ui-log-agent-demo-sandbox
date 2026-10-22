import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, inject, signal } from '@angular/core';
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
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ProfileDetailModalComponent implements OnInit, OnDestroy {
  // initialState
  public name = '';
  public code = '';
  public title = '';
  public profileOID = 0;
  public isInquiry = false;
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

  protected readonly form = new UntypedFormGroup({
    Name: new UntypedFormControl('', [Validators.required, this.cv.noInvalidCacheCharacters(), Validators.maxLength(50)]),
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
    this.form.patchValue({ Name: this.name, Code: this.code, ProfileTitle: this.title }, { emitEvent: false });
    this.lastCheckedCode = `${this.code ?? ''}`.trim();
    if (this.isInquiry) {
      this.form.disable({ emitEvent: false });
    }
  }

  ngOnDestroy(): void {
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

  protected onApply(): void {
    if (!this.canApply() || this.checking() || this.duplicateWarning()) {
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

  /** No — restore the previous text and stay in the dialog (legacy restores `msDescText`). */
  protected rejectDuplicate(): void {
    this.duplicateWarning.set(false);
    this.form.get('Name')?.setValue(this.name ?? '');
  }

  /**
   * AB#1783026: on-blur duplicate-Code check — not on every keystroke, to avoid a server round trip per
   * character (the same on-blur convention this codebase already uses for duplicate checks elsewhere,
   * e.g. `member-relations`/`risk-event`/`patient-relations`' own local-flag `eventNumberDuplicate()`
   * pattern). Reuses `checking()` (shared with the Name duplicate check above) so Apply cannot be
   * clicked while this result is still in flight — clicking the button itself blurs Code first, so by
   * the time Apply's own click handler can run, this has already resolved.
   */
  protected onCodeBlur(): void {
    if (this.isInquiry) {
      return;
    }
    const code = `${this.form.get('Code')?.value ?? ''}`.trim();
    if (!code || code === this.lastCheckedCode) {
      return;
    }
    this.checking.set(true);
    this.subSink.sink = this.profileService.codeDuplicate(code, this.profileOID).subscribe({
      next: (duplicateName) => {
        this.checking.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(!!duplicateName);
        this.form.get('Code')?.updateValueAndValidity();
      },
      // A blocking check that cannot run must not silently let a real duplicate through, but must also
      // not strand the user on a false error — treat as "not (yet) known to be a duplicate", matching
      // this form's existing stance that a failed check favors the user (see onApply's own error path).
      error: () => {
        this.checking.set(false);
        this.lastCheckedCode = code;
        this.codeDuplicateFound.set(false);
        this.form.get('Code')?.updateValueAndValidity();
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

  protected close(): void {
    this.result = null;
    this.modalRef.hide();
  }

  private finish(name: string): void {
    this.result = {
      name,
      code: `${this.form.get('Code')?.value ?? ''}`,
      title: `${this.form.get('ProfileTitle')?.value ?? ''}`,
    };
    this.modalRef.hide();
  }
}
