import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import escapeStringRegexp from 'escape-string-regexp';
import $ from 'jquery';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { take } from 'rxjs/operators';
import { getStyledText, Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictTerm, UIUXPatRegIDTypes } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { Dictionaries, DictLookupAndLookupResults } from '../../classes/dictionaries';
import { DictTermItem } from '../commondictionary.component';

/** component declaration for the cm-dictionarylocal control */
@Component({
  standalone: false,
  selector: 'cm-dictionarylocal',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DictionaryLocalComponent),
      multi: true,
    },
  ],
  templateUrl: './dictionarylocal.component.html',
  styleUrls: ['./dictionarylocal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** DictionaryLocalComponent is a control which is used to manage data from non dictionary data sources as dictionaries */
export class DictionaryLocalComponent implements ControlValueAccessor, OnDestroy, OnInit, AfterViewChecked {
  /** bsModalRef is the modal object reference used to manage the popup dictionary search form */
  bsModalRef: BsModalRef;
  /** private variable hasBeenInitialized to note when the control has its initial value set */
  private hasBeenInitialized = false;
  /** valueName is the identifier which denotes what type of control value this control holds */
  valueName = null;
  /** dictData holds the result array from the dictionary object passed into the control */
  dictDataResults = [];
  /** typeaheadResults are the filtered list of typeahead items for use in this dictionary */
  typeaheadResults = [];
  /** hasDetailedDictionary determines if we display the extra dictionary fields in the typeahead */
  hasDetailedDictionary = false;
  /** noResult determines if there is a result */
  noResult = false;

  /** does control have any data in it, value or typeahead */
  public haveData = false;
  tWidth: number = 0;
  /** Open the typeahead above the input when there's no room below — see `Utilities.typeaheadDropup`. */
  dropup = false;

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  /** getStyledText function to be local so that template can use it */
  getStyledText = getStyledText;

  /** Mapped function to calculate width of typeahead drop down */
  typeAheadWidth = Utilities.typeAheadWidth;

  /** ForceLocalLookup Overrides Max Length check and forces a lookup to use the local dataset */
  @Input() forceLocalLookup = false;

  /** displayFields is an array of strings used to compose the selected dictionary item before displaying it on input
   * Ex: ['Name'], or ['Code','Name']
   */
  @Input() displayFields;

  /** searchFields is an array of strings containing fields in the typeahead to search for a matching value.
   *  Defaults to "['Code', 'Name']"
   */
  @Input() searchFields = ['Code', 'Name'];

  /** searchSelectors is an array of strings used for the "Search By" dropdown options in the dictionary modal.
   * Defaults to ['Code', 'Description'] if not provided.
   * Configure this property with the appropriate search options for specific component.
   */
  @Input() searchSelectors: string[] = ['Code', 'Description'];

  /** display both displayFields on select */
  @Input() displayBoth = false;

  /** when true, prefer the dictionary entry's DisplayValue field over Description when composing the display name */
  @Input() preferDisplayValue = false;

  /** dictionary title  */
  @Input() lookuptitle: string;

  /** field Label Text*/
  @Input() fieldLabelText: string;

  /** onfocus event used for when the control gets focus. */
  @Output() onfocus: EventEmitter<void> = new EventEmitter();
  /** onblur event in case of blur */
  @Output() onfieldBlur: EventEmitter<void> = new EventEmitter();

  /** autofocus attribute declaration */
  @HostBinding('attr.autofocus') autoFocus = null;

  /** autofocus setter */
  @Input()
  set autofocus(value: string) {
    this.pAutofocus = value;
    this.autoFocus = value;
    if (this.autofocus) {
      setTimeout(() => {
        this.typeahead.nativeElement.focus();
      }, 30);
    }
  }

  /** autofocus getter */
  get autofocus() {
    return this.pAutofocus;
  }

  /** autofocus private declaration */
  private pAutofocus = '';

  /** container attribute declaration - this is used to determine what HTML object will hold the typeahead dropdown */
  @HostBinding('attr.container') Container = null;

  /** container setter */
  @Input()
  set container(value: string) {
    this.pContainer = value;
    this.Container = value;
  }

  /** container getter */
  get container() {
    return this.pContainer;
  }

  /** container private declaration */
  private pContainer = '';

  /** Readonly controls the control's read only state. */
  @HostBinding('attr.readonly') readOnly = null;

  /** Readonly controls the control's read only state. */
  @Input()
  set readonly(value: boolean) {
    this.pReadOnly = value;
    this.readOnly = value;
    this.rf.detectChanges();
    if (value) {
      setTimeout(() => {
        this.typeahead.nativeElement.setAttribute('readonly', 'readonly');
      }, 30);
    } else {
      setTimeout(() => {
        if (this.typeahead.nativeElement.hasAttribute('readonly')) {
          this.typeahead.nativeElement.removeAttribute('readonly');
        }
      }, 30);
    }
  }

  /** Readonly controls the control's read only state. */
  get readonly() {
    return this.pReadOnly;
  }

  /** Readonly controls the control's read only state. */
  private pReadOnly: boolean = null;

  /** dictData attribute declaration */
  @HostBinding('attr.dictdata') dictData = null;

  /** dictdata setter */
  @Input()
  set dictdata(value: DictLookupAndLookupResults | UIUXPatRegIDTypes) {
    this.pdictData = value;
    this.dictData = value;
    this.dictDataResults = null;
    if (value) {
      if (value.Results?.Results) {
        this.dictDataResults = Dictionaries.parseDictionary(value.Results, undefined, this.preferDisplayValue);
      }

      if (this.dictDataResults) {
        // Sort so that Code matches come out on top.
        this.dictDataResults.sort(this.compareCode);
        this.updateTypeAheadList();
      }
    }
  }

  /** dictdata getter */
  get dictdata(): DictLookupAndLookupResults | UIUXPatRegIDTypes {
    return this.pdictData;
  }

  /** dictdata private declaration */
  private pdictData: DictLookupAndLookupResults = null;

  /** dictionaryFilter attribute declaration */
  @HostBinding('attr.dictionaryFilter') DictionaryFilter = [];

  /** dictionaryFilter setter */
  @Input()
  set dictionaryFilter(value: DictTermItem[]) {
    this.pDictionaryFilter = value;
    this.DictionaryFilter = value;
    this.updateTypeAheadList();
  }

  /** dictionaryFilter getter */
  get dictionaryFilter() {
    return this.pDictionaryFilter;
  }

  /** dictionaryFilter local storage variable */
  private pDictionaryFilter: DictTermItem[] = [];

  /** cmClass attribute declaration */
  @HostBinding('attr.cmclass') cmClass: string = null;

  /** cmClass setter */
  @Input()
  set cmclass(value: string) {
    this.pcmClass = value;
    this.cmClass = value;
    this.rf.detectChanges();
  }

  /** cmClass getter */
  get cmclass() {
    return this.pcmClass;
  }

  /** cmClass local storage variable */
  private pcmClass: string = null;

  /** disabled attribute declaration */
  @HostBinding('attr.disabled') Disabled = null;

  /** disabled setter */
  @Input()
  set disabled(value: boolean) {
    if (this.pDisabled !== value) {
      this.pDisabled = value;
      this.Disabled = value;

      this.rf.detectChanges();
    }
  }

  /** disabled getter */
  get disabled() {
    return this.pDisabled;
  }

  /** disabled local storage variable */
  private pDisabled: boolean = null;

  /** tab index attribute */
  @HostBinding('attr.tabIDX') Tabindex = null;

  /** tab index setter */
  @Input()
  set tabIDX(value: boolean) {
    this.pTabIDX = value;
    this.Tabindex = value;
  }

  /** tab index getter */
  get tabIDX() {
    return this.pTabIDX;
  }

  /** tab index local storage variable */
  private pTabIDX: boolean = null;

  /** changed event emitter used to ensure that the control manages changed state events. */
  @Output() changed: EventEmitter<DictTermItem> = new EventEmitter();

  /** View Child for the control which refers to the typeahead component which is the main part of this control.
   * It allows for undocumented events to be directly applied to this control element.
   */
  @ViewChild('typeahead') typeahead: ElementRef;

  /** value input variable for the typeahead control */
  // eslint-disable-next-line @typescript-eslint/naming-convention, no-underscore-dangle, id-blacklist, id-match
  _value: DictTermItem = null;

  /** value getter */
  get value() {
    return this._value;
  }

  /** value setter.
   *
   * `@Input()` lives on the setter (not the `_value` field) so a one-way `[value]` template binding runs
   * this logic — composing `valueName`, the `[(ngModel)]` the visible input shows. When the alias sat on
   * `_value`, `[value]` wrote the field directly and never populated `valueName`, so a `[value]`-bound
   * control (the rule-builder's action field-pickers, computed getters rather than form controls) rendered
   * blank on entering edit mode even though the term was set. `formControlName` was unaffected — it routes
   * through `writeValue` → this setter — which is why every other dictionary usage worked. */
  @Input()
  set value(val) {
    if (val === null) {
      val = { OID: 0, Name: '', Code: '' };
      if (this.typeahead?.nativeElement?.value) {
        this.typeahead.nativeElement.value = '';
      }
    }
    if (val.OID === 0) {
      val = { OID: 0, Name: '', Code: '' };
    } // protect against a partial object, eq. {OID: 0} as present in ID TYPE Defaults

    let tChanged = false;
    if (this._value?.OID) {
      tChanged = val.OID?.toString() !== this._value.OID.toString();
    } else if (val.OID) {
      tChanged = true;
    }
    this._value = val;
    // fix the dictionary value
    if (val.Name) {
      this.valueName = this.composeValue(val);
    } else if (val.label) {
      this.valueName = val.label;
    } else if (val.NonPatientName) {
      this.valueName = val.NonPatientName;
    } else {
      this.valueName = null;
    }
    if (this.preferDisplayValue && val?.DisplayValue) {
      this.valueName = val.DisplayValue;
    }
    if (tChanged) {
      this.onChangeFn(val);
      this.changed.emit(val);
    }

    this.onTouchedFn();

    this.rf.detectChanges();
  }

  /** on change function used to change values on the control
   * @param event is the event function for the change which includes the new value for the function.
   */
  public onChange(event) {
    this.value = event;
  }

  /** constructor for the dictionarylocal component
   * @param modalService is the service used to manage the modal dialog
   * @param authService is the Authorization service, used to get dictionary lookup data
   */
  constructor(
    private rf: ChangeDetectorRef,
    private modalService: BsModalService,
    public authService: AuthenticationService,
    private elementRef: ElementRef,
    public utils: Utilities,
    public typeAh: TypeaheadService
  ) {
    this.rf.detach();
  }

  ngAfterViewChecked() {
    this.rf.detectChanges();
  }

  /** Initializes control, loads the state for the detailed dictionary setting */
  ngOnInit() {
    this.rf.detectChanges();
  }

  /** registerOnTouched event registers the on touched event for the control accessor
   * @param fn is the function that is being registered
   */

  /** register the on touched function */
  public onTouchedFn = () => {};

  /** register the on change function */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public onChangeFn = (value) => {};

  /** registerOnChange event registers the on change event for the control accessor
   * @param fn is the function that is being registered
   */
  public registerOnChange(fn) {
    this.onChangeFn = fn;
  }
  public registerOnTouched(fn) {
    this.onTouchedFn = fn;
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** writeValue updates the value for the form
   * @param value is the JSON object for the dictionarylocal control.
   */
  writeValue(value) {
    if (value) {
      this.value = value;
    }
  }

  /** composeValue decides the value for the form field
   * @param value is the string for the dictionarylocal search fields.
   */
  composeValue(value): string {
    if (this.displayFields) {
      let tempName: string = this.displayFields
        .map((field) => {
          if (value) {
            if (value.hasOwnProperty(field)) {
              return value[field] as string;
            }
          }
        })
        .join(' ');
      if (tempName === ' ') {
        tempName = '';
      }

      if (tempName.split(' ')[0] && tempName.split(' ')[1] && tempName.split(' ')[0] === tempName.split(' ')[1]) {
        tempName = tempName.split(' ').slice(1).join(' ');
        if (tempName === ' ') {
          tempName = '';
        }
        return tempName;
      } else {
        return tempName;
      }
    } else {
      return value.Name as string;
    }
  }
  /**
   * typeaheadNoResults event sets the no result variable for the control based on what the user types in the field
   * @param event is the actual event from the UI
   */
  typeaheadNoResults(event) {
    this.noResult = event && this.typeahead.nativeElement.value !== '';
  }

  /** onSelect is the event which occurs when the typeahead is selected and the value for the control needs to be updated
   * @param event is the actual event which contains the value that needs to be updated
   */
  onSelect(event) {
    if (event?.item) {
      this.valueName = event.item.Name;
      //if preferDisplayValue is true, then use DisplayValue for the valueName
      if (this.preferDisplayValue && event?.item?.DisplayValue) {
        this.valueName = event.item.DisplayValue;
      }
      this.haveData = true;
      this.onChange(event.item);
    } else {
      this.haveData = false;
      this.onChange(event);
    }
    this.rf.detectChanges();
  }

  /** on blur event runs when the typeahead loses focus.  It updates the value if there is a matching criteria
   * so that if you have 1 value which matches in the criteria it automatically sets the value of the field to that match
   * The quickest way to determine if the strings match exactly is localeCompare; the quickest way to determine partial
   * match is by using regex and match
   */
  onBlur() {
    this.onfieldBlur.emit();
    let partialMatchCount = 0;
    let partialMatch = null;
    this.noResult = false; // reset the no results flag
    const mySeed = this.typeahead.nativeElement.value;
    if (mySeed === '') {
      if (!(this._value?.OID === 0)) {
        this.value = null;
      }
    } else {
      let myValue = '';
      if (this.value) {
        myValue = this.value.Name || this.value.Code;
      }

      const mySeedRegex = RegExp(escapeStringRegexp(mySeed), 'i');

      // If I have a seed but it does not exactly match the database value name but matches on case insensitive search
      if (mySeed !== myValue && mySeed.localeCompare(myValue, undefined, { sensitivity: 'accent' }) === 0) {
        this.value = myValue as DictTermItem;
      } else if ((mySeed && !this.value) || mySeed.localeCompare(myValue, undefined, { sensitivity: 'accent' }) !== 0) {
        // If I have a seed value and the object is not set OR the seed does not match the loaded parameter (case insensitive)
        for (let i = 0; i < this.dictDataResults?.length; i++) {
          // Loop through and find a case insensitive exact match on the term.
          if (mySeed.localeCompare(myValue, undefined, { sensitivity: 'accent' }) === 0) {
            this.value = this.dictDataResults[i];
            // Do not want to hit partial match logic if we have an exact match.
            partialMatchCount = 0;
            i = this.dictDataResults.length;
          } else {
            // Count partial matches
            const comparetext = this.dictDataResults[i].Name as string;
            if (comparetext.match(mySeedRegex) !== null) {
              partialMatchCount += 1;
              partialMatch = this.dictDataResults[i];
              if (partialMatchCount > 1) {
                i = this.dictDataResults.length;
              }
            }
          }
        }
        if (partialMatchCount === 1) {
          // Only one partial match was found, match the typeahead to that value.
          this.value = partialMatch;
        } else {
          // there was multiple matches but nothing selected - set the value back to its original value - this calls the setter for the object
          this.value = this.value;
        }
      }
    }
  }

  /** Open Dictionary Search opens up the dictionary search form popup dialog for a deeper search.
   * It then subscribes to the result of the popup and watches for changes to the value and manages updating the
   * dictionary control with that result.
   */
  openDictionarySearch() {
    // Only allow dictionary seed if it is different than the fully selected object.
    let mySeed = this.typeahead.nativeElement.value;
    if (this.value) {
      if (
        mySeed === this.value.Name ||
        mySeed === this.value.Code ||
        mySeed === `${this.value.Code} ${this.value.Name} ${this.value.DisplayValue}` ||
        mySeed === this.value.DisplayValue
      ) {
        mySeed = null;
      }
    }

    let ignoreList = this.dictionaryFilter;
    if (
      this.value &&
      (this.typeahead.nativeElement.value === this.value.Name ||
        this.typeahead.nativeElement.value === this.value.DisplayValue ||
        this.typeahead.nativeElement.value === this.composeValue(this.value))
    ) {
      ignoreList = [...ignoreList, this.value];
    }

    const localDataSearch =
      this.forceLocalLookup || this.dictData?.Results.NumResults < this.authService.Config.DictLookupMaxToReturn
        ? true
        : false;
    const data =
      this.forceLocalLookup || this.dictData?.Results.NumResults < this.authService.Config.DictLookupMaxToReturn
        ? this.dictData?.Results
        : [];

    // get the field label text dynamically if not passed as Input
    if (!this.fieldLabelText) {
      const elementSelector$: Element = $(this.elementRef?.nativeElement)?.get(0);
      this.fieldLabelText = Utilities.getFieldLabelText(elementSelector$);
    }

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: this.dictData?.DictNum,
        lookuptitle: this.lookuptitle ? this.lookuptitle : this.dictData?.Results?.Title ? '' : 'ID Type',
        fieldLabelText: this.fieldLabelText,
        seedValue: mySeed,
        selectionMode: 'single',
        searchSelectors: this.searchSelectors,
        ignoreList,
        localDataSearch,
        data,
        preferDisplayValue: this.preferDisplayValue,
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const openedModalRef = this.bsModalRef;
    openedModalRef.onHide.pipe(take(1)).subscribe(() => {
      if (openedModalRef.content?.selectedData?.length === 1) {
        this.value = openedModalRef.content.selectedData[0];
      } else {
        this.value = this.value;
      }
    });
  }

  /** event emitter for onFocus event */
  onFocus(event) {
    this.onfocus.emit(event);
    this.haveData = this.typeahead?.nativeElement?.value?.trim()?.length > 0 || this.value?.Name?.length > 0;
    this.rf.detectChanges();
  }

  /** sets disabled state when using reactive forms */
  setDisabledState(isDisabled: boolean) {
    this.disabled = isDisabled;
  }

  /** getColumnHeaders - Used by typeahead lookup to format previews for each entry */
  getColumnHeaders(): string {
    if (this.dictData) {
      if (this.dictData.ColumnHeaders) {
        return this.dictData.ColumnHeaders as string;
      }
    }
    return this.displayFields as string;
  }

  /** update type ahead list will update the typeahead list - critical when using the ignore list. */
  updateTypeAheadList() {
    if (this.dictDataResults) {
      const temp = this.dictDataResults.slice();
      if (this.dictionaryFilter) {
        if (this.dictionaryFilter.length) {
          for (let filter of this.dictionaryFilter) {
            const index = temp.findIndex((obj) => obj.OID === filter.OID);
            temp.splice(index, 1);
          }
        }
      }
      this.typeaheadResults = temp;
    } else {
      this.typeaheadResults = null;
    }
  }

  /** Compare Dictionary Items by Code
   * @param a DictTerm
   * @param b DictTerm
   */
  compareCode(a: DictTerm, b: DictTerm) {
    return a.Code < b.Code ? -1 : a.Code > b.Code ? 1 : 0;
  }

  /** onKeydown tracks keyboard events in the Dictionary control.
   * @param event keyboard event
   */
  onKeydown(event) {
    let key = '';
    let matchText = '';
    if (event.key.length === 1) {
      key = event.key;
      matchText = this.typeahead.nativeElement.value.trim() + key.trim();
    }

    this.haveData = matchText.length > 0;
    this.rf.detectChanges();

    if (this.typeaheadResults) {
      const match = this.typeaheadResults.find(
        (x) => x.Code?.toLowerCase() === matchText.toLowerCase() || x.Name?.toLowerCase() === matchText.toLowerCase()
      );
      if (match) {
        const uniqueSet = new Set([match, ...this.typeaheadResults]);
        this.typeaheadResults = [...uniqueSet];
      }
    }
  }

  getInputDetails(event) {
    this.tWidth = Math.max(event.srcElement?.clientWidth - 30, 270);
    const elemSides = event.target?.getBoundingClientRect();
    this.dropup = Utilities.typeaheadDropup(elemSides);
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
