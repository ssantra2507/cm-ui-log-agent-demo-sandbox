import { computed, Directive, Input, OnChanges, signal, SimpleChange, SimpleChanges } from '@angular/core';
import { getValueFromObject, latinize, TypeaheadDirective } from 'ngx-bootstrap/typeahead';
/** Directive to allow typeahead to use more than one field as dictionary */
@Directive({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: '[customTypeahead]',
})
/** Export class for Custom Typeahead Directive */
export class CustomTypeaheadDirective extends TypeaheadDirective implements OnChanges {
  /** customTypeahead - Input variable for custom typeahead */
  @Input() customTypeahead;

  /** typeaheadSearchFields - Input variable for search fields. */
  @Input() typeaheadSearchFields = [];

  /** Latest `customTypeahead` value; the data source handed to the base directive. */
  private readonly customTypeaheadSource = signal<unknown>([]);

  /**
   * ngx-bootstrap 22 reads `typeahead` as an input signal (`this.typeahead()`), which can no longer be assigned
   * (before v22, `ngOnChanges` did `this.typeahead = currentValue`). It is shadowed with a signal over
   * `customTypeahead`. That is safe because this directive's selector is `[customTypeahead]` and nothing binds
   * `[typeahead]` on it. (The pre-v22 `adaptivePosition = true` override in `ngOnInit` is now
   * `[adaptivePosition]="true"` in the dictionary templates.)
   */
  override readonly typeahead = computed(() => this.customTypeaheadSource()) as unknown as TypeaheadDirective['typeahead'];

  /** Detect Changes
   * @param changes - SimpleChanges interface variable
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes.customTypeahead) {
      const dataSource: SimpleChange = changes.customTypeahead;
      this.customTypeaheadSource.set(dataSource.currentValue || []);
    }
  }

  onBlur() {
    //this is a fix for bug in node typeahead code where they are checking for
    // this._matches.length but not for this._matches itself.
    if (this.container() || this._matches) {
      super.onBlur();
    }
  }

  /** Allows searching by any property of the item
   * @param option - list of fields to search in
   */
  normalizeOption(option): string {
    let normalized = '';
    if (!this.typeaheadSearchFields) {
      this.typeaheadSearchFields = Object.keys(option);
    }

    this.typeaheadSearchFields.forEach((searchField) => {
      const optionValue: string = getValueFromObject(option, searchField);
      normalized += `${this.typeaheadLatinize() ? latinize(optionValue) : optionValue} `;
    });
    return normalized.trim().toLowerCase();
  }
}
