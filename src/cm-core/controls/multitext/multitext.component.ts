import { Component, ElementRef, EventEmitter, HostBinding, Input, OnChanges, Output, ViewChild } from '@angular/core';
import {
  ControlContainer,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  FormGroupDirective,
} from '@angular/forms';
import { hasValue } from '../../classes/utilities';

/** component declarator for the multi text field */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'cm-multitext',
  viewProviders: [
    {
      provide: ControlContainer,
      useExisting: FormGroupDirective,
    },
  ],
  templateUrl: './multitext.component.html',
  styleUrls: ['./multitext.component.scss'],
})

/** Export class for multi text field */
export class MultitextComponent implements OnChanges {
  /** Parent Array */
  @Input() parentArray;
  /** Form Group Name */
  @Input() fgName: string;
  /** Disabled flag */
  @Input() disabled: boolean;
  /** Input Disabled flag */
  @Input() inputDisabled: boolean;
  /** Custom class */
  @Input() cmclass: string;
  /** Display Field Name */
  @Input() displayField: string;
  /** Hide the insert row buttton from the dropdown menu */
  @Input() hideInsertRow = false;
  /** Hide the cut row buttton from the dropdown menu */
  @Input() hideCutRow = false;
  /** Hide the copy row buttton from the dropdown menu */
  @Input() hideCopyRow = false;
  /** Hide the paste row buttton from the dropdown menu */
  @Input() hidePasteRow = false;
  /** Hide the delete row buttton from the dropdown menu */
  @Input() hideDeleteRow = false;
  /** Hides the dropdown menu and only shows the delete button in it's place */
  @Input() showDeleteButton = false;
  /** Don't fill last item prevents the form from auto adding blank inputs fields */
  @Input() dontFillLastItem = false;
  /** controls whether the no entries message is displayed or not when no values exist in the array */
  @Input() showNoEntriesMessage = false;
  /** changed event emitter used to ensure that the control manages changed state events. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() public changed: EventEmitter<any> = new EventEmitter();
  /** Form Group Directive */
  controlForm: FormGroupDirective;
  /** Clip Board */
  clipboard = [];
  /** Current value */
  textValue = '';
  /** Content Names */
  contentNames = [];
  /** Index for currently active item */
  activeIndex: number;

  expandForItem = -1;

  /** allowing function access from template */
  hasValue = hasValue;

  /** Input Element */
  @ViewChild('inp') inp: ElementRef;
  /** template item */
  private pTemplateItem = {};
  /** Host Binding for template item */
  @HostBinding('attr.templateItem') TemplateItem = null;
  dictKeyValue: string;
  /** Value for template item */
  @Input() set templateItem(value: {}) {
    this.pTemplateItem = value;
    this.TemplateItem = value;
    //capturing the key of an object at 0 position
    this.dictKeyValue = Object.keys(this.templateItem)[0];
  }

  /** Get template item */
  get templateItem() {
    return this.pTemplateItem;
  }

  /** Max length attribute */
  @HostBinding('attr.maxlength') maxLength = null;

  /** Max length setter */
  @Input()
  set maxlength(value: number) {
    this.maxLength = value;
  }

  /** Construct current instance
   * @param fb is Form Builder
   * @param parent is parent of current multi text field
   */
  constructor(private fb: UntypedFormBuilder, parent: FormGroupDirective) {
    this.controlForm = parent;
  }

  /** Handle Change Event */
  ngOnChanges(changes) {
    // Only rebuild control on first change or when FormArray doesn't exist
    // This prevents rebuilding during normal user operations like deleting rows
    if (changes.parentArray && (changes.parentArray.firstChange || !this.controlForm?.form?.get(this.fgName))) {
      this.buildControl();
    }
    // Handle dynamic changes to disabled state (also re-check on parentArray change in case something external re-enabled the form)
    if (changes.disabled || changes.inputDisabled || changes.parentArray) {
      const fa = this.controlForm?.form?.get(this.fgName) as UntypedFormArray;
      if (fa) {
        if (this.disabled || this.inputDisabled) {
          fa.disable();
        } else {
          fa.enable();
        }
      }
    }
  }

