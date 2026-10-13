import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictFilter, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { SubSink } from 'subsink';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';

/** What the dialog hands back on Apply. `copyFrom` is set only when the user picked a source to copy. */
export interface ProfileDetailResult {
  name: string;
  code: string;
  title: string;
  copyFrom: DictTerm | null;
}

/**
 * **Profile detail** — Description / Code / Profile title / Copy from (prototype-introduced, the legacy pane's
 * header fields). Opened with `BsModalService`; the result is read from `content.result` in `onHide`.
 *
 * - `Description` (`D-24` — legacy's own label): required, no IRIS-illegal characters (`D-30`), 80 max
 *   (`MaintenanceBaseForm.vb:487`). A duplicate name is **warned, not blocked** — legacy's own words, Yes/No with
 *   Yes the default (`Utilities.NameCheckDuplicate`, `Utilities.vb:931-932`).
 * - `Code` is editable (corrected 2026-10-12 — `D-20`'s original "keep read-only" read only the designer default
 *   `ReadOnly = True` (`:93`) and missed `MaintenanceBaseForm.vb:470-479`/`:542-554`: the base class unconditionally
 *   makes it writable once a description exists, server-side `CodeAutoAssignCancel` already exists for exactly
 *   this edit-away-from-the-reservation case, and legacy's own comment calls repeated cancels harmless). Locked
 *   only while `isInquiry` or a Copy From source is currently picked (`dicCopyFrom_Validated`, `:1476-1479`).
 * - `Profile title`: 60 max (legacy `txtTitle.MaxLength`, `D-13`).
 * - `Copy from`: the same dictionary and rule-type filter as legacy's `dicCopyFrom`, available on an existing
 *   profile too (`D-3`). `AllowRightClickAdd` is deliberately not carried forward (open question #10).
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

  readonly dictionary = 'IndicatorProfiles';
  readonly copyFilter = DictFilter.IndicatorProfileDefnRuleType;
  readonly functionCode = MidasFunctions.DINP;

  protected readonly duplicateWarning = signal(false);
  protected readonly checking = signal(false);

  private readonly cv = new CMValidators();
  private readonly profileService = inject(IndicatorProfileDefnService);
  private readonly subSink = new SubSink();
  /** The name the duplicate warning was already accepted for, so Apply does not ask twice. */
  private acceptedDuplicateName = '';

  protected readonly form = new UntypedFormGroup({
    Name: new UntypedFormControl('', [Validators.required, this.cv.noInvalidCacheCharacters(), Validators.maxLength(80)]),
    Code: new UntypedFormControl(''),
    ProfileTitle: new UntypedFormControl('', [this.cv.noInvalidCacheCharacters(), Validators.maxLength(60)]),
    CopyFrom: new UntypedFormControl(null),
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
    return !!Utilities.hasError(this.form.get(name), true);
  }

  protected errorText(name: string, label: string): string {
    return `${Utilities.validationError(this.form.get(name), label, true) || ''}`;
  }

  /** `dicCopyFrom_Validated` (`:1476-1479`) — Code locks only while a Copy From source is currently picked. */
  protected codeEditable(): boolean {
    return !this.isInquiry && !(this.form.get('CopyFrom')?.value as DictTerm | null)?.OID;
  }

  /** Apply is disabled while Description is empty (the prototype's own rule, and legacy's mandatory field). */
  protected canApply(): boolean {
    return !this.isInquiry && `${this.form.get('Name')?.value ?? ''}`.trim() !== '';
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
    const copyFrom = this.form.get('CopyFrom')?.value as DictTerm | null;
    this.result = {
      name,
      code: `${this.form.get('Code')?.value ?? ''}`,
      title: `${this.form.get('ProfileTitle')?.value ?? ''}`,
      copyFrom: copyFrom?.OID ? copyFrom : null,
    };
    this.modalRef.hide();
  }
}
