import { AbstractControl, FormControl } from '@angular/forms';
import { FieldType } from '@ngx-formly/core';

import { Utilities } from 'src/cm-core/classes/utilities';

import { CriteriaCellProps, CriteriaFieldConfig, CriteriaGridState } from '../criteria-grid.types';

export abstract class CriteriaCell extends FieldType<CriteriaFieldConfig> {
  get cell(): CriteriaCellProps {
    return this.props;
  }

  get control(): FormControl {
    return this.formControl as FormControl;
  }

  get state(): CriteriaGridState {
    return this.props.state;
  }

  get isReadonly(): boolean {
    return !!this.props.readonly || this.state.isInquiry();
  }

  get showMessage(): boolean {
    return this.props.showMessage !== false;
  }

  hasError(control: AbstractControl = this.formControl): boolean {
    return !!Utilities.hasError(control, this.state.submittedInvalid());
  }

  /** The field name is left EMPTY on purpose: `props.label` is the criterion's own text, which reads as
   *  a sentence rather than a field name inside "&lt;name&gt; is required". */
  message(control: AbstractControl = this.formControl): string {
    return Utilities.validationError(control, '', this.state.submittedInvalid()) as string;
  }

  /** Every editable control must stay classed `form-icon-field*` inside a `form-icon-wrapper` parent,
   *  or the clear-X / calendar / search icons vanish (CF-012). */
  cmClass(control: AbstractControl = this.formControl): string {
    return this.hasError(control) ? 'form-icon-field-invalid' : 'form-icon-field';
  }

  emitBlur(): void {
    this.state.blur(this.props.index);
  }
}
