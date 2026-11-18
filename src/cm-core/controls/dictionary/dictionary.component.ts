import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  inject,
  Input,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import $ from 'jquery';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, take } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent, DictTerm_Ext } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { CommonDictionaryComponent, DictTermItem } from '../commondictionary.component';
import { DictionaryEnum } from '../../classes/dictionaries';

/** component declaration for the cm-dictionary control */
@Component({
  standalone: false,
  selector: 'cm-dictionary',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DictionaryComponent),
      multi: true,
    },
  ],
  templateUrl: './dictionary.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./dictionary.component.scss'],
})

/** Dictionary Component is a control which is used to manage dictionary type controls */
export class DictionaryComponent extends CommonDictionaryComponent implements ControlValueAccessor {
  /** private variable has been initialized to note when the control has its initial value set */
  private hasBeenInitialized = false;

  /** onfocus event is emitted when the dictionary control gets focus. */
  @Output() public onfocus: EventEmitter<void> = new EventEmitter();

  tWidth: number = 0;
  /** Open the typeahead above the input when there's no room below — see `Utilities.typeaheadDropup`. */
  dropup = false;

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  @ViewChild('typeahead') private typeahead: ElementRef;

  /** controlling if the tooltip container should not be attached to the body.
   * Used in case, to avoid tooltip conflicts with global styling
   */
  @Input() detachFromBody: boolean = false;
  /** when true, both the typeahead dropdown and the search modal show Description only (no Code column) */
  @Input() removeCode: boolean = false;
  /** placeholder text shown in the search input while no dictionary value is selected */
  @Input() placeholder: string = '';
  @Input() IsDisabledTooltip: boolean = false;
  @Input() IsDocUtilityScreen: boolean = false;
  /** when true, the search modal omits its `SmarTrackRules` Actions (Details) column — opt-in, off by default */
  @Input() hideLookupActions: boolean = false;
  /** Hides the dictionary search popup's Actions/Details column (user feedback — Rule & Indicator
   * Processing's term grid already has its own "View details" button next to this control, so the
   * popup's duplicate Details action is unwanted there; other callers keep the default). */
  @Input() hideActionsColumn: boolean = false;
  /** Options for the search popup's "Search By" dropdown. When left empty it falls back to
   * ['Description'] if `removeCode` is set, otherwise ['Code', 'Description'] (the long-standing
   * behaviour). A caller whose dictionary has no meaningful Code (e.g. the Rules-tab `Field name`
   * picker over the on-the-fly `FocusDefnConditions` dictionary) can pass ['Description'] explicitly,
   * and an explicit list always wins over `removeCode`.
   * Mirrors `cm-dictionarylocal`'s same-named input. */
  @Input() searchSelectors: string[] = [];

  private elementTODisaplay;
  /** autofocus attribute declaration */
  @HostBinding('attr.autofocus') protected autoFocus: string = null;
  /** autofocus setter */
  @Input()
  public set autofocus(value: string) {
    this.autoFocus = value;
    if (this.autofocus) {
      setTimeout(() => {
        this.typeahead.nativeElement.focus();
      }, 30);
    }
  }

  /** autofocus getter */
  public get autofocus() {
    return this.autoFocus;
  }

  /** Readonly controls the control's read only state. */
  @HostBinding('attr.readonly') readOnly: boolean = null;

