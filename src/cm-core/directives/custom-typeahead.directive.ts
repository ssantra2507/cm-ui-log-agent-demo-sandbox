import { Directive, Input, OnChanges, OnInit, SimpleChange, SimpleChanges } from '@angular/core';
import { getValueFromObject, latinize, TypeaheadDirective } from 'ngx-bootstrap/typeahead';
/** Directive to allow typeahead to use more than one field as dictionary */
@Directive({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: '[customTypeahead]',
})
/** Export class for Custom Typeahead Directive */
export class CustomTypeaheadDirective extends TypeaheadDirective implements OnInit, OnChanges {
  /** customTypeahead - Input variable for custom typeahead */
  @Input() customTypeahead;

  /** typeaheadSearchFields - Input variable for search fields. */
  @Input() typeaheadSearchFields = [];

  /** Initialization for Custom Typeahead directive, this allows typeahead to use 2 fields while searching */
  ngOnInit(): void {
    super.ngOnInit();
    this.adaptivePosition = true;
  }

  /** Detect Changes
   * @param changes - SimpleChanges interface variable
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes.customTypeahead) {
      const dataSource: SimpleChange = changes.customTypeahead;
      this.typeahead = dataSource.currentValue || [];
    }
  }

  onBlur() {
    //this is a fix for bug in node typeahead code where they are checking for
    // this._matches.length but not for this._matches itself.
    if (this.container || this._matches) {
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
      normalized += `${this.typeaheadLatinize ? latinize(optionValue) : optionValue} `;
    });
    return normalized.trim().toLowerCase();
  }
}
