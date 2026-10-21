import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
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

  private readonly cv = new CMValidators();
  private readonly profileService = inject(IndicatorProfileDefnService);
  private readonly subSink = new SubSink();
  /** The name the duplicate warning was already accepted for, so Apply does not ask twice. */
  private acceptedDuplicateName = '';

  protected readonly form = new UntypedFormGroup({
    Name: new UntypedFormControl('', [Validators.required, this.cv.noInvalidCacheCharacters(), Validators.maxLength(50)]),
    Code: new UntypedFormControl('', [Validators.required, this.cv.noInvalidCacheCharacters(), Validators.maxLength(15)]),
    ProfileTitle: new UntypedFormControl('', [this.cv.noInvalidCacheCharacters(), Validators.maxLength(60)]),
  });

  constructor(public modalRef: BsModalRef) {}

  ngOnInit(): void {
    this.form.patchValue({ Name: this.name, Code: this.code, ProfileTitle: this.title }, { emitEvent: false });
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

  /** Apply is disabled while Description or Code is empty. */
  protected canApply(): boolean {
    return (
      !this.isInquiry &&
      `${this.form.get('Name')?.value ?? ''}`.trim() !== '' &&
      `${this.form.get('Code')?.value ?? ''}`.trim() !== ''
    );
  }

  protected onApply(): void {
    if (!this.canApply()) {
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
