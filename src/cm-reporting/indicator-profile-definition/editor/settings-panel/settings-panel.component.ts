import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RestrictionsGridComponent } from '../restrictions-grid/restrictions-grid.component';

/**
 * Panel A — **Settings**: Profile Restrictions + Comments + Include Confidentiality Statement (instruction #7,
 * `D-4`). Replaces legacy's `Co&mments` modal (`IndicatorProfileComments`) and the on-pane restrictions grid.
 *
 * The controls bind **directly** to the editor's form, so nothing typed here can be lost by closing the panel.
 * The footer holds `Apply` only (`D-6`) — the form's exit action is `cm-form-footer`'s, not this panel's.
 *
 * - `Comments` is a `cm-comment` with **both** `[secure]` and `[override]` (CF-006 — derived id
 *   `INDICATORPROFILES.COMMENTS`), plus `[viewonly]`/`[inquire]` so a lock-forced read-only form cannot be typed
 *   into (CF-014's third mechanism). `maxCharacters` 240 is legacy's (`:649`), not the prototype's 1000 (`D-13`).
 * - `Include Confidentiality Statement` is a **plain Boolean** (`ServerClasses.vb:3407`, no `ThreeState`), so a
 *   two-state `sympl-check-box` is a 1:1 mapping. It is a report-rendering flag, not a security control.
 *   `formControlName` on it needs `AlloyFormsModule` (CF-003).
 */
@Component({
  selector: 'cm-ipd-settings-panel',
  standalone: true,
  templateUrl: './settings-panel.component.html',
  styleUrls: ['./settings-panel.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, RestrictionsGridComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SettingsPanelComponent {
  @Input() form: UntypedFormGroup;
  @Input() isInquiry = false;
  @Input() secureComments = false;
  @Input() secureOverride = false;

  @Output() readonly closePanel = new EventEmitter<void>();
  @Output() readonly apply = new EventEmitter<void>();
  @Output() readonly addRestriction = new EventEmitter<void>();
  @Output() readonly removeRestriction = new EventEmitter<number>();

  readonly commentsMaxLength = 240;

  protected get restrictions(): UntypedFormArray {
    return this.form?.get('IndicatorRestrictions') as UntypedFormArray;
  }

  /** Whether this panel has an unresolved inline error — the editor shell's own Settings toggle button
   *  (`toggleSettings`) checks this too, so re-clicking it can't close over an error the header X is
   *  already refusing to close over (AB#1783045). */
  public hasErrors(): boolean {
    return !!(this.restrictions?.invalid || this.form?.get('Comments')?.invalid);
  }

  /** Apply is refused while a restriction row is a duplicate — the error is already on screen. */
  protected onApply(): void {
    if (this.hasErrors()) {
      this.restrictions?.markAllAsTouched();
      return;
    }
    this.apply.emit();
  }

  /** The header X must not close over an unresolved inline error (AB#1783045) — same gate as {@link onApply}. */
  protected onClose(): void {
    if (this.hasErrors()) {
      this.restrictions?.markAllAsTouched();
      this.form?.get('Comments')?.markAsTouched();
      return;
    }
    this.closePanel.emit();
  }
}
