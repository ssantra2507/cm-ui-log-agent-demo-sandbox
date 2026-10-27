import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostBinding,
  Input,
  input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  DictDisplayFields,
  DictFilter,
  DictLookupParameters,
  DictLookupResults,
  DictSearchIndices,
  DictTerm,
  MidasFunctions,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { forkJoin, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DictionaryService } from 'src/cm-services/public-api';
import { Dictionaries, DictionaryEnum, DictionaryConfigs } from '../classes/dictionaries';
import { getStyledText, Utilities } from '../classes/utilities';

export interface DictTermItem extends DictTerm {
  label?: string;
  NonPatientName?: string;
  DisplayValue?: string;
}

@Component({
  standalone: false,
  selector: 'common-dictionary-component',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export abstract class CommonDictionaryComponent implements OnInit, OnDestroy {
  /** bsModalRef is a pointer to the modal dialog which will be used as a popup search form for dictioary values */
  protected bsModalRef: BsModalRef;
  /** dictData holds the observable that subscribes to async dictionary calls to Cache dictionary */
  public dictData: Observable<DictTerm[]>;
  /** dictionary list is the object version of the dictionary enumeration */
  protected dictionaryList = DictionaryEnum;
  /** column Headers used for identifying the columns to display */
  protected columnHeaders: string[] = null;

  /** column widths in px used for identifying the columns to display */
  protected columnWidths: number[] = null;

  /** hasDetailedDictionary determines if we display the extra dictionary fields in the typeahead */
  protected hasDetailedDictionary = false;

  protected searching = false;
  /** value name is the identifier which denotes what type of control value this control holds */
  public valueName = null;

  /** noResult determines if there is a result */
  public noResult = false;

  /** displayFields is used to compose the selected dictionary item before displaying it on input */
  @Input() public displayFields = ['Name'];

  /** when true, prefer the dictionary entry's `DisplayValue` field over `Name` when composing the
   *  display name - matches `cm-dictionarylocal`'s `preferDisplayValue`, for consumers of this
   *  server-searched dictionary control that need the same precedence. */
  @Input() public preferDisplayValue = false;

  @Input() fetch; /** Fetch all data rather then search column code/description */
  @Input() IndexExactMatch;

  /**
   * requestDisplayFields sets DictLookupParameters.DisplayFields on the lookup request itself
   * (distinct from displayFields above, which only composes the display label). getDictionary
   * otherwise hardcodes DisplayFields=DefaultValue. Needed for the provider lookup, where
   * DisplayFields=ProviderLookup makes the OID come back as the ProvOID.
   */
  @Input() public requestDisplayFields: DictDisplayFields = null;

  /** getStyledText function to be local so that template can use it */
  protected getStyledText = getStyledText;

  /** Mapped function to calculate width of typeahead drop down */
  protected typeAheadWidth = Utilities.typeAheadWidth;

  /** changed event emitter used to ensure that the control manages changed state events. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() public changed: EventEmitter<any> = new EventEmitter();

  /** blurred event emitter used to ensure that the control manages blurred state events. */
  @Output() public blurred: EventEmitter<void> = new EventEmitter();

  protected setValueAfterSearch = false;

  /** View Child for the control which refers to the typeahead component which is the main part of this control.
   * It allows for undocumented events to be directly applied to this control element.
   */

  @Input() public fieldLabelText: string;

  /** dictionary title */
  @Input() public lookuptitle: string;

  /** contextdate attribute declaration used for DRG filtering */
  @HostBinding('attr.contextdate') protected _contextDate: string = null;

  /** contextdate setter */
  @Input()
  public set contextdate(value: string) {
    this._contextDate = value;
  }

  /** contextdate getter */
  public get contextdate(): string {
    return this._contextDate;
  }

  /** payer attribute declaration used for DRG filtering */
  @HostBinding('attr.payer') protected _payer: number = null;

  /** payer setter */
  @Input()
  public set payer(value: number) {
    this._payer = value;
  }

  /** payer getter */
  public get payer(): number {
    return this._payer;
  }
  /** maxToReturn attribute declaration */
  readonly maxToReturn = input<number>(null);
  @HostBinding('attr.maxToReturn')
  protected get _maxToReturn() {
    return this.maxToReturn();
  }

  /** dictionary attribute declaration */
  @HostBinding('attr.dictionary') protected _dictionary: string = null;

  /** dictionary setter */
  @Input()
  public set dictionary(value: string) {
    this._dictionary = value;
  }

  /** dictionary getter */
  public get dictionary(): string {
    return this._dictionary;
  }

  /** dictLookupID attribute declaration */
  @HostBinding('attr.dictLookupID') protected _dictLookupID: string = '';

  /** dictLookupID setter */
  @Input()
  public set dictLookupID(value: string) {
    this._dictLookupID = value;
  }

  /** dictLookupID getter */
  public get dictLookupID(): string {
    return this._dictLookupID;
  }

  /** dictEncounterOID attribute declaration */
  @HostBinding('attr.dictEncounterOID') protected _dictEncounterOID: number = 0;

  /** dictEncounterOID setter */
  @Input()
  public set dictEncounterOID(value: number) {
    this._dictEncounterOID = value;
  }

  /** dictEncounterOID getter */
  public get dictEncounterOID(): number {
    return this._dictEncounterOID;
  }

  /** dictEncounterOID attribute declaration */
  @HostBinding('attr.UserOID') protected _dictUserOID: number = 0;

  /** dictEncounterOID setter */
  @Input()
  public set dictUserOID(value: number) {
    this._dictUserOID = value;
  }

  /** dictEncounterOID getter */
  public get dictUserOID(): number {
    return this._dictUserOID;
  }

  /** dictSortID attribute declaration */
  @HostBinding('attr.dictSortID') protected _dictSortID: string = '';

  /** dictSortID  setter */
  @Input()
  public set dictSortID(value: string) {
    this._dictSortID = value;
  }

  /** dictSortID  getter */
  public get dictSortID(): string {
    return this._dictSortID;
  }

  /** dictionaryFilter attribute declaration */
  @HostBinding('attr.dictionaryFilter') protected _dictionaryFilter: [] = [];

  /** dictionaryFilter setter */
  @Input()
  public set dictionaryFilter(value: []) {
    this._dictionaryFilter = value;
  }

  /** dictionaryFilter getter */
  public get dictionaryFilter() {
    return this._dictionaryFilter;
  }

  /** tab index attribute */
  @HostBinding('attr.tabIDX') protected _tabindex: number = null;

  /** tab index setter */
  @Input()
  public set tabIDX(value: number) {
    this._tabindex = value;
  }

  /** tab index getter */
  public get tabIDX() {
    return this._tabindex;
  }

  /** disabled attribute declaration used for DRG filtering */
  @HostBinding('attr.disabled') protected _disabled = false;
  /** disabled setter */
  @Input()
  public set disabled(value: boolean) {
    this._disabled = value;
  }
  /** disabled getter */
  public get disabled() {
    return this._disabled;
  }

  /** OidIgnoreList contains all the open items worklist oids we need to filter out */
  @HostBinding('attr.oidIgnoreList') protected _oidIgnoreList: number[] = null;
  /** OidIgnoreList setter */
  @Input()
  public set oidIgnoreList(value) {
    this._oidIgnoreList = value;
  }

  /** OidIgnoreList getter */
  public get oidIgnoreList() {
    return this._oidIgnoreList;
  }

  /** filter attribute declaration */
  @HostBinding('attr.filter') protected _filter: DictFilter = null;
  /** filter setter */
  @Input()
  public set filter(value: DictFilter) {
    this._filter = value;
  }

  /** filter getter */
  public get filter(): DictFilter {
    return this._filter;
  }
  @HostBinding('attr.dictInput') protected _dictInput: string = '';
  @Input()
  public set dictInput(value: string) {
    this._dictInput = value;
  }

  /** dictEncounterOID getter */
  public get dictInput(): string {
    return this._dictInput;
  }
  /** filterParameter attribute declaration */
  @HostBinding('attr.filterParameter') protected _filterParameter: string = null;
  /** Show deactivate attribute declaration */
  @HostBinding('attr.showDeactivate') protected _showDeactivate: boolean = false;

  /** filterParameter setter */
  @Input()
  public set filterParameter(value: string) {
    this._filterParameter = value;
  }

  /** filterParameter getter */
  public get filterParameter(): string {
    return this._filterParameter;
  }

  /** show deactivate setter */
  @Input()
  public set showDeactivate(value: boolean) {
    this._showDeactivate = value;
  }

  /** show deactivate getter */
  public get showDeactivate(): boolean {
    return this._showDeactivate;
  }
  /**
   * dictDisplayFields — the Cache `DisplayFields` set to request for this control's lookup.
   *
   * `dictionary.service.ts`:70 defaults every lookup to `DefaultValue`, which makes Cache return the
   * generic `Code`/`Description` column pair. Legacy sets this per lookup control
   * (`ReporTrackGroupDefn.vb`:72 `DictDisplayFields.Name`, :241 `DictDisplayFields.ReporTrackNameTracer`),
   * and the set chosen decides both the columns and their headers, so a control whose legacy counterpart
   * asked for a named set has to ask for the same one or its lookup grid shows the right data under the
   * wrong headings. Left null the existing `DefaultValue` behaviour is unchanged for every other caller.
   */
  @HostBinding('attr.dictDisplayFields') protected _dictDisplayFields: DictDisplayFields = null;

  /** dictDisplayFields setter */
  @Input()
  public set dictDisplayFields(value: DictDisplayFields) {
    this._dictDisplayFields = value;
  }

  /** dictDisplayFields getter */
  public get dictDisplayFields(): DictDisplayFields {
    return this._dictDisplayFields;
  }

  /** functionCode attribute declaration */
  @HostBinding('attr.functionCode') protected _functionCode: MidasFunctions = null;

  /** functionCode setter */
  @Input()
  public set functionCode(value: MidasFunctions) {
    this._functionCode = value;
  }

  /** functionCode getter */
  public get functionCode(): MidasFunctions {
    return this._functionCode;
  }

  /** searchIndices attribute declaration */
  @HostBinding('attr.searchIndices') protected _searchIndices: DictSearchIndices = null;

  /** searchIndices setter */
  @Input()
  public set searchIndices(value: DictSearchIndices) {
    this._searchIndices = value;
  }

  /** searchIndices getter */
  public get searchIndices(): DictSearchIndices {
    return this._searchIndices;
  }

  /** sortColumnDirection attribute declaration */
  @HostBinding('attr.sortColumnDirection') protected _sortColumnDirection: SortColumnDirection = null;

  /** sortColumnDirection setter */
  @Input()
  public set sortColumnDirection(value: SortColumnDirection) {
    this._sortColumnDirection = value;
  }

  /** sortColumnDirection getter */
  public get sortColumnDirection(): SortColumnDirection {
    return this._sortColumnDirection;
  }

  /** cmClass attribute declaration */
  @HostBinding('attr.cmclass') protected _cmclass: string = null;

  /** cmClass setter */
  @Input()
  public set cmclass(value: string) {
    this._cmclass = value;
  }

  /** cmclass getter */
  public get cmclass(): string {
    return this._cmclass;
  }

  /** constructor for the dictionary component
   * @param dictionaryService is the service used to get dictionary information
   * @param modalService is the service used to manage the modal dialog
   */
  constructor(private dictionaryService: DictionaryService) {
    this.dictData = new Observable((observer) => {
      if (this.valueName === '') {
        observer.next([]);
      } else {
        this.searching = true;
        this.setValueAfterSearch = false;
        let latestSearch = this.valueName;
        this.getDictionaryAsObservable(this.valueName).subscribe(
          (result: DictTerm[]) => {
            this.searching = false;
            if (result) {
              /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
              if (this.dictionary === 'Favorites') {
                result = this.dictionaryService.updateFavoriteList(result, 'Code', 'Name');
              }
              /**End */
              if (this.dictionary === DictionaryEnum.CareManagementDocFunctions) {
                result = result.map((item) => ({
                  ...item,
                  OriginalName: item.Name,
                  Name: item.Name?.replace(/\s+(Entry|Inquiry)$/i, '')?.trim(),
                }));
              }
              if (this.setValueAfterSearch) {
                if (result.length === 1) {
                  this.onSelect({ item: result[0] });
                  throw new Error();
                } else {
                  this.openDictionarySearch(null, null, latestSearch);
                }
              } else {
                observer.next(result);
              }
            } else {
              observer.next([]);
            }
          },
          (error) => {
            this.searching = false;
            throw error;
          }
        );
      }
    });
  }

  public abstract onSelect(event: { item: DictTerm }, control?: AbstractControl): void;

  public abstract openDictionarySearch(index?, item?, seed?): void;

  /** Destroy method clears anything that needs to go away when the page closes */
  public ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** Initializes control, loads the state for the detailed dictionary setting */
  public ngOnInit() {}

  /** registerOnTouched event registers the on touched event for the control accessor
   * @param fn is the function that is being registered
   */
  public registerOnTouched(fn) {
    this.onTouchedFn = fn;
  }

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

  /** logicalName takes a string and returns its logical name back.
   * @param logicalString a the column header to be transposed
   * @return the logical name for the header
   */
  private logicalName(logicalString: string): string {
    return logicalString === 'Description' ? 'Name' : logicalString;
  }

  /** sets disabled state when using reactive forms
   * @param isDisabled boolean
   */
  public setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
  /** parse dictionary takes the dictionary response and parses it out into a valid dictionary object.
   * @param dictionaryResponse is the dictionary response being parsed
   * @return an array object which represents the array of dictionary entries from the response object
   */
  protected parseDictionary(dictionaryResponse: DictLookupResults): DictTerm[] {
    const columnHeaders = dictionaryResponse.ColumnHeaders;
    for (let i = 0; i < columnHeaders.length; i++) {
      columnHeaders[i] = this.logicalName(columnHeaders[i].replace(/[^A-Za-z0-9_]/g, ''));
    }
    this.columnHeaders = columnHeaders;

    this.columnWidths = dictionaryResponse.ColumnWidths;

    let array = Dictionaries.parseDictionary(dictionaryResponse, undefined, this.preferDisplayValue);

    if (this.oidIgnoreList?.length > 0) {
      array = array.filter((oid) => this.oidIgnoreList.indexOf(oid.OID) < 0);
    }

    return array;
  }

  /** addPayerAndContext adds the contextdate and the payer if needed.
   * @param addlParams is the additional parameters object
   * @return the changed addlParams variable.
   */
  protected addPayerAndContext(addlParams: DictLookupParameters): DictLookupParameters {
    if (this.contextdate) {
      addlParams.ContextDate = this.contextdate;
    }
    if (this.payer) {
      addlParams.LookupPayerOID = this.payer;
    }
    if (this.dictLookupID) {
      addlParams.LookupID = this.dictLookupID;
    }
    if (this.dictSortID) {
      addlParams.SortID = this.dictSortID;
    }
    if (this.dictEncounterOID) {
      addlParams.EncounterOID = this.dictEncounterOID;
    }
    if (this.dictUserOID) {
      addlParams.UserOID = this.dictUserOID;
    }
    if (this.dictInput) {
      addlParams.Input = this.dictInput;
    }
    if (this.searchIndices) {
      addlParams.SearchIndices = this.searchIndices;
    }
    if (this.sortColumnDirection) {
      addlParams.SortColumnDirection = this.sortColumnDirection;
    }
    if (this.fetch) {
      addlParams.Fetch = this.fetch;
    }
    if (this.IndexExactMatch) {
      addlParams.IndexExactMatch = this.IndexExactMatch;
    }
    const maxToReturn = this.maxToReturn();
    if (maxToReturn != null) {
      addlParams.MaxToReturn = maxToReturn;
    }

    // Applied here rather than only in getDictionaryParameters so the lookup MODAL gets it as well —
    // `openDictionarySearch` passes `addPayerAndContext(...)` through as the modal's addlParams, and the
    // typeahead and the modal must agree on the column set or the two disagree on what a row means.
    // `removeCode` already writes its own DisplayFields there, so it wins when both are set.
    if (this.dictDisplayFields && !addlParams.DisplayFields) {
      addlParams.DisplayFields = this.dictDisplayFields;
    }

    return addlParams;
  }

  /** getDictionaryParameters is a support function that collates the parameters into a JSON object using spread
   * @param term - The search term to be included with the input. Optional.
   */
  private getDictionaryParameters(term: string, searchBy: string = 'Description'): DictLookupParameters {
    const inputs = term ? { Input: '[' + term.trim() } : {};
    const filter = this.filter ? { Filter: this.filter, FilterParameter: this.filterParameter } : {};
    const displayFields = this.requestDisplayFields ? { DisplayFields: this.requestDisplayFields } : {};
    const functionCode = this.functionCode ? { FunctionCode: this.functionCode } : {};
    const searchIndices = this.searchIndices ? { SearchIndices: this.searchIndices } : {};
    const sortColumnDirection = this.sortColumnDirection ? { SortColumnDirection: this.sortColumnDirection } : {};
    let searchColumn = { SearchColumn: searchBy };
    return {
      ...inputs,
      ...filter,
      ...displayFields,
      ...functionCode,
      ...searchIndices,
      ...sortColumnDirection,
      ...searchColumn,
      MaxToReturn: DictionaryConfigs?.MaxToReturn,
      ShowDeactivatedTerms: this.showDeactivate,
    };
  }

  /** getDictionary calls the dictionary service and subscribes to the result from the service to populate the list
   * of dictionary responses for the typeahead.
   */
  protected getDictionaryAsObservable(term: string) {
    const CODE_FIRST = new Set(['Code', 'CodeName']);
    const NAME_FIRST = new Set(['Name', 'NameCode', 'NameCodeExternalCode']);
    const searchBy = CODE_FIRST.has(this.searchIndices as string)
      ? 'Code'
      : NAME_FIRST.has(this.searchIndices as string)
      ? 'Description'
      : 'Both';
    const addlParams = this.addPayerAndContext(this.getDictionaryParameters(term, searchBy));
    const primary = this.dictionaryService
      .getDictionary(this.dictionaryList[this.dictionary], addlParams, false)
      .pipe(map((dict) => this.parseDictionary(dict)));

    // Favorites functions the Web app displays under a name other than the legacy Cache function name are
    // unfindable by that display name — Cache prefix-matches the stored legacy name — so search the legacy
    // name too and let updateFavoriteList rename the row back. Empty for every ordinary term, so the extra
    // lookup only ever runs for the handful of renamed functions.
    const aliases =
      this.dictionary === 'Favorites' ? this.dictionaryService.getFavoriteSearchAliases(term) : [];
    if (!aliases.length) {
      return primary;
    }
    const aliasLookups = aliases.map((alias) =>
      this.dictionaryService
        .getDictionary(
          this.dictionaryList[this.dictionary],
          this.addPayerAndContext(this.getDictionaryParameters(alias.legacyName, searchBy)),
          false
        )
        .pipe(
          map((dict) => Dictionaries.parseDictionary(dict).filter((row) => row.Code === (alias.code as string)))
        )
    );
    return forkJoin<DictTerm[][]>([primary, ...aliasLookups]).pipe(
      map((results) => {
        const merged: DictTerm[] = results[0] ?? [];
        const seen = new Set(merged.map((row) => row.OID));
        for (const aliasRows of results.slice(1)) {
          for (const row of aliasRows ?? []) {
            if (!seen.has(row.OID)) {
              seen.add(row.OID);
              merged.push(row);
            }
          }
        }
        return merged;
      })
    );
  }
}
