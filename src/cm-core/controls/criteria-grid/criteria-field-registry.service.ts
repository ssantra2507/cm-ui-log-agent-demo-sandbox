import { inject, Injectable } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';

import { BaseField, DictFilter, DictTerm } from 'projects/cm-midas-api';

import { CMValidators } from 'src/cm-core/classes/validators';

import { BASE_FIELD_CRITERIA_TYPES } from './base-field-criteria-types';
import {
  CRITERIA_FIELD_TYPES,
  CriteriaFieldConfig,
  CriteriaFieldContext,
  CriteriaFieldTypeDef,
  CriteriaGridRow,
  CriteriaGridState,
  CriteriaRowCells,
} from './criteria-grid.types';
import { CriteriaLookupComponent } from './types/criteria-lookup.component';

const PROVIDER_DICTIONARY = 'Providers';

/**
 * Resolves a criterion to its response-editor family and builds the row from it.
 *
 * The host injects the SAME instance the grid uses (see `provideCriteriaGrid`), because the grid renders
 * through `build` while the host saves through `encode` — one registry means one resolution, so the two
 * can never disagree about what a criterion is.
 */
@Injectable()
export class CriteriaFieldRegistry {
  private readonly validators = inject(CMValidators);

  private readonly types: ReadonlyArray<CriteriaFieldTypeDef> = [
    ...(inject(CRITERIA_FIELD_TYPES, { optional: true }) ?? []),
    ...BASE_FIELD_CRITERIA_TYPES,
  ];

  /** @param field the criterion definition */
  resolve(field: BaseField): CriteriaFieldTypeDef {
    return this.types.find((type) => type.matches(field)) ?? this.types[this.types.length - 1];
  }

  /** The criterion DEFINITION owns its required state; the form-level required set is separate. */
  isMandatory(field: BaseField, def: CriteriaFieldTypeDef = this.resolve(field)): boolean {
    return def.allowMandatory !== false && !!field?.Mandatory;
  }

  /** @param field the criterion definition
   *  @param group the row's FormGroup
   */
  encode(field: BaseField, group: UntypedFormGroup): Array<DictTerm> {
    return this.resolve(field).encode(field, group);
  }

  /** @param rows the criteria definitions, in server order
   *  @param state the grid's live view state, shared by reference with every cell
   */
  buildRows(rows: ReadonlyArray<CriteriaGridRow>, state: CriteriaGridState): Array<CriteriaRowCells> {
    return rows.map((row, index) => this.buildRow(row, index, state));
  }

  private buildRow(row: CriteriaGridRow, index: number, state: CriteriaGridState): CriteriaRowCells {
    const field = row?.Field ?? ({} as BaseField);
    const def = this.resolve(field);
    const readonly = !!field?.ReadOnly;
    const context: CriteriaFieldContext = {
      field,
      index,
      label: field?.Label ?? '',
      mandatory: this.isMandatory(field, def),
      readonly,
      disabled: readonly || state.isInquiry(),
      state,
      validators: this.validators,
    };

    const response = def.build(context);
    const provider = def.hasProvider === false ? null : this.providerCell(row, context);
    const model: Record<string, unknown> = { ...def.seed(field) };
    if (provider) {
      model.Provider = row?.Provider?.OID ? row.Provider : null;
    }

    return {
      index,
      row,
      label: context.label,
      helpText: row?.HelpText ?? '',
      mandatory: context.mandatory,
      rowClass: def.rowClass ? `criteria-row ${def.rowClass}` : 'criteria-row',
      response,
      provider,
      config: { key: String(index), fieldGroup: [...response, ...(provider ? [provider] : [])] },
      model,
    };
  }

  /** Provider is EDITABLE, not display-only: FieldProcessingBaseForm.vb:805-830 builds a DictLookup on
   *  Providers_1 for every criterion (TabStop = True) and MedRecQA.vb:597-606 writes
   *  `mFoc.Fields(i).Provider = dic` on every save. It carries no validator and shows no message. */
  private providerCell(row: CriteriaGridRow, context: CriteriaFieldContext): CriteriaFieldConfig {
    return {
      key: 'Provider',
      type: CriteriaLookupComponent,
      props: {
        index: context.index,
        label: 'Provider',
        state: context.state,
        readonly: context.readonly,
        disabled: context.disabled,
        showMessage: false,
        dictionary: PROVIDER_DICTIONARY,
        dictFilter: DictFilter.DefaultValue,
      },
    };
  }
}
