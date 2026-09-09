import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { TableModule } from 'primeng/table';

import { BaseField, DictFilter, FocusFocusField } from 'projects/cm-midas-api';

import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { dictionaryKeyFor, displayValueFor, lookupFilterFor, optionsFor, responseKind } from '../criteria-field';

/**
 * The Medical Records criteria panel — one row per `Focus.Fields` entry.
 *
 * Rendered here rather than by `cm-tab-user-fields`: that renderer is Formly over a `RootField` tree,
 * while `ServerClasses.Focus` exposes a FLAT `Fields()` array of `Focus_FocusField`. Row order is the
 * server's order and is NEVER re-sorted or filtered — the write-back contract is positional
 * (`mFoc.Fields(i).Field = bf(i)`), so the row at grid index i must stay the FormArray group at i.
 *
 * Column order is Criteria | Provider | Response (AC 3.1), and the header stays visible while the
 * criteria list scrolls (AC 3.2) via PrimeNG's own scrollable body — the same `p-table` shape the
 * approved Microbiology `responses-tab` uses, so the sticky header comes from the design system
 * rather than from hand-rolled `position: sticky`.
 *
 * The response editor and the save encoder both switch on `criteria-field.ts#responseKind`, so a value
 * written by one is always read back by the other.
 */
@Component({
  standalone: true,
  selector: 'cm-medical-records-criteria-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './criteria-grid.component.html',
  styleUrls: ['./criteria-grid.component.scss'],
})
export class CriteriaGridComponent {
  /** the parent form. Owns the `Fields` FormArray this grid binds each row to. */
  theForm = input.required<UntypedFormGroup>();
  /** the loaded criteria definitions, in server order. */
  fields = input<Array<FocusFocusField>>([]);
  /** the focus definition name, used only to caption the criterion-instruction affordance. */
  focusName = input('');
  isInquiry = input(false);
  submittedInvalid = input(false);
  /** true when the user holds the ESCM secure-comment override right. */
  secureOverride = input(false);
  /** scroll viewport height for the criteria body; the header is pinned above it. */
  scrollHeight = input('35.75rem');
  testId = input('');

  /** raised on blur of a criterion that carries `FieldValidation`, so the parent can run the
   *  server-side special validation (legacy fires it on blur only, never at save time). */
  responseBlur = output<number>();
  /** raised when the user asks for a criterion's instruction text (legacy right-click menu). */
  instruction = output<number>();

  readonly providerDictionary = 'Providers';
  readonly defaultDictFilter: DictFilter = DictFilter.DefaultValue;

  /** re-exported so the template switches on the same helper the save encoder uses. */
  readonly responseKind = responseKind;
  readonly optionsFor = optionsFor;
  readonly displayValueFor = displayValueFor;
  readonly dictionaryKeyFor = dictionaryKeyFor;
  readonly lookupFilterFor = lookupFilterFor;

  private get fieldsArray(): UntypedFormArray {
    return this.theForm()?.get('Fields') as UntypedFormArray;
  }

  /** rowGroup — typed accessor so the template never needs a cast.
   * @param index the criteria row index
   */
  rowGroup(index: number): UntypedFormGroup {
    return this.fieldsArray?.at(index) as UntypedFormGroup;
  }

  /** errorControl returns the row control that carries the validation error for this criterion:
   *  a lookup validates on `ResponseTerm` (a DictTerm), everything else on `Response`.
   * @param index the criteria row index
   * @param field the criterion's BaseField
   */
  errorControl(index: number, field: BaseField): AbstractControl {
    const name = this.responseKind(field) === 'lookup' ? 'ResponseTerm' : 'Response';
    return this.rowGroup(index)?.get(name);
  }

  /** isMandatory — the criterion DEFINITION owns its own required state (`BaseField.Mandatory`); the
   *  form-level required set is Structure + Date only, so the asterisk is per row.
   * @param field the criterion's BaseField
   */
  isMandatory(field: BaseField): boolean {
    const kind = this.responseKind(field);
    return !!field?.Mandatory && kind !== 'literal' && kind !== 'unsupported';
  }

  /** onResponseDropdownChanged bridges the non-CVA `cm-staticdropdown` onto the row control.
   * @param index the criteria row index
   * @param event the sympl-dropdown CustomEvent
   */
  onResponseDropdownChanged(index: number, event: CustomEvent<string>): void {
    const control = this.rowGroup(index)?.get('Response');
    const value = event?.detail ?? '';
    if (control?.value === value) {
      return;
    }
    control?.setValue(value);
    control?.markAsDirty();
    this.responseBlur.emit(index);
  }

  /** onResponseCheckChanged bridges the non-CVA `sympl-check-box` onto the row control.
   *  A CheckBox criterion ALWAYS persists a value ('Y' or 'N') — never an empty `Values` array.
   * @param index the criteria row index
   * @param event the sympl-check-box CustomEvent
   */
  onResponseCheckChanged(index: number, event: CustomEvent<boolean | string>): void {
    const control = this.rowGroup(index)?.get('Response');
    const detail = event?.detail;
    const value = typeof detail === 'string' ? detail === 'true' || detail.toUpperCase() === 'Y' : !!detail;
    if (control?.value === value) {
      return;
    }
    control?.setValue(value);
    control?.markAsDirty();
  }

  /** hasError determines if the control is in error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  /** validationError returns the message for the control in error. The criterion's own label is passed
   *  as the field name so the message names the criterion rather than saying "Response" (AC 3.6). */
  validationError(field: AbstractControl, fieldLabel = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid());
  }

}
