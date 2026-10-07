import { Component, ChangeDetectorRef, HostBinding, Input, OnChanges, AfterViewInit, OnDestroy } from '@angular/core';
import {
  AbstractControl,
  ControlContainer,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormGroupDirective,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { SubSink } from 'subsink';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { hasValue, isEmpty, Utilities } from '../../classes/utilities';
import { CommonDictionaryComponent } from '../commondictionary.component';
import { UIControlComponentService } from '../../../cm-services/core/UIControlComponent.service';

/** component declaration for the dictionary multr control */
@Component({
  standalone: false,
  selector: 'cm-dictionarymultr',
  viewProviders: [
    {
      provide: ControlContainer,
      useExisting: FormGroupDirective,
    },
  ],
  templateUrl: './dictionarymultr.component.html',
  styleUrls: ['./dictionarymultr.component.scss'],
})

/** Dictionary MultR Component declaration.
 * This control is to be used for multiple dictionaries where there are cases that the UI needs to have more than 1 dictionary entry
 * in a form.  The control is written to be used with reactive forms only.  Most complex forms will use this form type and
 * we believe that this is the best implementation for this control.  Once a form has a multiple dictionary on it we consider it
 * somewhat complex so forcing the reactive model on those forms will be considered a best practice.
 */
export class DictionaryMultRComponent extends CommonDictionaryComponent implements OnChanges, AfterViewInit, OnDestroy {
  /** input variable parentArray */
  @Input() public parentArray;
  /** input variable fgName */
  @Input() public fgName: string;
  /** input variable dictionary display suffix */
  @Input() public dictDisplaySuffix: string;
  /** displayFields is used to extend typeahead search field options and to compose the selected dictionary item before displaying it on input */
  @Input() public displayBoth = false;

  @Input() public enableAddToDictionary: boolean = false;

  @Input() public applyInvalidClass: boolean = false;

  @Input() placeholder$?: Observable<string>;

  expandForItem = -1;

  tWidth: number = 0;

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  /** control form is the form group being used for the dictionary group */
  public controlForm: FormGroupDirective;
  /** clipboard is used to copy and paste a dictionary within the control */
  private clipboard = [];
  /** dictionary key value */
  private dictKeyValue = '';
  /** fa is the FormArray in the parent this control sits in */
  public fa: UntypedFormArray;
  /** duplicateValue is an array of all duplicate indices for displaying duplication errors */
  private duplicateValue: number[];
  /** noResultItem holds the item that has no result so more than one no results menu isn't shown in the multi */
  public noResultItem = null;
  /** pTemplateItem is the template item which describes what an empty dictionary object looks like.  REQUIRED attribute for this control. */
  private pTemplateItem = {};

  /** allowing function access from template */
  public hasValue = hasValue;

  /** clear item icon */
  private selectedIndex: Number = null;

  private lastControl;

  clikedsaveForm: boolean = false;

  protected subSink = new SubSink();

  /** disabled setter */
  @Input()
  public set disabled(value: boolean) {
    this._disabled = value;
    if (this.fa) {
      if (value) {
        this.fa.disable();
      } else {
        this.fa.enable();
      }
    }
  }

  /** disabled getter */
  public get disabled() {
    return this._disabled;
  }

  /** Load From Form is used if the intention is to NOT use the ParentArray, this is in the case of dependent grids. */
  @HostBinding('attr.loadfromform') protected _loadFromForm = false;

  /** loadfromform setter */
  @Input()
  public set loadfromform(value: boolean) {
    this._loadFromForm = value;
  }

  /** loadfromform getter */
  public get loadfromform() {
    return this._loadFromForm;
  }

  /** pTemplateItem is the template item which describes what an empty dictionary object looks like.  REQUIRED attribute for this control. */
  @HostBinding('attr.templateItem') TemplateItem = null;

  /** templateItem setter */
  @Input() public set templateItem(value: {}) {
    this.pTemplateItem = value;
    this.TemplateItem = value;
    this.dictKeyValue = Object.keys(this.templateItem)[0];
  }

  /** TemplateItem getter */
  public get templateItem() {
    return this.pTemplateItem;
  }

  /** dictionary Display Value getter */
  public get dictDisplayValue() {
    if (!this.dictDisplaySuffix) {
      this.dictDisplaySuffix = 'Name';
    }
    return this.dictKeyValue + this.dictDisplaySuffix;
  }

  /** constructor for the dictionary multiple reactive control
   * @param dictionaryService is the REST service for looking up dictionary values
   * @param modalService is the service for the BootStrap modal used in the dictionary lookup popup
   * @param fb is the form builder used to manage the reactive form
   * @param parent is the form group directive for the parent form group for this control.
   */
  constructor(
    dictionaryService: DictionaryService,
    private modalService: BsModalService,
    private fb: UntypedFormBuilder,
    parent: FormGroupDirective,
    private cdRef: ChangeDetectorRef,
    private UIControlCompService: UIControlComponentService,
    public typeAh: TypeaheadService,
    private rulesService: RulesService
  ) {
    super(dictionaryService);
    this.controlForm = parent;
    this.onChangeFn = () => {
      this.findDuplicates();
    };
  }

  /** composeDisplayValue builds the text shown in the input by joining the displayFields of a
   * dictionary term.  Some dictionaries (eq. ICD9Diagnoses) already prefix the Code onto the Name,
   * so joining ['Code', 'Name'] would repeat it - the duplicated leading word is dropped.  This is
   * the same rule the single cm-dictionary control applies in its composeValue().
   * @param source is the dictionary term the display value is composed from
   * @return the composed display string
   */
  private composeDisplayValue(source): string {
    let composed = this.displayFields.map((eachField) => source?.[eachField] as string).join(' ');
    if (composed === ' ') {
      composed = '';
    }
    const words = composed.split(' ');
    if (words[0] && words[1] && words[0] === words[1]) {
      composed = words.slice(1).join(' ');
      if (composed === ' ') {
        composed = '';
      }
    }
    return composed;
  }

  /** ngOnChanges method handles change events.
   * @param changes is an object which represents an array of property strings eq. {[property:'someproperty']}
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ngOnChanges(changes: { [property: string]: any }) {
    if (changes.parentArray) {
      this.buildControl();
    } else if (changes.parentArray === undefined || changes.parentArray === '') {
      this.duplicateValue = [];
    }
  }

  ngAfterViewInit() {
    this.subSink.sink = this.UIControlCompService.UIControlValueChanges.subscribe(([fieldName]) => {
      if (fieldName === this.dictDisplayValue) {
        this.changed.emit(this.fa.value);
        this.cdRef.detectChanges();
      }
    });
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((data) => (this.clikedsaveForm = data));
  }

  ngOnDestroy() {
    this.subSink.unsubscribe();
  }

  /**
   * set multiselect dictionary control in the form
   * @param name - name
   * @param control -abstractcontrol
   */
  private setMultiSelectControl(name: string, control: AbstractControl): void {
    if (this.controlForm.form.controls[name]) {
      delete this.controlForm.form.controls[name];
    }
    if (control) {
      this.registerMultiSelectControl(name, control);
    }
    this.controlForm.form.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * register the multiselect control in th parent formgroup
   * @param name - formcontrol name
   * @param control -abstract control
   * @returns - abstract control
   */
  private registerMultiSelectControl(name: string, control: AbstractControl): AbstractControl {
    if (this.controlForm.form.controls[name]) return this.controlForm.form.controls[name];
    this.controlForm.form.controls[name] = control;
    control.setParent(this.controlForm.form);
    return control;
  }

  /** buildControl is an event which builds out the form group used in this control. */
  public buildControl(): void {
    if (!this.controlForm.form) {
      return;
    }

    const validator = this.controlForm.form.get(this.fgName)?.validator;
    if (
      this.loadfromform &&
      this.controlForm.form.get(this.fgName) &&
      this.controlForm.form.get(this.fgName).value.length > 0
    ) {
      this.fa = this.fb.array([], validator);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.controlForm.form.get(this.fgName).value.length; i++) {
        this.fa.push(this.fb.group(this.templateItem));
      }
      this.fa.patchValue(this.controlForm.form.get(this.fgName).value);
      this.setMultiSelectControl(this.fgName, this.fa);
    } else {
      this.fa = this.fb.array([], validator);
      this.setMultiSelectControl(this.fgName, this.fa);
      if (this.parentArray) {
        // eslint-disable-next-line @typescript-eslint/prefer-for-of
        for (let i = 0; i < this.parentArray.length; i++) {
          this.fa.push(this.fb.group(this.templateItem));
        }
        this.fa.patchValue(this.parentArray);
      }
    }

    // Load the form array so it has enough positions to patch
    const dupObject = {};
    this.duplicateValue = [];
    // Fill Name (used for typeahead) with name from Object
    for (let i = 0; i < this.fa.controls.length; i++) {
      if (this.fa.controls[i]) {
        // Add the dictionary Name control if it doesn't exist.
        if (!this.fa.controls[i].get(this.dictDisplayValue)) {
          const fgTemp: UntypedFormGroup = this.fa.controls[i] as UntypedFormGroup;
          if (fgTemp) {
            fgTemp.controls[this.dictDisplayValue] = new UntypedFormControl('');
          }
        }
        // Concat displayFields into a single string to display in form field.
        const concatValue = this.composeDisplayValue(this.fa.value[i][this.dictKeyValue]);
        if (this.displayBoth) {
          this.fa.controls[i].get(this.dictDisplayValue).setValue(concatValue);
        } else {
          this.fa.controls[i].get(this.dictDisplayValue).setValue(this.fa.value[i][this.dictKeyValue]?.Name);
        }
      }
      // Take advantage of control loop to find duplicate entries
      if (dupObject[this.fa.value[i][this.dictKeyValue]?.OID] !== undefined) {
        this.duplicateValue[i] = 1;
        this.duplicateValue[dupObject[this.fa.value[i][this.dictKeyValue]?.OID]] = 1;
      } else {
        dupObject[this.fa.value[i][this.dictKeyValue]?.OID] = i;
      }
    }

    if (this.fa.length === 0) {
      // Always need one empty row at the end of the array
      this.fa.push(this.fb.group(this.templateItem));
    }
    this.clearEmpty();
    this.fillLastItem();

    this.onChangeFn(this.fa.value);
    if (this.disabled) {
      this.fa.disable();
    }
  }

  /** Clear Empty removes empty values from this.fa (Form Array) */
  public clearEmpty(): void {
    if (this.fa) {
      for (let i = this.fa.length - 1; i >= 0; i--) {
        if (isEmpty(this.fa.controls[i].value)) {
          this.fa.removeAt(i);
        }
      }
    }
  }

  /**
   * typeaheadNoResults event sets the no result variable for the control based on what the user types in the field
   * @param event is the actual event from the UI
   * @param item is the particular item in the list to affect.
   */
  public typeaheadNoResults(event, item): void {
    this.noResult = event || item.value[this.dictKeyValue + this.dictDisplaySuffix] === '';
    this.noResultItem = item;
  }

  /** onSelect is an event which manages updating values when the typeahead value is selected
   * @param event is the event object in this case it contains an item which is a dictionary value
   * @param control is the reference to the control being updated.  Since this form maintains an array of controls
   * it is critical to know which one we're working with.
   */
  public onSelect(event: { item: DictTerm }, control?: AbstractControl): void {
    if (!control && this.lastControl) {
      control = this.lastControl;
    }
    if (control) {
      control.get(this.dictKeyValue).setValue(event.item);
      // Concatenate displayFields values into a single string.
      const composedValue = this.composeDisplayValue(event.item);
      if (this.displayBoth) {
        control.get(this.dictDisplayValue).setValue(composedValue);
      } else {
        const key = 'Name';
        control.get(this.dictDisplayValue).setValue(event.item[key]);
      }
      this.fillLastItem();
      this.onChangeFn(this.fa.value);
      this.changed.emit(this.fa.value);
    }
  }

  /** on Blur sets the dictionary value based on typed values into the typeahead control
   * and finds a best match for dictionaries that are only partially typed out.
   * @param item - The item in the array.
   */
  public onBlur(item): void {
    // Concat displayFields into a single string to display in form field.
    const concatValue = this.composeDisplayValue(item.value[this.dictKeyValue]);
    if (item.value[this.dictKeyValue] === '') {
      // There are no matches
      if (this.searching) {
        this.lastControl = item;
        this.setValueAfterSearch = true;
      }
      this.clearItem(item);
    }
    if (this.displayBoth) {
      item.get(this.dictKeyValue + this.dictDisplaySuffix).setValue(concatValue);
    } else {
      item.value[this.dictKeyValue + this.dictDisplaySuffix] = item.value[this.dictKeyValue]?.Name;
      item
        .get(this.dictKeyValue + this.dictDisplaySuffix)
        .setValue(item.value[this.dictKeyValue + this.dictDisplaySuffix]);
    }
    if (this.noResult) {
      this.clearItem(item);
      this.noResult = false;
    }
    this.blurred.emit();
  }

  /** clearItem will clear a value from an item
   * @param item is the item in the array being cleared
   */
  public clearItem(item): void {
    // eslint-disable-next-line guard-for-in
    let change = false;
    for (const o in item.value) {
      if (item) {
        item.get(o).setValue('');
        change = true;
      }
    }
    if (change) {
      this.onChangeFn(this.fa.value);
      this.changed.emit(this.fa.value);
    }
  }

  /** clear Item Fields clears all specific fields in an item
   * @param item is the item in the array being cleared
   * @param fields is the list of fields to clear on this item
   */
  public clearItemFields(item, fields): void {
    // eslint-disable-next-line guard-for-in
    for (const o in item.value) {
      // eslint-disable-next-line guard-for-in
      for (const f in fields) {
        if (fields[f] === o) {
          item.get(o).setValue('');
        }
      }
    }
    this.onChangeFn(this.fa.value);
    this.changed.emit(this.fa.value);
  }

  /** fillLastItem fills up the last item in the array with a new empty item. */
  private fillLastItem(): void {
    if (this.controlForm.form) {
      if (this.fa.length < 1 || this.hasValue(this.fa.controls[this.fa.controls.length - 1] as UntypedFormControl)) {
        // Using spread operator to make sure we create a copy of the template
        this.fa.insert(this.fa.length, this.fb.group({ ...this.templateItem }));
        // Trigger change detection for OnPush components (e.g., Emergency Room)
        this.cdRef.markForCheck();
      }
    }
    this.onChangeFn(this.fa.value);
    this.changed.emit(this.fa.value);
  }

  /** canDeleteItem takes an item and its index and returns back if it can be deleted.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   * @return boolean if the item can be deleted it returns true.
   */
  public canDeleteItem(index: number, item): boolean {
    if (!item || !this.controlForm.form) {
      return false;
    }

    // Can delete if the item has a content.  Can delete if we're not on the last item.
    if (this.hasValue(item) || this.fa.length > index + 1) {
      return true;
    }
    // If we're on the last item and its empty then we're here.  If the prior element is empty then we can delete this one.
    if (this.fa.length - 2 >= 0) {
      const prev = this.fa.controls[this.fa.length - 2];
      if (!this.hasValue(prev)) {
        return true;
      }
    }
    return false;
  }

  /** removeItem removes an item at an indexed value
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  public removeItem(index, item): boolean {
    if (!this.controlForm.form) {
      return false;
    }
    if (this.fa.length === 1) {
      this.clearItem(item);
      return false;
    } else {
      // can't remove last empty item unless there is an item that is empty just before it.
      if (index === this.fa.length - 1 && !this.hasValue(item)) {
        if (this.fa.length - 2 >= 0) {
          const prev = this.fa.controls[this.fa.length - 2];
          if (this.hasValue(prev)) {
            return false;
          }
        }
      }

      this.fa.removeAt(index);
      this.fillLastItem();
      this.fa.updateValueAndValidity();
    }
    this.onChangeFn(this.fa.value);
    this.changed.emit(this.fa.value);
    this.setControlIsDirty();
  }

  /** cutItem removes an item at an indexed value and places it on the clipboard
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  public cutItem(index, item): boolean {
    if (!this.hasValue(item)) {
      return false;
    }
    if (!this.controlForm.form) {
      return false;
    }
    if (this.fa.length === 1) {
      return false;
    }
    this.clipboard[this.dictKeyValue] = this.fa.controls[index];
    this.removeItem(index, item);
    this.onChangeFn(this.fa.value);
    this.changed.emit(this.fa.value);
    this.setControlIsDirty();
  }

  /** insertItem inserts an item at an indexed value
   * @param index is the index value in the array for the item.
   */
  protected insertItem(index: number): void {
    if (this.controlForm.form) {
      // Using spread operator to make sure we create a copy of the template
      this.fa.insert(index + 1, this.fb.group({ ...this.templateItem }));
      this.clearItem(this.fa.controls[index + 1]);
      this.onChangeFn(this.fa.value);
      this.changed.emit(this.fa.value);
      this.setControlIsDirty();
    }
  }

  /** getControls returns back the array of controls for this bigger set of controls
   * @return a control array
   */
  public getControls(): AbstractControl[] {
    if (this.controlForm.form && this.fa) {
      return this.fa.controls;
    } else {
      return null;
    }
  }

  /** copyItem copies an item at an indexed value to the clipboard
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   * @return returns true if the item has a value, otherwise false.
   */
  public copyItem(index, item): boolean {
    if (!this.hasValue(item) || !this.controlForm.form) {
      return false;
    }

    this.clipboard[this.dictKeyValue] = this.fa.controls[index];
    return true;
  }

  /** pasteItem takes an item and an index and pastes what is on the clipboard into that position.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  public pasteItem(index, item): boolean {
    if (!this.controlForm.form) {
      return false;
    }

    const fc = this.clipboard[this.dictKeyValue] as UntypedFormControl;
    if (fc) {
      // Using spread operator to make sure we create a copy of the value
      const pasteItem = this.fb.group({ ...fc.value });
      if (this.hasValue(item)) {
        this.fa.insert(index + 1, pasteItem);
      } else {
        item.setValue(pasteItem.value);
      }
      this.fillLastItem();
      this.onChangeFn(this.fa.value);
      this.changed.emit(this.fa.value);
      this.setControlIsDirty();
    } else {
      return false;
    }
  }

  /** isClipboardEmpty checks if the clipboard is empty
   * @return boolean if the clipboard is empty then it returns true otherwise false.
   */
  public isClipboardEmpty(): boolean {
    return !this.clipboard || this.clipboard[this.dictKeyValue] == null;
  }

  /** openDictionarySearch opens the dictionary search modal and subscribes to the result of the modal popup.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  openDictionarySearch(index: number, item, seed?) {
    if (this.disabled || !this.controlForm.form) {
      return false;
    }

    if (!item && this.lastControl) {
      item = this.lastControl;
      index = this.getControls().indexOf(item);
    }

    this.oidIgnoreList = [];
    // User has clicked the magnifying glass - mark the form array as touched.
    this.fa.markAsTouched();

    // Only allow dictionary seed if it is different than the fully selected object.
    let mySeed = seed;

    if (!seed && !item.value[this.dictKeyValue]) {
      mySeed = item.value[this.dictDisplayValue];
    }

    // get the field label text dynamically if not passed as Input
    if (!this.fieldLabelText) {
      const elementSelector$ = document.querySelector(`[fgName=${this.fgName}]`);
      this.fieldLabelText = Utilities.getFieldLabelText(elementSelector$);
    }

    // Get filter
    const filter = this.filter && this.filterParameter ? this.filter : null;
    const filterParameter = this.filter && this.filterParameter ? this.filterParameter : null;

    const CODE_FIRST_INDICES = new Set(['Code', 'CodeName', 'CodeOtherNosName']);
    const initialSearchBy = CODE_FIRST_INDICES.has(this.searchIndices as string) ? 'Code' : 'Description';
    const modalOptions = {
      ...Utilities.getModalOptions<DictLookupComponent>(
        {
          dictionary: this.dictionaryList[this.dictionary],
          lookuptitle: this.lookuptitle,
          seedValue: mySeed,
          selectionMode: index === this.fa.length - 1 ? 'multiple' : 'single',
          ignoreList: this.generateIgnoreList(this.fa, index),
          searchSelectors: ['Code', 'Description'],
          dictSearchBy: initialSearchBy,
          addlParams: this.addPayerAndContext({}),
          fieldLabelText: this.fieldLabelText,
          filter,
          filterParameter,
          addToDictionary: this.enableAddToDictionary,
          functionCode: this.functionCode,
        },
        'dictionary-lookup-modal',
        false
      ),
      ...(this.ignoreBackdropClick ? { backdrop: 'static' as const, ignoreBackdropClick: true } : {}),
    };
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const openedModalRef = this.bsModalRef;
    openedModalRef.onHide.pipe(take(1)).subscribe(() => {
      const selectedData = openedModalRef.content?.selectedData;
      if (!selectedData) {
        return;
      }
      if (selectedData.length === 1) {
        if (item) {
          const composedValue = this.composeDisplayValue(this.bsModalRef.content.selectedData[0]);
          item.get(this.dictKeyValue).setValue(this.bsModalRef.content.selectedData[0]);
          item.value[this.dictDisplayValue] = this.displayBoth
            ? composedValue
            : selectedData[0]?.Name;
          item.controls[this.dictDisplayValue].value = item.value[this.dictDisplayValue];
        }
        this.fillLastItem();
        this.fa.markAsDirty();
      } else if (selectedData.length > 1) {
        for (let i = 0; i < selectedData.length; i++) {
          // Using spread operator to make sure we create a copy of the template
          const composedValue = this.composeDisplayValue(this.bsModalRef.content.selectedData[i]);
          this.fa.insert(index + i, this.fb.group({ ...this.templateItem }));
          this.fa.controls[index + i].get(this.dictKeyValue).setValue(selectedData[i]);
          this.fa.controls[index + i].value[this.dictDisplayValue] = this.displayBoth
            ? composedValue
            : selectedData[i]?.Name;
        }
        this.fa.markAsDirty();
        // Trigger change detection for OnPush components (e.g., Emergency Room)
        this.cdRef.markForCheck();
      }
      this.fa.patchValue(this.fa.value, { onlySelf: false, emitEvent: true });
      this.onChangeFn(this.fa.value);
      this.changed.emit(this.fa.value);
    });
  }

  /** generateIgnoreList - Loops through existing array to generate list of items to suppress from dictionary lookup.
   * @param fa - FormArray - List to get ignore vlaues from
   * @param index - number - Index of the form array to look at
   * @return array of OIDS to ignore.
   */
  protected generateIgnoreList(fa: UntypedFormArray, index: number): number[] {
    const ignoreList: number[] = [];
    for (let i = 0; i < fa.length; i++) {
      if (i !== index) {
        if (fa.value[i] && fa.value[i][this.dictKeyValue]?.OID) {
          ignoreList.push(fa.value[i][this.dictKeyValue]?.OID);
        }
      }
    }
    return ignoreList;
  }

  /** findDuplicates - Recalculates the duplicate tracking array - this.duplicateValue */
  private findDuplicates(): void {
    const dupObject = {};
    this.duplicateValue = [];
    // Fill Name (used for typeahead) with name from Object
    for (let i = 0; i < this.fa?.length; i++) {
      if (
        this.fa?.value?.[i]?.[this.dictKeyValue]?.OID !== undefined &&
        dupObject?.[this.fa?.value?.[i]?.[this.dictKeyValue]?.OID] !== undefined
      ) {
        this.duplicateValue[i] = 1;
        this.duplicateValue[dupObject[this.fa.value[i][this.dictKeyValue]?.OID]] = 1;
      } else {
        dupObject[this.fa?.value?.[i]?.[this.dictKeyValue]?.OID] = i;
      }
    }
  }

  public onInput(event, index: number): void {
    this.valueName = event.target.value?.trim();

    this.oidIgnoreList = this.generateIgnoreList(this.fa, index);
    this.getInputDetails(event);
  }

  /** onFocus is an event which manages updating the selected index
   * @param index is the index of the input control being selected.
   */
  private onFocus(index: number): void {
    this.selectedIndex = index;
  }

  /**
   * Making control is dirty when modifies
   */
  private setControlIsDirty(): void {
    if (this.controlForm.form) {
      this.fa.markAsDirty();
    }
  }

  getInputDetails(event) {
    this.tWidth = Math.max(event.srcElement?.clientWidth - 30, 270);
    const elemSides = event.target?.getBoundingClientRect();
    if (window.innerWidth - 15 < elemSides?.left + this.tWidth) {
      this.dictionaryDropdownLeftAlignment(
        '-' + (window.innerWidth - elemSides.right + (elemSides.left + this.tWidth - window.innerWidth) + 20) + 'px'
      );
    } else {
      this.dictionaryDropdownLeftAlignment('0px');
      this.typeAh.updateTypeAheadPosition();
    }
  }
}
