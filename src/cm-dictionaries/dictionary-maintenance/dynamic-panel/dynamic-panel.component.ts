import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictMaintRenderField } from '../dictionary-maintenance.model';

/**
 * The Dictionary Maintenance dynamic field panel — legacy `pnlFields` (DictMaintenance.vb), a
 * 640x394 scrollable panel built at runtime from the server's BaseField array.
 *
 * This renderer is deliberately **local to this feature** rather than an extraction of
 * `src/cm-form-definition/.../form-definition.component.ts` or the Formly User-Fields builder: the
 * two existing renderers carry their own screen contracts, and promoting either into `cm-core` is a
 * separate, explicitly-confirmed decision.
 *
 * It renders presentation only. The form group, the control keys, the value round trip and the save
 * payload all belong to the parent, so there is exactly one place that knows how a value gets back
 * into `Fields[index]`.
 */
@Component({
  selector: 'cm-dict-maint-dynamic-panel',
  templateUrl: './dynamic-panel.component.html',
  styleUrls: ['./dynamic-panel.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicPanelComponent {
  /** The Screen C form group, keyed by absolute Fields index (CF-017). */
  @Input() theForm: UntypedFormGroup;

  /** The dynamic slice of DictMaint.Fields, already described. */
  @Input() renderFields: DictMaintRenderField[] = [];

  /** Read-only mode, from the payload's ReadOnly/LockID rather than from a second function code. */
  @Input() isInquiry: boolean = false;

  /**
   * Secured state per comment field, keyed by absolute Fields index, and whether this user holds the
   * 'ESCM' override (CF-006). The map is per field because the secure-comment id is derived from that
   * field's own `SQLTableOrView.SQLColumn` — two comment fields on one term can differ.
   */
  @Input() secureFields: Record<number, boolean> = {};
  @Input() commentOverride: boolean = false;

  /**
   * Label column width. Legacy sizes the column to the longest label (`LongestLabel`), so the width
   * is data-driven rather than fixed; `ch` keeps it in text units the way the WinForms measure did.
   */
  get labelWidth(): string {
    const longest = this.renderFields?.reduce((max, item) => Math.max(max, item.label?.length ?? 0), 0) ?? 0;
    return `${Math.max(longest, 8)}ch`;
  }

  /**
   * isSecure fails **closed**: an index the parent could not resolve renders as secured rather than
   * as plain text, because a wrong secure-comment id returns `Secured: false` indistinguishably from
   * "not configured" (CF-006).
   */
  isSecure(renderField: DictMaintRenderField): boolean {
    return this.secureFields?.[renderField.index] ?? true;
  }

  /** control resolves one dynamic field's control. */
  control(renderField: DictMaintRenderField): UntypedFormControl {
    return this.theForm?.get(renderField.key) as UntypedFormControl;
  }

  /** validationError surfaces the same message text the rest of the app uses. */
  validationError(control: UntypedFormControl, label: string): string | boolean {
    return Utilities.validationError(control, label, true);
  }

  /**
   * onDropdownChange bridges `cm-staticdropdown`, which is not a ControlValueAccessor: it takes a
   * `value` in and emits the Alloy CustomEvent out, so the control has to be written by hand.
   */
  onDropdownChange(renderField: DictMaintRenderField, event: CustomEvent): void {
    const control = this.control(renderField);
    control?.setValue(event?.detail ?? '');
    control?.markAsDirty();
  }

  /** The term set for a lookup field comes from the payload at runtime — never hardcoded (CF-015). */
  dictionaryName(renderField: DictMaintRenderField): string {
    return renderField.field?.DictionaryName ?? String(renderField.field?.Dictionary ?? '');
  }

  /** trackBy on the absolute Fields index: it is the field's identity, labels are not unique. */
  trackByIndex(_position: number, renderField: DictMaintRenderField): number {
    return renderField.index;
  }
}
