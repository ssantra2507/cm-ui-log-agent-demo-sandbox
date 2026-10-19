import { InjectionToken, Signal } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { FormlyFieldConfig } from '@ngx-formly/core';

import { BaseField, DictFilter, DictTerm } from 'projects/cm-midas-api';

import { CMValidators } from 'src/cm-core/classes/validators';

export interface CriteriaOption {
  key: string;
  text: string;
}

export interface CriteriaGridRow {
  Field?: BaseField;
  HelpText?: string;
  Provider?: DictTerm;
}

export interface CriteriaGridState {
  readonly isInquiry: Signal<boolean>;
  readonly submittedInvalid: Signal<boolean>;
  readonly secureOverride: Signal<boolean>;
  readonly blur: (index: number) => void;
}

export interface CriteriaCellProps {
  index: number;
  label: string;
  state: CriteriaGridState;
  disabled?: boolean;
  required?: boolean;
  readonly?: boolean;
  showMessage?: boolean;
  notifyBlurOnChange?: boolean;
  maxlength?: number;
  text?: string;
  /** NOT `options`: that name is reserved by `FormlyFieldProps` for its own select handling. */
  choices?: ReadonlyArray<CriteriaOption>;
  dictionary?: string;
  dictLookupID?: string;
  dictFilter?: DictFilter;
  filterParameter?: string;
  multiArrayName?: string;
  parentArray?: Array<Record<string, DictTerm>>;
  templateItem?: Record<string, unknown>;
}

export type CriteriaFieldConfig = FormlyFieldConfig<CriteriaCellProps>;

export interface CriteriaFieldContext {
  readonly field: BaseField;
  readonly index: number;
  readonly label: string;
  readonly mandatory: boolean;
  readonly readonly: boolean;
  readonly disabled: boolean;
  readonly state: CriteriaGridState;
  readonly validators: CMValidators;
}

/**
 * One response-editor family. `build` and `encode` are deliberately paired on the same object: the
 * renderer and the save encoder can never drift onto different interpretations of a criterion.
 */
export interface CriteriaFieldTypeDef {
  readonly kind: string;
  /** Extra class on the `<tr>`, for the fixed row height this family needs. Cell-internal styling
   *  belongs in the type's own component, which is the only thing that can style its own DOM. */
  readonly rowClass?: string;
  readonly hasProvider?: boolean;
  readonly allowMandatory?: boolean;
  matches(field: BaseField): boolean;
  build(context: CriteriaFieldContext): Array<CriteriaFieldConfig>;
  seed(field: BaseField): Record<string, unknown>;
  encode(field: BaseField, group: UntypedFormGroup): Array<DictTerm>;
}

/**
 * One built row, precomputed once per load. Everything the template needs is a property read — the old
 * template re-ran `responseKind` / `errorControl` / `hasError` on every change-detection pass.
 */
export interface CriteriaRowCells {
  readonly index: number;
  readonly row: CriteriaGridRow;
  readonly label: string;
  readonly helpText: string;
  readonly mandatory: boolean;
  readonly rowClass: string;
  readonly response: Array<CriteriaFieldConfig>;
  readonly provider: CriteriaFieldConfig | null;
  readonly config: FormlyFieldConfig;
  readonly model: Record<string, unknown>;
}

/** Consumer-supplied response types. Resolved BEFORE the built-ins, so a consumer can override. */
export const CRITERIA_FIELD_TYPES = new InjectionToken<Array<CriteriaFieldTypeDef>>('CRITERIA_FIELD_TYPES');