  /** Readonly controls the control's read only state. */
  @Input()
  public set readonly(value: boolean) {
    this.pReadOnly = value;
    this.readOnly = value;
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
  public get readonly(): boolean {
    return this.pReadOnly;
  }

  /** Readonly controls the control's read only state. */
  private pReadOnly: boolean = null;
  private _valueNamePatient: string = '';
  @Input()
  set valueNamePatient(value: string) {
    this._valueNamePatient = value;
    this.valueName = value;
  }
  get valueNamePatient(): string {
    return this._valueNamePatient;
  }

  /** value input variable for the typeahead control */
  private _value: DictTermItem = null;

  /** value getter */
  public get value() {
    return this._value;
  }

  /** value setter.
   *
   * `@Input()` lives on the setter (not the `_value` field) so a one-way `[value]` template binding runs
   * this logic — composing `valueName`, the `[(ngModel)]` the visible input shows. When the alias sat on
   * `_value`, `[value]` wrote the field directly and never populated `valueName`, so a `[value]`-bound
   * control (the rule-builder's field-name pickers, which are computed getters rather than form controls)
   * rendered blank on entering edit mode even though the term was set. `formControlName` was unaffected —
   * it routes through `writeValue` → this setter — which is why every other dictionary usage worked. */
  @Input()
  public set value(val) {
    if (val === null) {
      val = { OID: 0, Name: '', Code: '' };
    }
    if (val.OID === 0 && !val.Name && !val.Code) {
      val = { OID: 0, Name: '', Code: '' };
    } // protect against a partial object, eq. {OID: 0} as present in ID TYPE Defaults — but not a
    // legitimate OID-less selection (e.g. Report/Document names), which DOES carry a Name/Code.

    let tChanged = false;
    if (this._value?.OID) {
      tChanged = val.OID?.toString() !== this._value.OID.toString();
    } else if (val.OID) {
      tChanged = true;
    }
    if (!tChanged) {
      // Fallback for OID-less terms (bare-text seeded, e.g. Report/Document names).
      tChanged = (val.Name ?? '') !== (this._value?.Name ?? '') || (val.Code ?? '') !== (this._value?.Code ?? '');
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
    /* Mirrors `cm-dictionarylocal`'s same override - a term's `DisplayValue` (populated on `parseDictionary`
     * only when `preferDisplayValue` is set, see `commondictionary.component.ts`) takes precedence over the
     * `composeValue`/`Name` text above. */
    if (this.preferDisplayValue && val?.DisplayValue) {
      this.valueName = val.DisplayValue;
    }

    if (this.valueName && this.dictionary === DictionaryEnum.CareManagementDocFunctions) {
      this.valueName = this.valueName.replace(/\s+(Entry|Inquiry)$/i, '').trim();
    }

    if (tChanged && this.onChangeFn) {
      this.onChangeFn(val);
    }

    if (!this.hasBeenInitialized && !this._value) {
      this.hasBeenInitialized = true;
    } else if (tChanged) {
      this.changed.emit(val);
    }

    if (this.onTouchedFn) {
      this.onTouchedFn();
    }
    this.cdr.detectChanges();
  }

  /** on change function used to change values on the control
   * @param event is the event function for the change which includes the new value for the function.
   */
  public onChange(event): void {
    this.value = event;
  }

  /** constructor for the dictionary component
   * @param dictionaryService is the service used to get dictionary information
   * @param modalService is the service used to manage the modal dialog
   */
  constructor(
    dictionaryService: DictionaryService,
    private modalService: BsModalService,
    private elementRef: ElementRef,
    private cdr: ChangeDetectorRef,
    public utils: Utilities,
    public typeAh: TypeaheadService
  ) {
    super(dictionaryService);
  }

  /** composeValue decides the value for the form field
   * @param value is the string for the dictionarylocal search fields.
   */
  private composeValue(value): string {
    if (this.displayFields) {
      let tempName = this.displayFields
        .map((field) => {
          if (value.hasOwnProperty(field)) {
            return value[field] as string;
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

  /** writeValue updates the value for the form
   * @param value is the JSON object for the dictionary control.
   */
  public writeValue(value): void {
    if (value !== undefined) {
      this.value = value;
    }
  }

  /** onSelect is the event which occurs when the typeahead is selected and the value for the control needs to be updated
   * @param event is the actual event which contains the value that needs to be updated
   */
  public onSelect(event: { item: DictTerm_Ext }): void {
    if (event?.item) {
      const item = event.item as DictTerm & { OriginalName?: string };
      if (this.dictionary === DictionaryEnum.CareManagementDocFunctions && item.OriginalName) {
        this.valueName = item.Name;
        this.onChange({ ...item, Name: item.OriginalName });
      } else {
        this.valueName = event.item.Name;
        this.onChange(event.item);
      }
      //if preferDisplayValue is true, then use DisplayValue for the valueName
      if (this.preferDisplayValue && event?.item?.DisplayValue) {
        this.valueName = event.item.DisplayValue;
      }
    } else {
      this.valueName = null;
      this.onChange({ OID: 0, Name: '', Code: '' });
      if (this.IsDocUtilityScreen) {
        return;
      }
    }

    this.cdr.detectChanges();
  }

  /** on blur event runs when the typeahead loses focus.  It updates the value if there is a matching criteria
   * so that if you have 1 value which matches in the criteria it automatically sets the value of the field to that match
   */
  public onBlur(event): void {
    if (
      this.typeahead.nativeElement.value === '' ||
      event?.relatedTarget?.name === 'btnCancel' ||
      this.noResult ||
      this.searching ||
      (!this.elementRef.nativeElement.contains(event?.relatedTarget) &&
        Number(this.value?.OID) === 0 &&
        this.typeahead.nativeElement.value)
    ) {
      if (this.searching) {
        this.setValueAfterSearch = true;
      }
      this.value = null;
    } else if (Number(this.value?.OID)) {
      // revert the value , if we do backspace on few char of selected dictionary text and click outside
      this.value = this._value;
    }
    this.blurred.emit();
    this.noResult = false; // Reset the no results flag
  }

  /** Open Dictionary Search opens up the dictionary search form popup dialog for a deeper search.
   * It then subscribes to the result of the popup and watches for changes to the value and manages updating the
   * dictionary control with that result.
   */
  public openDictionarySearch(_index?, _item?, seed?): void {
    // Wait for `beforeLookup` so the modal's first lookup can't race it; synchronous when unset. While it is
    // pending, ignore repeat clicks (one modal), and drop the open if the control is destroyed meanwhile.
    if (this.searchOpening) {
      return;
    }
    this.searchOpening = true;
    this.runBeforeLookup()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => (this.searchOpening = false))
      )
      .subscribe(() => this.showDictionarySearch(seed));
  }

  private searchOpening = false;
  private readonly destroyRef = inject(DestroyRef);

  private showDictionarySearch(seed?): void {
    // Only allow dictionary seed if it is different than the fully selected object.
    let mySeed = seed ?? this.typeahead.nativeElement.value;
    if (!seed && this.value) {
      if (
        mySeed === this.value.Name ||
        mySeed === this.value.Code ||
        mySeed === `${this.value.Code} ${this.value.Name}` ||
        mySeed === `${this.value.Code} ${this.value.DisplayValue}` ||
        mySeed === this.value.DisplayValue
      ) {
        mySeed = null;
      }
    }
    if (this.removeCode) {
      this.elementTODisaplay = { DisplayFields: 'Name' };
    } else {
      this.elementTODisaplay = {};
    }
    const selectionMode: 'single' | 'multiple' = 'single';

    const ignoreList =
      this.value &&
      (this.typeahead.nativeElement.value === this.value.Name ||
        this.typeahead.nativeElement.value === this.value.DisplayValue ||
        this.typeahead.nativeElement.value === this.composeValue(this.value))
        ? [...this.dictionaryFilter, this.value]
        : this.dictionaryFilter;

    const filter = this.filter ? this.filter : null;
    const showDeactivate = this.showDeactivate ? this.showDeactivate : false;
    const filterParameter = this.filterParameter ? this.filterParameter : null;
    const functionCode = this.functionCode ? this.functionCode : null;

    // get the field label text dynamically if not passed as Input.
    // resolve into a local — never cache the scrape onto the Input, or a recycled
    // grid row keeps showing the label captured on its first open
    let fieldLabelText = this.fieldLabelText;
    if (!fieldLabelText) {
      const elementSelector$: Element = $(this.elementRef?.nativeElement)?.get(0);
      fieldLabelText = Utilities.getFieldLabelText(elementSelector$);
    }

    const CODE_FIRST_INDICES = new Set(['Code', 'CodeName']);
    const searchSelectorsList = this.searchSelectors?.length
      ? [...this.searchSelectors]
      : this.removeCode
        ? ['Description']
        : ['Code', 'Description'];
    let initialSearchBy = CODE_FIRST_INDICES.has(this.searchIndices as string) ? 'Code' : 'Description';
    // Never preselect a Search By option the dropdown doesn't offer.
    if (!searchSelectorsList.includes(initialSearchBy)) {
      initialSearchBy = searchSelectorsList[0];
    }
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: this.dictionaryList[this.dictionary],
        lookuptitle: this.lookuptitle,
        fieldLabelText,
        seedValue: mySeed,
        selectionMode,
        searchSelectors: searchSelectorsList,
        dictSearchBy: initialSearchBy,
        ignoreList,
        addlParams: this.addPayerAndContext(this.elementTODisaplay),
        filter,
        filterParameter,
        functionCode,
        showDeactivate,
        /* Mirrors `cm-dictionarylocal`'s same option - without it, `DictLookupComponent` never emits a
         * `DisplayValue` on the rows picked from the deep-search modal, so a term selected there would
         * fall back to `Name` even though the typeahead's own results (via `parseDictionary`) carry it. */
        preferDisplayValue: this.preferDisplayValue,
        showIndicatorDetails: this.showIndicatorDetails,
        hideActionsColumn: this.hideActionsColumn,
        // Locally-sourced terms the caller wants merged into the server results — e.g. the Rules-tab
        // `Field name` picker's fields added on the Fields tab this session but not yet saved, which are
        // absent from the server-staged dictionary until a save re-stages it. The typeahead path already
        // merges these (`CommonDictionaryComponent.mergeExtraLocalTerms`); forwarding them here gives the
        // search-modal path the same live-added terms.
        extraLocalTerms: this.extraLocalTerms,
        hideActions: this.hideLookupActions,
        // Pinned Begin/End terms (see `CommonDictionaryComponent.leadingTerms`), so the search modal orders
        // the list the same way the typeahead does.
        leadingTerms: this.leadingTerms,
        trailingTerms: this.trailingTerms,
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const openedModalRef = this.bsModalRef;
    openedModalRef.onHide.pipe(take(1)).subscribe(() => {
      if (openedModalRef.content?.selectedData?.length === 1) {
        this.value = openedModalRef.content.selectedData[0];
      } else if (Number(this.value?.OID) === 0) {
        //typed and then clicked magnify icon but closed the modal without selecting the value
        //clearing the text by calling value setter
        this.value = null;
        this.typeahead.nativeElement.focus();
      }
    });
  }

  /** event emitter for onFocus event */
  public onFocus(event): void {
    this.onfocus.emit(event);
  }

  /**
   * typeaheadNoResults event sets the no result variable for the control based on what the user types in the field
   * @param event is the actual event from the UI
   */
  public typeaheadNoResults(event): void {
    this.noResult = event && this.typeahead.nativeElement.value !== '';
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