  /** Create the control */
  buildControl() {
    const validator = this.controlForm.form.get(this.fgName).validator;
    this.controlForm.form.controls[this.fgName] = this.fb.array([], validator);
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    // Always need one empty row in the array
    if (fa.length === 0 && (this.parentArray === undefined || this.parentArray.length === 0)) {
      fa.push(this.fb.group(this.templateItem));
    }
    // Load the form array so it has enough positions to patch
    if (this.parentArray) {
      //checking the parentArray-- if the length of the parentArray is one and it object's key has empty value then making the parentArray to [] to avoid rendering multiple controls because from the bove if condition we already generating one control by default.
      if (
        this.parentArray.length > 0 &&
        this.parentArray.length < 2 &&
        this.parentArray?.[0]?.[this.dictKeyValue]?.trim().length === 0
      ) {
        this.parentArray.length = 0;
      }
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.parentArray.length; i++) {
        fa.push(this.fb.group(this.templateItem));
      }
      fa.patchValue(this.parentArray);
      // Fill Name (used for typeahead) with name from Object
      for (let i = 0; i < this.parentArray.length; i++) {
        fa.controls[i].get(this.displayField).setValue(fa.value[i][this.displayField]);
      }
    }
    if (this.disabled || this.inputDisabled) {
      fa.disable();
    }
  }

  /** Clean one item */
  clearItem(index) {
    // eslint-disable-next-line guard-for-in
    const items = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    items.removeAt(index);
    this.fillLastItem();
  }

  /** Fill last item */
  fillLastItem() {
    if (this.dontFillLastItem) {
      return;
    }
    const items = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    if (items.length < 1 || this.hasValue(items.controls[items.controls.length - 1] as UntypedFormControl)) {
      // Using spread operator to make sure we create a copy of the template
      items.insert(items.length, this.fb.group({ ...this.templateItem }));
    }
    items.updateValueAndValidity();
    this.changed.emit(items.value);
  }

  /** Emit current value for real-time validation without adding new rows */
  emitCurrentValue() {
    const items = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    if (items) {
      this.changed.emit(items.value);
    }
  }

  /** Determine whether an item can be deleted
   * @param index is the index within item to be checked
   * @param item is the item to be checked
   * @return boolean flag indicating whether item can be deleted
   */
  canDeleteItem(index, item) {
    if (!item) {
      return false;
    }
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;

    // Can delete if the item has a content.  Can delete if we're not on the last item.
    if (this.hasValue(item) || fa.length > index + 1) {
      return true;
    }
    // If we're on the last item and its empty then we're here.  If the prior element is empty then we can delete this one.
    if (fa.length - 2 >= 0) {
      const prev = fa.controls[fa.length - 2];
      if (!this.hasValue(prev)) {
        return true;
      }
    }
    return false;
  }

  /** Remove one item
   * @param index is the index within item to be removed
   * @param item is the item to be removed
   */
  removeItem(index, item) {
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    if (fa.length === 1 && !this.dontFillLastItem) {
      this.clearItem(index);
      return false;
    } else {
      // can't remove last empty item unless there is an item that is empty just before it.
      if (index === fa.length - 1 && !this.hasValue(item)) {
        if (fa.length - 2 >= 0) {
          const prev = fa.controls[fa.length - 2];
          if (this.hasValue(prev)) {
            return false;
          }
        }
      }

      fa.removeAt(index);
      this.fillLastItem();
    }
  }

  /** Cut one item
   * @param index is the index within item to be cut
   * @param item is the item to be cut
   *
   */
  cutItem(index, item) {
    if (!this.hasValue(item)) {
      return false;
    }
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    if (fa.length === 1) {
      return false;
    }
    this.clipboard[this.textValue] = fa.controls[index];
    this.removeItem(index, item);
  }

  /** Insert one item
   * @param index is the index within item to be inserted
   *
   */
  protected insertItem(index: number): void {
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    // Using spread operator to make sure we create a copy of the template
    fa.insert(index + 1, this.fb.group({ ...this.templateItem }));
    this.changed.emit(fa.value);
  }

  /** Get controls
   * @return handle to controls
   */
  getControls() {
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    return fa.controls;
  }

  /** Copyone item
   * @param index is the index within item to be copied
   * @param item is the item to be copied
   *
   */
  copyItem(index, item) {
    if (!this.hasValue(item)) {
      return false;
    }
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    this.clipboard[this.textValue] = fa.controls[index];
    return true;
  }

  /** Paste one item
   * @param index is the index within item to be pasted
   * @param item is the item to be pasted
   *
   */
  pasteItem(index, item) {
    const fa = this.controlForm.form.get(this.fgName) as UntypedFormArray;
    const fc = this.clipboard[this.textValue] as UntypedFormControl;
    // Using spread operator to make sure we create a copy of the template
    const pasteItem = this.fb.group({ ...fc.value });
    if (this.hasValue(item)) {
      fa.insert(index + 1, pasteItem);
    } else {
      item.setValue(pasteItem.value);
    }
    this.fillLastItem();
  }

  /** Determine whether the clipboard is empty
   * @return boolean flag indicating that the clipboard is empty
   */
  isClipboardEmpty() {
    if (!this.clipboard[this.textValue]) {
      return true;
    }
    return false;
  }
}
